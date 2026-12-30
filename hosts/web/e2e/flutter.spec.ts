import { expect, type Page } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { test, boxOf, brightness, capture, closePopover, createTestNotebook, enterText, goToPage, line, openNewNote, penStroke, save, savedPages, storedNote } from "./support.ts";

// A push runs the workflows tagged @push: the lecture and research sessions
// (lecture.spec.ts, research.spec.ts) go through the editor's tools, the library,
// a reload, a conflict and the export once, the first year with one folder
// (first-year.spec.ts) covers an address that is not secure and the library, and
// a short one here covers a folder from the picker. The daily run takes every
// workflow, which adds the variants: each paper, size, mode and way of input.

// Every file under a directory, by path relative to it.
async function filesUnder(directory: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files[relative(directory, path)] = (await readFile(path)).toString("base64");
  }
  return files;
}

// Every file in the origin-private file system, by path, base64.
function opfsFiles(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async () => {
    const files: Record<string, string> = {};
    const walk = async (directory: FileSystemDirectoryHandle, prefix: string) => {
      for await (const [name, handle] of directory.entries()) {
        if (handle.kind === "directory") {
          await walk(handle as FileSystemDirectoryHandle, `${prefix}${name}/`);
        } else {
          const bytes = new Uint8Array(await (await (handle as FileSystemFileHandle).getFile()).arrayBuffer());
          files[`${prefix}${name}`] = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
        }
      }
    };
    await walk(await navigator.storage.getDirectory(), "");
    return files;
  });
}

test("Flutter attaches a chosen notes folder, lists its notebook and note, and changes nothing in it", { tag: "@push" }, async ({ page }) => {
  test.setTimeout(60_000);
  const fixture = await filesUnder(fileURLToPath(new URL("../../../tests/documents/full", import.meta.url)));
  // A notebook (folder) holding one note, as the library lists them.
  const folder = Object.fromEntries(Object.entries(fixture).map(([path, bytes]) => [`Course/Seminar/${path}`, bytes]));
  await page.goto("version.json");
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory();
    for await (const name of root.keys()) await root.removeEntry(name, { recursive: true });
    for (const [path, base64] of Object.entries(files)) {
      const parts = path.split("/");
      let directory = root;
      for (const part of parts.slice(0, -1)) directory = await directory.getDirectoryHandle(part, { create: true });
      const writable = await (await directory.getFileHandle(parts[parts.length - 1], { create: true })).createWritable();
      await writable.write(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
      await writable.close();
    }
  }, folder);
  // Automation cannot drive the native picker (TRAPS.md); it yields the
  // origin-private file system holding the notebook.
  await page.addInitScript(() => {
    Object.defineProperty(window, "showDirectoryPicker", {
      configurable: true,
      value: async () => navigator.storage.getDirectory(),
    });
  });
  await page.goto("");
  await page.getByRole("button", { name: "Choose notes folder", exact: true }).click();
  await page.getByRole("button", { name: "Open Course", exact: false }).click();
  await expect(page.getByRole("button", { name: "Open Seminar", exact: false })).toBeVisible();
  // The app keeps its thumbnail cache in the origin-private root, which here
  // is also the notes folder; on a device the two never coincide.
  const after = Object.fromEntries(
    Object.entries(await opfsFiles(page)).filter(([path]) => !path.startsWith(".thumbnail-cache/")));
  expect(after, "attaching and listing the folder writes nothing into it").toEqual(folder);
});

// Handwriting made into a link or a bookmark is still handwriting: the stroke
// eraser takes a linked line as it takes a plain one, and the partial eraser
// cuts a bookmarked one
// (Write: PathSelector::isNearPoint and Element::getEraseSubPaths descend
// into groups).
test("Flutter erases handwriting inside a link and a bookmark", async ({ page }) => {
  test.setTimeout(120_000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const { box, cdp } = await openNewNote(page, "Grouped ink");
  const rows = [box.y + 200, box.y + 320, box.y + 440];
  for (const y of rows) await penStroke(cdp, line(box.x + 200, box.x + 420, y), 0.6);
  await button("Lasso").click();
  const group = async (y: number, action: () => Promise<void>) => {
    await penStroke(cdp, [
      { x: box.x + 170, y: y - 40 }, { x: box.x + 450, y: y - 40 },
      { x: box.x + 450, y: y + 40 }, { x: box.x + 170, y: y + 40 },
      { x: box.x + 170, y: y - 40 },
    ], 0.6);
    await action();
    await button("Clear selection").click();
  };
  await group(rows[0], async () => {
    await button("Link selected content").click();
    await button("URL or relative notebook path").click();
    await enterText(page.getByRole("textbox"), "https://example.org/");
    await button("Link").click();
    await expect(button("Library")).toBeVisible();
  });
  await group(rows[1], () => button("Bookmark selection").click());
  expect((await savedPages(page, "Grouped ink"))[0].strokes, "the three lines are saved").toBe(3);

  // A tap on the current tool opens its popover.
  const eraser = async (kind: string) => {
    if (await button("Eraser").getAttribute("aria-current") !== "true") await button("Eraser").click();
    await expect(button("Eraser")).toHaveAttribute("aria-current", "true");
    await button("Eraser").click();
    await button(kind).click();
    await closePopover(page);
  };
  const across = (y: number) => penStroke(cdp, [{ x: box.x + 300, y: y - 30 }, { x: box.x + 300, y }, { x: box.x + 300, y: y + 30 }], 0.6);
  await eraser("Stroke");
  await across(rows[2]);
  expect((await savedPages(page, "Grouped ink"))[0].strokes, "the plain line is erased").toBe(2);
  await across(rows[0]);
  expect((await savedPages(page, "Grouped ink"))[0].strokes, "the linked line is erased").toBe(1);
  await eraser("Partial");
  await across(rows[1]);
  expect((await savedPages(page, "Grouped ink"))[0].strokes, "the bookmarked line is cut in two").toBe(2);
});

// Paper for new pages: a style is chosen while another file task holds the
// files lock (math-notes-files in src/storage/folder.ts, as a save or a
// library scan does), and Done is pressed before that task ends. The next new
// page has the chosen paper, and nothing fails after the sheet is gone.
test("Flutter applies a paper style chosen while a file task is under way", async ({ page }) => {
  test.setTimeout(120_000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await openNewNote(page, "Paper");
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await button("Pages").click();
  await button("Paper for new pages").click();
  await expect(button("Lined paper")).toBeVisible();
  await page.evaluate(() => new Promise<void>((held) => {
    void navigator.locks.request("math-notes-files", () => new Promise<void>((release) => {
      (window as unknown as { releaseFiles: () => void }).releaseFiles = release;
      held();
    }));
  }));
  await button("Lined paper").click();
  await button("Done").click();
  await page.evaluate(() => (window as unknown as { releaseFiles: () => void }).releaseFiles());
  await button("Add page").click();
  await button("At end").click();
  await expect(page.getByText(/^\d \/ 2$/)).toBeVisible();
  expect((await savedPages(page, "Paper")).map(({ ruling }) => ruling)[1], "the new page is lined").toBe("lined");
  expect(errors, "no failure after the sheet closed").toEqual([]);
});

// CI's runners draw a frame every few hundred milliseconds. The delete toast
// closes in 600 ms; toastification tore its layer down by a 650 ms timer
// after Undo, not at the end of the animation. Here, as on a late CI frame,
// the frame that would end the animation waits until such a timer has run.
test("Flutter undoes a page delete from its toast while frames are slow", async ({ page }) => {
  test.setTimeout(120_000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await openNewNote(page, "Slow frames");
  await button("Add page").click();
  await button("At end").click();
  await expect(page.getByText(/^\d \/ 2$/)).toBeVisible();
  await button("Pages").click();
  await button("Delete page").click();
  const toast = page.getByRole("status", { name: /^Page \d deleted$/ });
  await expect(toast).toBeVisible();
  await page.evaluate(() => {
    let undo: number | undefined;
    let held: FrameRequestCallback[] | undefined = [];
    const timeout = window.setTimeout.bind(window);
    const frame = window.requestAnimationFrame.bind(window);
    const release = () => {
      if (!held) return;
      for (const waiting of held) frame(waiting);
      held = undefined;
    };
    // The held frames run after a 650 ms timer set after Undo, or 720 ms
    // after Undo where none is set.
    window.addEventListener("pointerup", () => {
      if (undo !== undefined) return;
      undo = performance.now();
      timeout(release, 720);
    }, true);
    window.setTimeout = ((callback: () => void, delay?: number) => timeout(() => {
      callback();
      if (undo !== undefined && delay === 650) release();
    }, delay)) as typeof window.setTimeout;
    window.requestAnimationFrame = (callback) => {
      if (undo === undefined || !held || performance.now() < undo + 300) return frame(callback);
      held.push(callback);
      return 0;
    };
  });
  await button("Undo").last().click();
  await expect(page.getByText(/^\d \/ 2$/)).toBeVisible();
  await expect(toast).toBeHidden();
  // An error thrown while the toast closes fails the workflow (support.ts).
  await page.waitForTimeout(2_000);
});

// A sync client rewrote page 1 while the note had unsaved strokes. The save
// keeps the outside version and writes the local one beside it as a conflict
// copy; comparing them and keeping both makes the local version a page.
test("Flutter keeps both versions when a save finds the page changed outside the app", async ({ page }) => {
  test.setTimeout(180_000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const path = ["Test Notebook", "Sync"];
  const status = page.getByRole("status", { name: /^Notebook save/ });
  const { box, cdp } = await openNewNote(page, "Sync");
  const write = (y: number) => penStroke(cdp, line(box.x + 200, box.x + 320, box.y + y), 0.6);
  await write(150);
  await save(page);
  await expect(status).toHaveAccessibleName("Notebook save Saved");

  // The outside version: the saved page with a comment added, as another
  // device's writer might leave it.
  await page.evaluate(async (path) => {
    let dir = await navigator.storage.getDirectory();
    for (const part of path) dir = await dir.getDirectoryHandle(part);
    const file = await (await dir.getDirectoryHandle("pages")).getFileHandle("0001.svg");
    const text = await (await file.getFile()).text();
    const writable = await file.createWritable();
    await writable.write(text.replace("</svg>", "<!-- other device --></svg>"));
    await writable.close();
  }, path);
  await write(250);
  await save(page);
  await expect(status).toHaveAccessibleName("Notebook save Save failed");

  await button("More").click();
  await button("Compare conflicting versions").click();
  await button("Keep both pages").click();
  await expect(page.getByText("1 / 2", { exact: true }).or(page.getByText("2 / 2", { exact: true }))).toBeVisible({ timeout: 30_000 });
  await save(page);
  await expect(status).toHaveAccessibleName("Notebook save Saved");
  const stored = await storedNote(page, path);
  expect(stored.pages.map((saved) => saved.groups.flatMap((group) => group.strokes).length).toSorted(), "the outside page and the local page").toEqual([1, 2]);
});

// Opening split view narrows the note's pane; the reader stays where they
// were: handwriting at the top of page 2 is still on screen beside the
// reference note.
test("Flutter split view keeps the handwriting the reader was looking at in view", async ({ page }) => {
  test.setTimeout(180_000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const canvas = page.locator('canvas[id^="ink-canvas-"]:visible');
  await page.goto("?root=opfs");
  await createTestNotebook(page, "Topology");
  for (const title of ["Proofs", "Lecture"]) {
    if (title === "Lecture") await button("Library").click();
    await button("New note").click();
    await enterText(page.getByRole("textbox", { name: "Title", exact: true }), title);
    await button("Create").click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({ timeout: 30_000 });
  }
  await canvas.waitFor({ timeout: 30_000 });
  await button("Add page").click();
  await button("At end").click();
  await goToPage(page, 2);
  await expect(page.getByText("2 / 2", { exact: true })).toBeVisible();
  const box = await boxOf(canvas);
  const cdp = await page.context().newCDPSession(page);
  await penStroke(cdp, line(box.x + 160, box.x + 280, box.y + 170), 0.6);
  // Dark pixels in the upper half of the note's pane right of its tool rail:
  // the stroke (55 below 400 at the narrowed fit), never the paper or its
  // dots (above 600).
  const ink = async () => {
    const pane = await boxOf(canvas.first());
    const rail = await boxOf(button("Undo").first());
    const left = rail.x + rail.width;
    return (await capture(page, { x: left, y: pane.y, width: pane.x + pane.width - left, height: pane.height / 2 }))
      .filter((rgb) => brightness(rgb) < 400).length;
  };
  await expect.poll(ink, "the stroke is on screen").toBeGreaterThan(40);

  await button("View").click();
  await button("Split view").click();
  await page.getByRole("button", { name: /^Reference: / }).click();
  await page.getByRole("group", { name: "Proofs Topology", exact: true }).click();
  await expect(button("Reference: Proofs")).toBeVisible();
  await expect(canvas).toHaveCount(2);
  await expect(page.getByText("2 / 2", { exact: true })).toBeVisible();
  await expect.poll(ink, "the stroke is still on screen beside the reference").toBeGreaterThan(40);
});
