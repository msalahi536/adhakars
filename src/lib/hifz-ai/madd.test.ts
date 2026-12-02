import { describe, expect, test } from "bun:test";
import { maddHold, maddShort, syllableUnit } from "./madd";

// "wa la ḍ-ḍāāāāāā-l-lī-n" as the model gives it: each sound with the time it came out (s).
// Plain syllables every 0.2 s set the reciter's pace; the ضض + 6-count madd is followed by لل
// after `held` seconds.
function ayah(held: number) {
  const toks: [string, number][] = [];
  let t = 0;
  for (const s of ["ب", "َ", "ك", "َ", "ت", "َ", "ب", "ِ", "ق", "َ", "م", "ُ", "ر", "َ", "و", "َ", "ل", "َ"]) { toks.push([s, t]); t += 0.1; }
  toks.push(["ضض", t]); toks.push(["َاااااا", t + 0.1]); t += held;
  toks.push(["لل", t]); toks.push(["ِ", t + 0.1]); toks.push(["ن", t + 0.4]);
  return toks.flatMap(([s, tm]) => Array.from(s).map((c) => ({ c, t: tm })));
}

describe("madd stopwatch", () => {
  test("the reciter's pace is their plain syllable", () => expect(syllableUnit(ayah(2.2))).toBeCloseTo(0.2, 5));
  test("a 6-count madd held ~11 syllables is fine", () => expect(maddShort(ayah(2.2), 0, 1000, syllableUnit(ayah(2.2)))).toBe(false));
  test("the same madd said short (2 counts) is flagged", () => expect(maddShort(ayah(0.5), 0, 1000, syllableUnit(ayah(0.5)))).toBe(true));
  test("no times, no judgement", () => expect(maddShort(ayah(0.5).map(({ c }) => ({ c })), 0, 1000, undefined)).toBe(false));
  test("the meter fills while the madd is held", () => {
    const upTo = ayah(2.2).filter((x) => x.t <= 2.0);
    const h = maddHold(upTo, 2.9, syllableUnit(upTo))!;
    expect(h.need).toBe(6);
    expect(h.fill).toBeGreaterThan(0.4);
    expect(h.fill).toBeLessThan(0.7);
    expect(maddHold(ayah(2.2), 5, syllableUnit(ayah(2.2)))).toBeNull(); // the next letter came
  });
});
