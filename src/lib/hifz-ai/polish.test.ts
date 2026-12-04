import { describe, expect, test } from "bun:test";
import { leanAt, letterIds, mergeTips, polishTips, type Lean } from "./polish";
import type { WordResult } from "./checker";

const w = (key: string, at: number, end: number, status: WordResult["status"] = "correct"): WordResult => ({ key, text: key, status, expected: "", heard: "", at, end });
// three words said at 1 s, 2 s, 3 s (each char index i is at time i)
const times = [1, 1.2, 2, 2.2, 3, 3.2];
const words = [w("24:50:15", 0, 1), w("24:50:16", 2, 3), w("24:51:1", 4, 5)];
const limits = { "ظ": 4, "س": 0 };
const lean = (letter: string, partner: string, score: number, time: number): Lean => ({ letter, partner, score, time });

describe("polish tips", () => {
  test("one odd sound is not a habit; twice is a tip", () => {
    const once = polishTips([lean("س", "ص", 1, 1.1), lean("س", "ص", -3, 2.1), lean("س", "ص", -3, 3.1)], words, times, limits);
    expect(once).toEqual([]);
    const twice = polishTips([lean("س", "ص", 1, 1.1), lean("س", "ص", 2, 2.1), lean("س", "ص", -3, 3.1)], words, times, limits);
    expect(twice).toEqual([{ letter: "س", like: "ص", count: 2, of: 3, keys: ["24:50:15", "24:50:16"] }]);
  });
  test("a letter said only once: a clear lean is a tip (the teacher's ظ like ل)", () => {
    expect(polishTips([lean("ظ", "ل", 4.3, 2.1)], words, times, limits)).toEqual([{ letter: "ظ", like: "ل", count: 1, of: 1, keys: ["24:50:16"] }]);
  });
  test("under the studio limit, between words, or a letter without a limit: nothing", () => {
    expect(polishTips([lean("ظ", "ل", 3.9, 2.1)], words, times, limits)).toEqual([]);
    expect(polishTips([lean("ظ", "ل", 5, 9)], words, times, limits)).toEqual([]);
    expect(polishTips([lean("ق", "ك", 9, 2.1)], words, times, limits)).toEqual([]);
  });
  test("pages add up", () => {
    const a = [{ letter: "س", like: "ص", count: 2, of: 5, keys: ["1:1:1"] }];
    expect(mergeTips(a, [{ letter: "س", like: "ص", count: 1, of: 2, keys: ["2:1:1"] }])).toEqual([{ letter: "س", like: "ص", count: 3, of: 7, keys: ["1:1:1", "2:1:1"] }]);
  });
});

describe("lean from the model's output", () => {
  const tokens = new Map([[0, "<blank>"], [1, "س"], [2, "سس"], [3, "ص"], [4, "صص"], [5, "َ"]]);
  test("letter groups include the doubled letter", () => {
    expect(letterIds(tokens, "س")).toEqual([1, 2]);
    expect(letterIds(tokens, "صز")).toEqual([3, 4]);
  });
  test("log-odds of the partner, best of the frame and its neighbours", () => {
    const V = 6, ln = Math.log;
    // frame 0: س sure; frame 1: س 0.6 / ص 0.3 (the written frame); frame 2: س 0.5 / ص 0.4
    const d = new Float32Array([ln(0.01), ln(0.97), ln(0.005), ln(0.01), ln(0.003), ln(0.002), ln(0.05), ln(0.6), ln(0.01), ln(0.3), ln(0.02), ln(0.02), ln(0.05), ln(0.5), ln(0.02), ln(0.4), ln(0.01), ln(0.02)]);
    const s = leanAt(d, V, 1, 3, null, [1, 2], [3, 4]);
    expect(s).toBeCloseTo(ln(0.41 / 0.52), 4);
    // the next call's frames are out of reach at a call's last frame
    expect(leanAt(d, V, 2, 3, null, [1, 2], [3, 4])).toBeCloseTo(ln(0.41 / 0.52), 4);
    expect(leanAt(d.slice(0, 12), V, 1, 2, null, [1, 2], [3, 4])).toBeCloseTo(ln(0.32 / 0.61), 4);
  });
});
