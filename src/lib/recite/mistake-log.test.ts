import { describe, expect, test } from "bun:test";
import { applyRecitation, emptyLog, groupMistakes, MAX_MISTAKES, mistakeTotal, removeMistakes } from "./mistake-log";
import { coveredPages, reviewablePages } from "./hifz-credit";
import type { WordResult } from "@/lib/hifz-ai";

const w = (key: string, status: WordResult["status"], extra: Partial<WordResult> = {}): WordResult => ({ key, text: key, status, expected: "", heard: "", ...extra });

describe("mistake log", () => {
  test("records wrong and skipped words, ignores unjudged ones", () => {
    const log = applyRecitation(emptyLog(), { words: [w("67:1:1", "wrong", { issue: "madd" }), w("67:1:2", "skipped"), w("67:1:3", "unsure"), w("67:1:4", "pending"), w("67:1:5", "correct")] }, 10);
    expect(Object.keys(log.words).sort()).toEqual(["67:1:1", "67:1:2"]);
    expect(log.words["67:1:1"]).toMatchObject({ verse: "67:1", sura: 67, kind: "wrong", issue: "madd", count: 1, firstAt: 10, lastAt: 10 });
  });

  test("counts repeat misses and keeps the first time", () => {
    let log = applyRecitation(emptyLog(), { words: [w("2:5:1", "wrong")] }, 1);
    log = applyRecitation(log, { words: [w("2:5:1", "skipped")] }, 2);
    expect(log.words["2:5:1"]).toMatchObject({ count: 2, firstAt: 1, lastAt: 2, kind: "skipped" });
  });

  test("a correct recitation clears the word", () => {
    let log = applyRecitation(emptyLog(), { words: [w("2:5:1", "wrong"), w("2:5:2", "wrong")] });
    log = applyRecitation(log, { words: [w("2:5:1", "correct")] });
    expect(Object.keys(log.words)).toEqual(["2:5:2"]);
  });

  test("does not modify its input", () => {
    const a = emptyLog();
    applyRecitation(a, { words: [w("1:1:1", "wrong")] });
    expect(mistakeTotal(a)).toBe(0);
  });

  test("groups by surah in mushaf order with the ayat to practise", () => {
    const log = applyRecitation(emptyLog(), { words: [w("67:2:3", "wrong"), w("2:10:1", "wrong"), w("67:1:4", "wrong"), w("67:1:2", "skipped")] });
    const g = groupMistakes(log);
    expect(g.map(x => x.sura)).toEqual([2, 67]);
    expect(g[1]!.entries.map(e => e.key)).toEqual(["67:1:2", "67:1:4", "67:2:3"]);
    expect(g[1]!.verses).toEqual(["67:1", "67:2"]);
  });

  test("drops the oldest past the cap, and removes on request", () => {
    let log = emptyLog();
    for (let i = 1; i <= MAX_MISTAKES + 3; i++) log = applyRecitation(log, { words: [w(`2:${i}:1`, "wrong")] }, i);
    expect(mistakeTotal(log)).toBe(MAX_MISTAKES);
    expect(log.words["2:1:1"]).toBeUndefined();
    expect(mistakeTotal(removeMistakes(log, ["2:4:1"]))).toBe(MAX_MISTAKES - 1);
  });
});

describe("hifz credit", () => {
  const pageWords = { 10: ["2:70:1", "2:70:2", "2:70:3", "2:70:4", "2:70:5", "2:70:6", "2:70:7", "2:70:8", "2:70:9", "2:70:10"], 11: ["2:77:1", "2:77:2"] };
  test("a page counts once 90% of its words were judged, mistakes included", () => {
    const words = pageWords[10].slice(0, 9).map((k, i) => w(k, i === 0 ? "wrong" : "correct"));
    expect(coveredPages({ words }, pageWords)).toEqual([10]);
    expect(coveredPages({ words: words.slice(0, 8) }, pageWords)).toEqual([]);
  });
  test("only memorized pages can be reviewed", () => {
    const state = { pages: { 10: { stage: "sabqi" }, 11: { stage: "learning" } } } as never;
    expect(reviewablePages(state, [10, 11, 12])).toEqual([10]);
    expect(reviewablePages(null, [10])).toEqual([]);
  });
});

describe("added words", () => {
  test("a word added before a correct word is kept as an added mistake", () => {
    const log = applyRecitation(emptyLog(), { words: [w("1:2:1", "correct")], extras: [{ atKey: "1:2:1", heard: "x", kind: "extra" }, { atKey: "1:2:1", heard: "y", kind: "repeat" }] }, 5);
    expect(log.words["1:2:1"]).toMatchObject({ kind: "added", count: 1 });
  });
  test("repeats are not mistakes", () => {
    expect(mistakeTotal(applyRecitation(emptyLog(), { words: [], extras: [{ atKey: "1:2:1", heard: "x", kind: "repeat" }] }))).toBe(0);
  });
});
