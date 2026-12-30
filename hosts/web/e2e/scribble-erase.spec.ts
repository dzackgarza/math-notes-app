import { expect, type Page } from "@playwright/test";
import { test, line, openNewNote, penDrag, penHold, penRelease, penStroke, savedPages, storedNote, type PenPoint } from "./support.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

// A tight zigzag drawn over handwriting erases what it crosses, as one step.
// A stroke held at its end stays the stroke that was drawn: the app recognizes
// shapes in TikZ figures only (AGENTS.md, "Permanent boundaries").
test("A scribble erases the ink it crosses in one step; a held stroke stays as drawn", async ({ page }) => {
  test.setTimeout(120_000);
  const { box, cdp } = await openNewNote(page, "Scribble");
  const at = (x: number, y: number): PenPoint => ({ x: box.x + x, y: box.y + y });
  const strokes = async () => {
    await savedPages(page, "Scribble");
    return (await storedNote(page, ["Test Notebook", "Scribble"])).pages[0].groups.flatMap((group) => group.strokes);
  };

  await penStroke(cdp, line(box.x + 170, box.x + 230, box.y + 132), 0.6);
  await penStroke(cdp, line(box.x + 170, box.x + 330, box.y + 260), 0.6);
  // Nearly straight, and held at the end.
  await penHold(cdp, at(170, 380), at(240, 386));
  await penDrag(cdp, at(240, 386), at(330, 378));
  await page.waitForTimeout(700);
  await penRelease(cdp, at(330, 378));
  const written = await strokes();
  expect(written).toHaveLength(3);
  const traces = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const note = await (await root.getDirectoryHandle("Test Notebook")).getDirectoryHandle("Scribble");
    const svg = await (await (await (await note.getDirectoryHandle("pages")).getFileHandle("0001.svg")).getFile()).text();
    const held = [...new DOMParser().parseFromString(svg, "image/svg+xml").querySelectorAll('path[id^="s-"]')].at(-1)!;
    return Array.from(held.getElementsByTagName("inkml:trace"), (trace) => (trace.textContent ?? "").split(",").length);
  });
  expect(traces, "the held stroke has only the trace of the pen").toHaveLength(1);
  expect(traces[0], "the held stroke keeps the pen's samples").toBeGreaterThan(5);

  await penStroke(cdp, [at(170, 130), at(230, 130), at(170, 135), at(230, 135), at(170, 130), at(230, 130)], 0.6);
  expect(await strokes(), "the scribble and the line under it are gone").toEqual(written.slice(1));
  await button(page, "Undo").click();
  expect(await strokes(), "one undo brings the line back").toEqual(written);
  await button(page, "Redo").click();
  expect(await strokes()).toEqual(written.slice(1));

  await page.reload();
  await page.getByRole("button", { name: "Open Test Notebook", exact: false }).click();
  await page.getByRole("button", { name: "Open Scribble", exact: false }).click();
  await expect(page.locator('canvas[id^="ink-canvas-"]:visible')).toBeVisible({ timeout: 30_000 });
  expect(await strokes()).toEqual(written.slice(1));
});
