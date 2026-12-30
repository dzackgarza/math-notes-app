import { expect, test as base, type CDPSession, type Locator, type Page } from "@playwright/test";
import { networkInterfaces } from "node:os";
import { type Box, type PenPoint, type Rgb, boxOf, brightness, capture, createTestNotebook, enterText, isInk, penStroke, save, screenPixels } from "./workflow-actions.ts";

export * from "./workflow-actions.ts";

export const test = base.extend<{ pageErrors: void; pointerLog: void }>({
  // An error the app does not catch fails the workflow it happened in.
  pageErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.stack ?? String(error)));
    await use();
    expect(errors, "the app threw no uncaught error").toEqual([]);
  }, { auto: true }],
  // A failed workflow keeps the bridge's pointer log (window.mathNotesPointers):
  // whether each pen event reached Flutter and the engine, for a stroke that
  // left no ink (#72).
  pointerLog: [async ({ page }, use, info) => {
    await use();
    if (info.status === info.expectedStatus || page.isClosed()) return;
    const log = await page.evaluate(() => (window as unknown as { mathNotesPointers?: string[] }).mathNotesPointers ?? []);
    await info.attach("pointers.txt", { body: log.join("\n"), contentType: "text/plain" });
  }, { auto: true }],
});

// A read of a saved file while the app may be saving it again. `getFile()`
// snapshots the file, and Chromium refuses the snapshot with NotReadableError
// once the app's writable stream has swapped a new file in (storage/browser/
// blob/blob_reader.cc compares the modification time). The next read opens
// the new file, so the read is retried until it succeeds.
export async function whenSaved<T>(read: () => Promise<T>): Promise<T> {
  let value!: T;
  await expect(async () => {
    value = await read();
  }).toPass();
  return value;
}

export async function beginTestNote(page: Page, title: string, notebook = "Test Notebook"): Promise<void> {
  await createTestNotebook(page, notebook);
  await page.getByRole("button", { name: "New note", exact: true }).click();
  await enterText(page.getByRole("textbox", { name: "Title", exact: true }), title);
}

// A saved notebook in the notes folder, by its folder path: its layers, and
// each page's layer groups in file order with their strokes, links,
// bookmarks, and the lines of each text box.
export function storedNote(page: Page, path: string[]) {
  return whenSaved(() => page.evaluate(async (path) => {
    let dir = await navigator.storage.getDirectory();
    for (const name of path) dir = await dir.getDirectoryHandle(name);
    const manifest = JSON.parse(await (await (await dir.getFileHandle("notebook.json")).getFile()).text());
    const files = await dir.getDirectoryHandle("pages");
    const pages = [];
    for (const entry of manifest.pages as { file: string }[]) {
      const svg = await (await (await files.getFileHandle(entry.file.replace("pages/", ""))).getFile()).text();
      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
      const groups = Array.from(parsed.documentElement.children).filter((g) => g.tagName === "g" && g.id !== "background");
      pages.push({
        file: entry.file,
        groups: groups.map((g) => ({
          id: g.id,
          xml: g.outerHTML,
          strokes: Array.from(g.querySelectorAll('path[id^="s-"]'), (stroke) => ({ id: stroke.id, d: stroke.getAttribute("d") })),
        })),
        links: Array.from(parsed.querySelectorAll("a"), (link) => link.getAttribute("href")),
        bookmarks: Array.from(parsed.querySelectorAll("g.mn-bookmark"), (bookmark) => bookmark.id),
        texts: Array.from(parsed.querySelectorAll("text"), (box) => Array.from(box.querySelectorAll("tspan"), (line) => line.textContent)),
      });
    }
    return { layers: manifest.layers as { id: string; name: string; hidden: boolean; locked: boolean }[], pages };
  }, path));
}

// How many pixels of a screen row between two columns are ink.
export async function inkLength(page: Page, y: number, left: number, right: number): Promise<number> {
  return (await capture(page, { x: left, y, width: right - left, height: 1 })).filter(isInk).length;
}

export async function centerPixel(page: Page, center: PenPoint): Promise<Rgb> {
  return (await screenPixels(page, center))[40];
}

export async function openNewNote(page: Page, title: string, paper?: string): Promise<{ box: Box; cdp: CDPSession }> {
  await page.goto("?root=opfs");
  // Each paper gets its own notebook: the storage keeps earlier notebooks.
  await beginTestNote(page, title, paper);
  if (paper) await page.getByRole("button", { name: paper, exact: true }).click();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const canvas = page.locator('canvas[id^="ink-canvas-"]:visible');
  await canvas.waitFor({ timeout: 30_000 });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Notebook canvas has no bounds");
  return { box, cdp: await page.context().newCDPSession(page) };
}

// WCAG relative luminance: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
export function luminance(rgb: Rgb): number {
  const [red, green, blue] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

// WCAG contrast ratio; 4.5 is the minimum for legible body text:
// https://www.w3.org/TR/WCAG22/#contrast-minimum
export const contrast = (a: Rgb, b: Rgb) =>
  (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

// The text drawn in a screen region: its left edge, and its contrast with
// the background, which is the top-left pixel of the region.
export async function textIn(page: Page, box: Box): Promise<{ left: number; contrast: number }> {
  const region = { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
  const pixels = await capture(page, region);
  const ratios = pixels.map((rgb) => contrast(rgb, pixels[0]));
  const first = ratios.reduce((left, ratio, i) => (ratio > 2 ? Math.min(left, i % region.width) : left), region.width);
  return { left: region.x + first, contrast: Math.max(...ratios) };
}

// The contrast of the text inside a control, measured from 4 px inside its
// rounded corners, where its own fill is the background.
export async function contrastIn(page: Page, locator: Locator): Promise<number> {
  const box = await boxOf(locator);
  return (await textIn(page, { x: box.x + 4, y: box.y + 4, width: box.width - 8, height: box.height - 8 })).contrast;
}

// The ribbon (#9E2A2B) that marks the current selection; no cover color is
// as red with as little green and blue.
// Binder's board (#DADDD5): the desk and the chrome.
export const BOARD: Rgb = [0xda, 0xdd, 0xd5];

export const isRibbon = ([red, green, blue]: Rgb) => red > 130 && green < 80 && blue < 80;

// Taps an anchor whose pull-down menu opens at it: the items start within a
// finger's width of the anchor, and the menu is much narrower than the screen.
export async function openMenuAt(anchor: Locator, items: Locator[]): Promise<void> {
  const at = await boxOf(anchor);
  await anchor.click();
  // The menu grows from the anchor; the assertions hold when it is open.
  await expect(async () => {
    const boxes = await Promise.all(items.map(async (item) => {
      const box = await item.boundingBox();
      if (!box) throw new Error("The menu item has no bounds");
      return box;
    }));
    const left = Math.min(...boxes.map((box) => box.x));
    const right = Math.max(...boxes.map((box) => box.x + box.width));
    const top = Math.min(...boxes.map((box) => box.y));
    const bottom = Math.max(...boxes.map((box) => box.y + box.height));
    expect(right - left, "the menu is narrower than a bottom sheet").toBeLessThan(400);
    expect(right - left, "the menu is wider than its anchor's icon").toBeGreaterThan(150);
    expect(Math.max(left - (at.x + at.width), at.x - right), "the menu is beside the anchor").toBeLessThan(44);
    expect(Math.max(top - (at.y + at.height), at.y - bottom), "the menu is above or below the anchor").toBeLessThan(44);
  }).toPass({ timeout: 5_000 });
}

// The salmon square of fixtures/figure.jpg: 90 px wide, 15 px right of and
// 80 px below the top-left corner of the 230 × 200 px image.
export const isSalmon = ([red, green, blue]: Rgb) => red > 230 && Math.abs(green - 128) < 30 && Math.abs(blue - 129) < 30;

// The fill of each saved stroke on one page of a note, in file order.
export function storedFills(page: Page, path: string[], file: string) {
  return whenSaved(() => page.evaluate(async ({ path, file }) => {
    let dir = await navigator.storage.getDirectory();
    for (const name of path) dir = await dir.getDirectoryHandle(name);
    const svg = await (await (await (await dir.getDirectoryHandle("pages")).getFileHandle(file)).getFile()).text();
    return [...svg.matchAll(/<path id="s-[^"]*"[^>]* fill="(#[0-9A-F]{6})"/g)].map((match) => match[1]);
  }, { path, file }));
}

// Rows of a column through a stroke that the stroke darkens.
export async function inkThickness(page: Page, center: PenPoint): Promise<number> {
  const column = await capture(page, { x: center.x, y: center.y - 20, width: 1, height: 41 });
  return column.filter((rgb) => brightness(rgb) < 600).length;
}

// A tap outside a popover that opened over the Colors popover closes only
// the top one.
export async function backToColors(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Page has no viewport");
  await page.mouse.click(viewport.width - 20, viewport.height - 20);
  await expect(page.getByRole("button", { name: "Edit colors", exact: true })).toBeVisible();
}

// The accessible names of the controls that Tab focuses, in order, from the
// current focus.
export async function tabOrder(page: Page, presses: number): Promise<string[]> {
  const names: string[] = [];
  for (let i = 0; i < presses; i++) {
    // Flutter creates a text field's input element after its focus moves, so
    // each press waits for the document focus to move.
    const before = await page.evaluateHandle(() => document.activeElement);
    await page.keyboard.press("Tab");
    await page.waitForFunction((element) => document.activeElement !== element, before);
    names.push(await page.evaluate(() => {
      const focused = document.activeElement;
      return (focused?.getAttribute("aria-label") ?? focused?.textContent ?? "").trim();
    }));
  }
  return names;
}

// The pages in the files of a note, in document order: the file of each page,
// its SVG size, and its stroke count.
export function storedPages(page: Page, title: string, notebook = "Test Notebook") {
  return whenSaved(() => page.evaluate(async ({ title, notebook }) => {
    const root = await navigator.storage.getDirectory();
    const dir = await (await root.getDirectoryHandle(notebook)).getDirectoryHandle(title);
    const manifest = JSON.parse(await (await (await dir.getFileHandle("notebook.json")).getFile()).text());
    const pages = await dir.getDirectoryHandle("pages");
    const saved = [];
    for (const entry of manifest.pages as { file: string }[]) {
      const svg = await (await (await pages.getFileHandle(entry.file.replace("pages/", ""))).getFile()).text();
      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
      saved.push({
        file: entry.file,
        size: parsed.documentElement.getAttribute("viewBox")?.split(" ").slice(2).map(Number),
        strokes: svg.match(/<path id="s-/g)?.length ?? 0,
        ruling: parsed.getElementById("background")?.getAttribute("mn:ruling"),
        text: Array.from(parsed.querySelectorAll("text"), (box) => box.textContent).join("\n"),
      });
    }
    return saved;
  }, { title, notebook }));
}

export async function savedPages(page: Page, title: string, notebook = "Test Notebook") {
  await save(page);
  await expect(page.getByRole("status", { name: /^Notebook save/ })).toHaveAccessibleName("Notebook save Saved");
  return storedPages(page, title, notebook);
}

// Lined paper on the screen, and words written on it. `rules` holds the
// screen rows of the rules below the top of the view; `find` reads them again
// after the page scrolls.
export async function linedPaper(page: Page, cdp: CDPSession, box: Box) {
  // The rules of the paper below a screen row: the middle row of each thin
  // run that is darker than the paper, in a column with no handwriting.
  const rulesBelow = async (top: number) => {
    const height = Math.floor(box.y + box.height - 10 - top);
    const column = await capture(page, { x: box.x + box.width - 100, y: top, width: 1, height });
    const paper = column.reduce((best, rgb) => (brightness(rgb) > brightness(best) ? rgb : best));
    const found: number[] = [];
    let run: number[] = [];
    column.forEach((rgb, i) => {
      if (brightness(paper) - brightness(rgb) > 20) return run.push(top + i);
      if (run.length > 0 && run.length <= 4) found.push(run[Math.floor(run.length / 2)]);
      run = [];
    });
    return found;
  };
  let rules = await rulesBelow(Math.round(box.y + 120));
  const spacing = rules[1] - rules[0];
  const middle = (band: number) => rules[band] + spacing / 2;
  // The red margin line and the right edge of the page, which fills the width.
  const row = await capture(page, { x: box.x, y: Math.round(middle(0)), width: 300, height: 1 });
  const margin = box.x + row.reduce((best, rgb, i) => (rgb[0] - rgb[2] > row[best][0] - row[best][2] ? i : best), 0);
  expect(row[margin - box.x][0] - row[margin - box.x][2], "the paper has a margin line").toBeGreaterThan(25);
  const edge = box.x + box.width;

  // A word: one zigzag stroke, 70 px wide, in the band below rule `band`.
  const word = (left: number, band: number) =>
    penStroke(cdp, Array.from({ length: 8 }, (_, i) => ({
      x: margin + left + 10 * i, y: middle(band) + (i % 2 ? 0.2 : -0.2) * spacing,
    })), 0.6);
  // The words in a band: the screen columns of each run of ink, where a gap
  // of 6 px ends a run.
  const words = async (band: number) => {
    const left = margin + 8, width = edge - left;
    const pixels = await capture(page, { x: left, y: rules[band] + 3, width, height: Math.round(spacing) - 6 });
    const inked = new Array<boolean>(width).fill(false);
    pixels.forEach((rgb, i) => { if (isInk(rgb)) inked[i % width] = true; });
    const runs: { left: number; right: number }[] = [];
    inked.forEach((ink, i) => {
      if (!ink) return;
      const last = runs.at(-1);
      if (last && left + i - last.right < 6) last.right = left + i;
      else runs.push({ left: left + i, right: left + i });
    });
    return runs;
  };
  // The band shows words that start at these distances from the margin.
  const shows = (band: number, lefts: number[], message: string) =>
    expect.poll(async () => (await words(band)).map(({ left }) =>
      lefts.find((expected) => Math.abs(left - margin - expected) <= 4) ?? left - margin), { message }).toEqual(lefts);
  return {
    get rules() { return rules; },
    find: async (top: number) => { rules = await rulesBelow(top); },
    spacing, middle, margin, edge, word, words, shows,
  };
}

export const heldPen = { pointerType: "pen" as const, force: 0.6, button: "left" as const };

// The pen, which is down, moves.
export async function penDrag(cdp: CDPSession, from: PenPoint, to: PenPoint): Promise<void> {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 20);
  for (let step = 1; step <= steps; ++step) {
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved", buttons: 1, ...heldPen,
      x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps,
    });
  }
}

// The pen goes down and moves, and stays down.
export async function penHold(cdp: CDPSession, from: PenPoint, to: PenPoint): Promise<void> {
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", clickCount: 1, ...from, ...heldPen });
  await penDrag(cdp, from, to);
}

export async function penRelease(cdp: CDPSession, at: PenPoint): Promise<void> {
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", clickCount: 1, ...at, ...heldPen });
}

// The largest brightness step between two neighbors in a screen column.
// Handwriting that shows sharp gives the step from ink to paper.
export async function sharpestStep(page: Page, x: number, top: number, bottom: number): Promise<number> {
  const column = await capture(page, { x, y: top, width: 1, height: bottom - top });
  return Math.max(...column.slice(1).map((rgb, i) => Math.abs(brightness(rgb) - brightness(column[i]))));
}

// The deployment also answers at this machine's LAN address, where Chrome
// gives no folder access: the context is not secure.
export function lanAddress(deployment: string): string {
  const lan = Object.values(networkInterfaces()).flat().find((address) => address?.family === "IPv4" && !address.internal);
  if (!lan) throw new Error("This machine has no LAN address");
  const url = new URL(deployment);
  url.protocol = "http:";
  url.hostname = lan.address;
  return url.href;
}
