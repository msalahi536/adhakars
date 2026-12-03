import { describe, expect, test } from "bun:test";
import { aridInconsistent, nasalHeld, nasalHold, ghunnahShort, ikhfaShort, maddHeld, maddHold, maddShort, qalqalahBurst, QALQALAH, startHold, syllableUnit, textMadds } from "./madd";

// "wa la ḍ-ḍāāāāāā-l-lī-n" as the model gives it: each sound with the time it came out (s).
// Plain syllables every 0.2 s set the reciter's pace; the ضض + 6-count madd is followed by لل
// after `held` seconds.
function ayah(held: number, madd = "َاااااا") {
  const toks: [string, number][] = [];
  let t = 0;
  for (const s of ["ب", "َ", "ك", "َ", "ت", "َ", "ب", "ِ", "ق", "َ", "م", "ُ", "ر", "َ", "و", "َ", "ل", "َ"]) { toks.push([s, t]); t += 0.1; }
  toks.push(["ضض", t]); toks.push([madd, t + 0.1]); t += held;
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
  test("the text says which madd is long and how long", () => {
    expect(textMadds("ضضَااااااللِۦۦۦۦن")).toEqual([6, 4]);
    expect(textMadds("ءَلِفلَااااااںںںممممِۦۦۦۦۦۦم")).toEqual([0, 0, 6, 6]);
  });
  // the model wrote ٱلضَّآلِّينَ said short as ضَاا (2 long marks): the text still knows it is 6
  const said = (held: number) => ayah(held, "َاا");
  const from = 18; // ضض starts the word
  const word = { from, ph: "ضضَااااااللِۦۦۦۦن" };
  test("a short-written long madd: judged and metered from the text", () => {
    expect(maddShort(said(0.5), from, 1000, syllableUnit(said(0.5)), false, word.ph)).toBe(true);
    expect(maddShort(said(2.2), from, 1000, syllableUnit(said(2.2)), false, word.ph)).toBe(false);
    const upTo = said(0.5).filter((x) => x.t <= 2.0);
    const h = maddHold(upTo, 2.1, syllableUnit(upTo), word)!;
    expect(h.need).toBe(6);
    const end = maddHeld(said(0.5), syllableUnit(said(0.5)), h.start, h.need)!;
    expect(end.done).toBe(true);
    expect(end.short).toBe(true);
    expect(maddHeld(said(2.2), syllableUnit(said(2.2)), h.start, 6)!.short).toBe(false);
  });
  test("no meter on madd munfasil (2 is allowed): بِمَآ before أُنزِلَ", () => {
    const toks: [string, number][] = [["ب", 0], ["ِ", 0.1], ["م", 0.2], ["َاااا", 0.3]];
    const chars = toks.flatMap(([s, t]) => Array.from(s).map((c) => ({ c, t })));
    expect(maddHold(chars, 0.6, 0.2, { from: 0, ph: "بِمَاااا" })).toBeNull();
    const jaa = [{ c: "ج", t: 0 }, ...Array.from("َاااا").map((c) => ({ c, t: 0.1 }))];
    expect(maddHold(jaa, 0.6, 0.2, { from: 0, ph: "جَااااءَ" })).not.toBeNull();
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
  test("at the very start (nothing placed), الٓمٓ gets its meter only when the text agrees", () => {
    const ph = "ءَلِفلَااااااںںںممممِۦۦۦۦۦۦم";
    const alm = [["ء", 0], ["َ", 0.1], ["ل", 0.2], ["ِ", 0.3], ["ف", 0.4], ["ل", 0.5], ["َاااااا", 0.6]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    expect(maddHold(alm, 1.2, 0.2, { from: 0, ph, exact: true })?.need).toBe(6);
    // started with the basmala instead: its ٱلرَّحِيمِ is not this word's madd
    const bsm = [["ب", 0], ["ِ", 0.1], ["س", 0.2], ["م", 0.3], ["ِ", 0.4], ["ل", 0.5], ["َاا", 0.6], ["ه", 0.7], ["ِ", 0.8], ["ر", 0.9], ["َ", 1], ["ح", 1.1], ["ِۦۦۦۦ", 1.2]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    expect(maddHold(bsm, 1.6, 0.2, { from: 0, ph, exact: true })).toBeNull();
    expect(maddHold(bsm.filter((x) => x.t <= 0.6), 1.0, 0.2, { from: 0, ph, exact: true })).toBeNull(); // the lam of Allah
  });
  test("starting An-Nasr mid-page after the basmala, the model dropping a vowel: jaa'a gets its meter", () => {
    const words = [{ key: "109:6:6", ph: "دِۦن" }, { key: "110:1:1", ph: "ءِذَاا" }, { key: "110:1:2", ph: "جَااااءَ" }, { key: "110:1:3", ph: "نَصرُ" }];
    const heard = [["ر", 0], ["َ", 0.1], ["ح", 0.2], ["ِۦۦۦۦ", 0.3], ["م", 0.8], ["ء", 1.0], ["ذ", 1.1], ["َاا", 1.2], ["ج", 1.4], ["َاااا", 1.5]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    const h = startHold(heard, 2.0, 0.2, words, [0, 1])!;
    expect(h.key).toBe("110:1:2");
    expect(h.need).toBe(4);
    expect(startHold(heard.slice(0, 10), 1.3, 0.2, words, [0, 1])).toBeNull(); // idha: a 2-count madd
  });
  test("ghunnah: a doubled nun / mim held 2 counts, or not", () => {
    const tm = (gap: number) => [["ث", 0], ["ُ", 0.1], ["مممم", gap], ["َ", gap + 0.2], ["ك", gap + 0.3]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    expect(ghunnahShort(tm(0.3), 0, 100, 0.25)).toBe(true); // 0.3 s, 1.2 syllables: not held
    expect(ghunnahShort(tm(0.6), 0, 100, 0.25)).toBe(false); // 2.4: held
    // idgham (ںںںمممم) is not timed here
    const idg = [["ه", 0], ["ُ", 0.1], ["ںںں", 0.15], ["مممم", 0.2], ["ِ", 0.3], ["ن", 0.4]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    expect(ghunnahShort(idg, 0, 100, 0.25)).toBe(false);
  });
  test("ikhfa: أَنتَ with its nasal held, or said straight through", () => {
    const anta = (gap: number) => [["ء", 0], ["َ", 0.1], ["ںںں", gap * 0.6], ["ت", gap], ["َ", gap + 0.1]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    expect(ikhfaShort(anta(0.35), 0, 100, 0.25)).toBe(true); // 0.35 s, 1.4 syllables
    expect(ikhfaShort(anta(0.8), 0, 100, 0.25)).toBe(false);
  });
  test("iqlab / ikhfa shafawi: مِنۢ بَعْدِ with the m-nasal held, or rushed", () => {
    const minba = (gap: number) => [["م", 0], ["ِ", 0.1], ["م", 0.2], ["ںںں", gap * 0.7], ["ب", gap], ["َ", gap + 0.1]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    expect(ikhfaShort(minba(0.4), 0, 100, 0.25)).toBe(true); // 0.4 s, 1.6 syllables
    expect(ikhfaShort(minba(0.9), 0, 100, 0.25)).toBe(false);
  });
  test("madd 'arid kept to one length: a 2 among 4s (or a 6 among 2s) is off, small wobbles are fine", () => {
    expect(aridInconsistent(0.15, [0.8, 0.9, 0.75])).toBe("short");
    expect(aridInconsistent(2.2, [0.12, 0.2, 0.15])).toBe("long");
    expect(aridInconsistent(0.5, [0.8, 0.9, 0.75])).toBeUndefined();
    expect(aridInconsistent(0.15, [0.8, 0.9])).toBeUndefined(); // too few heard yet
  });
  test("the nasal meter: ثُمَّ held (fills), rushed (too short)", () => {
    const thumma = (gap: number) => [["ث", 0], ["ُ", 0.1], ["مممم", 0.15], ["َ", gap], ["ك", gap + 0.1]].flatMap(([s, t]) => Array.from(s as string).map((c) => ({ c, t: t as number })));
    const live = nasalHold(thumma(0.9).filter((x) => x.t <= 0.15), 0.5);
    expect(live?.kind).toBe("ghunnah");
    expect(live?.need).toBe(2);
    expect(live!.fill).toBeGreaterThan(0.6);
    expect(nasalHeld(thumma(0.9), 0.25, 0, "ghunnah")!.short).toBe(false);
    expect(nasalHeld(thumma(0.3), 0.25, 0, "ghunnah")!.short).toBe(true);
  });
});
