import { describe, expect, test } from "bun:test";
import { maddHold, maddShort, qalqalahBurst, QALQALAH, syllableUnit } from "./madd";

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

describe("qalqalah at a stop", () => {
  // loudness every 10 ms: the letter at 1.0 s, then fading out (flat) or dipping and coming back (bounce)
  const base = Array(100).fill(-15);
  const flat = [...base, ...Array.from({ length: 60 }, (_, i) => -15 - i)];
  const bounced = [...base, ...Array.from({ length: 60 }, (_, i) => (i < 8 ? -15 - 4 * i : i < 14 ? -47 + 5 * (i - 8) : -17 - 2 * (i - 14)))];
  test("flat: no burst", () => expect(qalqalahBurst(flat, 1.0)!).toBeLessThan(QALQALAH.flat));
  test("bounce: a burst after the dip", () => expect(qalqalahBurst(bounced, 1.0)!).toBeGreaterThan(20));
  test("not heard yet: no judgement", () => expect(qalqalahBurst(base, 1.0)).toBeUndefined());
});
