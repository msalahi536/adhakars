import { expect, test } from "bun:test";
import { orderMarks, orderRound, pageTextLines } from "./practice-rules";
import type { RecitePage } from "@/lib/recite/model";

const word = (verse: string, position: number, line: number, end = false) => ({ key: `${verse}:${position}`, verse, position, line, page: 5, text: `w${line}-${position}`, glyph: "", end, audio: null, translation: "", transliteration: "" });
const page: RecitePage = { page: 5, verses: [
  { key: "2:30", number: 30, chapter: 2, juz: 1, translation: "", words: [word("2:30", 1, 1), word("2:30", 2, 1), word("2:30", 3, 2), word("2:30", 4, 2, true)] },
  { key: "2:31", number: 31, chapter: 2, juz: 1, translation: "", words: [word("2:31", 1, 3), word("2:31", 2, 4), word("2:31", 3, 5), word("2:31", 4, 6), word("2:31", 5, 6, true)] },
] } as RecitePage;

test("page lines keep mushaf order and drop ayah numbers", () => {
  const lines = pageTextLines(page);
  expect(lines.map((l) => l.line)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(lines[0].text).toBe("w1-1 w1-2");
  expect(lines[1].text).toBe("w2-3");
});

test("a round is consecutive lines, shuffled, and the same for the same seed", () => {
  for (const seed of ["a", "b", "c", "2026-12-12:0"]) {
    const r = orderRound(page, seed, 4)!;
    const lines = r.answer.map((l) => l.line);
    expect(lines).toHaveLength(4);
    expect(lines.every((l, i) => i === 0 || l === lines[i - 1] + 1)).toBe(true);
    expect(r.shuffled.map((l) => l.line)).not.toEqual(lines);
    expect([...r.shuffled.map((l) => l.line)].sort((a, b) => a - b)).toEqual(lines);
    expect(orderRound(page, seed, 4)).toEqual(r);
  }
});

test("marks show which placed lines are in the right spot", () => {
  const r = orderRound(page, "x", 3)!;
  const right = r.answer.map((l) => l.line);
  expect(orderMarks(right, r.answer)).toEqual([true, true, true]);
  expect(orderMarks([right[1], right[0], right[2]], r.answer)).toEqual([false, false, true]);
});
