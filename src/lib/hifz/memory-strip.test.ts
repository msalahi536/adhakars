import { expect, test } from "bun:test";
import { memoryStrip } from "./memory-strip";
import type { QuranIndex } from "./types";

const q = { surahPages: { 2: [2, 3] }, pages: [
  { page: 1, juz: 1, lines: 8, verseKeys: ["1:1"], surahStarts: [1] },
  { page: 2, juz: 1, lines: 15, verseKeys: ["2:1", "2:2", "2:3"], surahStarts: [2] },
  { page: 3, juz: 1, lines: 15, verseKeys: ["2:3", "2:4"], surahStarts: [] },
] } as unknown as QuranIndex;

test("one segment per ayah by its first page, runs merged, mistakes marked", () => {
  const runs = memoryStrip(q, 2, p => (p === 2 ? "strong" : "due"), new Set(["2:2"]));
  expect(runs).toEqual([{ level: "strong", count: 1 }, { level: "mistake", count: 1 }, { level: "strong", count: 1 }, { level: "due", count: 1 }]);
});
test("no strip when nothing is memorized or marked", () => {
  expect(memoryStrip(q, 2, () => "new", new Set())).toBeNull();
});
