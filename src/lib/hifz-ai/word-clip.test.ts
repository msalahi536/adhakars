import { describe, expect, test } from "bun:test";
import { heardWord } from "./word-clip";
import type { CheckResult } from "./checker";

const result = { words: [
  { key: "1:1:1", text: "", status: "correct", expected: "", heard: "", at: 0, end: 3 },
  { key: "1:1:2", text: "", status: "skipped", expected: "", heard: "" },
  { key: "1:1:3", text: "", status: "wrong", expected: "", heard: "", at: 4, end: 6 },
], extras: [], reachedIndex: 3, startIndex: 0, startKey: "1:1:1" } as unknown as CheckResult;

describe("word clip", () => {
  test("only a word the user actually said has a clip of its own", () => {
    expect(heardWord(result, "1:1:1")).toBe(true);
    expect(heardWord(result, "1:1:3")).toBe(true);
    expect(heardWord(result, "1:1:2")).toBe(false);
    expect(heardWord(result, "9:9:9")).toBe(false);
  });
});

test("mistake rows list wrong, skipped and added words in reading order", async () => {
  const { mistakeRows } = await import("./word-clip");
  const r = { ...result, extras: [{ atKey: "1:1:1", heard: "x", kind: "extra" }, { atKey: "1:1:1", heard: "x", kind: "extra" }] } as unknown as CheckResult;
  expect(mistakeRows(r).map(m => `${m.key}${m.added ? "+" : ""}`)).toEqual(["1:1:1+", "1:1:2", "1:1:3"]);
});

test("slices exact samples with fades and encodes a 16-bit mono WAV", async () => {
  const { sliceSamples, encodeWav } = await import("./word-clip");
  const rate = 1000, ch = new Float32Array(2000).fill(0.5);
  const buf = { sampleRate: rate, numberOfChannels: 1, length: ch.length, getChannelData: () => ch };
  const s = sliceSamples(buf, 0.5, 0.75);
  expect(s.length).toBe(250);
  expect(s[0]).toBe(0);
  expect(s[125]).toBeCloseTo(0.5);
  const wav = encodeWav(s, rate);
  expect(wav.size).toBe(44 + 250 * 2);
  expect(wav.type).toBe("audio/wav");
});
