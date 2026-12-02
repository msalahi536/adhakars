// Madd stopwatch (strict level): a long madd said short.
//
// The model writes a madd at the length the TEXT asks for, whatever was said (it "autocorrects"),
// so its letters cannot tell a short madd from a long one. Its TIMING can: each sound comes out at
// the moment it is heard, so the time from the letter that carries the madd to the next letter is
// how long that syllable was held. That is measured against the reciter's own pace: the median
// length of their plain short syllables (consonant + short vowel) in this recitation.
//
// Tuned on Moe's clips (said short vs said right) and on a studio reciter over 762 ayat:
//   6-count madd (lazim, e.g. ٱلضَّآلِّينَ, الٓمٓ): studio >= 9.9 syllables, right 10.8-11.0, said short 2.7-3.4
//   4-count madd (muttasil, e.g. جَآءَ, أُولَٰٓئِكَ): studio 1st percentile 2.8 (3 of 472 below 1.6),
//     right 3.2-4.6, said short 0.8-1.2
// Not judged: a madd before a word's last letter at a stop (madd 'arid: 2, 4 or 6 counts are all
// allowed there), madd munfasil (2 is allowed by at-Tayyibah), a 6-count madd on a hamza (the model marks a few of those that are not lazim),
// and too-LONG madds (a pause inside the ayah looks the same as a held vowel).

export const MADD = {
  /** a 6-count madd held less than this many plain syllables is said short */
  short6: 6,
  /** a 4-count madd held less than this many plain syllables is said short */
  short4: 1.6,
  /** a gap this long (s) after the next letter = a stop */
  stop: 0.5,
  /** the reciter's pace needs at least this many plain syllables heard... */
  minSyllables: 6,
  /** ...until then, a typical plain syllable (s): studio reciters 0.20-0.28, Moe 0.20-0.32 */
  defaultUnit: 0.22,
};

const SHORT = new Set(["َ", "ُ", "ِ"]);
const LONG = new Set(["ا", "ۥ", "ۦ"]);
const isVowelTok = (t: string) => Array.from(t).every((c) => SHORT.has(c) || LONG.has(c));

export interface TimedChar { c: string; t?: number }
interface Tok { s: string; t: number; from: number; to: number }

/** Characters that came out together (the same moment) are one sound. */
function tokens(chars: TimedChar[]): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < chars.length; i++) {
    const { c, t } = chars[i];
    if (t === undefined) return [];
    const last = out[out.length - 1];
    if (last && last.t === t) { last.s += c; last.to = i + 1; } else out.push({ s: c, t, from: i, to: i + 1 });
  }
  return out;
}

interface Syllable { k: number; next: number; long: number; span: number; stop: boolean; hamza: boolean }

function syllables(toks: Tok[]): Syllable[] {
  const out: Syllable[] = [];
  for (let k = 1; k < toks.length; k++) {
    if (!isVowelTok(toks[k].s) || isVowelTok(toks[k - 1].s)) continue;
    let j = k + 1;
    while (j < toks.length && isVowelTok(toks[j].s)) j++;
    if (j >= toks.length) continue; // nothing after it yet
    let m = j + 1;
    while (m < toks.length && isVowelTok(toks[m].s)) m++;
    out.push({
      k,
      next: j,
      long: Array.from(toks[k].s).filter((c) => LONG.has(c)).length,
      span: toks[j].t - toks[k - 1].t,
      stop: m >= toks.length || toks[m].t - toks[j].t > MADD.stop,
      hamza: toks[k - 1].s.includes("ء"),
    });
  }
  return out;
}

/** The reciter's pace: the median time of a plain short syllable (a typical one until enough are
 *  heard), or undefined when the sounds carry no times. */
export function syllableUnit(chars: TimedChar[]): number | undefined {
  if (!chars.length || chars.some((c) => c.t === undefined)) return undefined;
  const spans = syllables(tokens(chars)).filter((s) => s.long === 0 && s.span < 3).map((s) => s.span).sort((a, b) => a - b);
  if (spans.length < MADD.minSyllables) return MADD.defaultUnit;
  return spans[Math.floor(spans.length / 2)];
}

/**
 * Is a long madd inside characters [from, to) of the recitation said short?
 * chars: everything heard so far, with the time each came out; unit: syllableUnit(chars).
 * ayahEnd: the word ends its ayah - a 4-count madd before its last letter is madd 'arid at a stop
 * and a plain 2-count madd when joined to the next ayah, never a 4-count one (ٱلْمُسْتَقِيمَ).
 */
export function maddShort(chars: TimedChar[], from: number, to: number, unit: number | undefined, ayahEnd = false): boolean {
  if (!unit) return false;
  const toks = tokens(chars);
  to = Math.min(to, chars.length);
  let lastLetter = to - 1;
  while (lastLetter > from && (SHORT.has(chars[lastLetter].c) || LONG.has(chars[lastLetter].c))) lastLetter--;
  for (const s of syllables(toks)) {
    const tok = toks[s.k];
    if (tok.from < from || tok.from >= to) continue;
    const r = s.span / unit;
    // a madd right before an ayah's last letter is madd 'arid at a stop (2, 4 or 6 all fine) and a
    // plain 2-count madd when joined to the next ayah - whatever length the model wrote (نَسْتَعِينُ)
    const arid = ayahEnd && toks[s.next].to > lastLetter;
    if (s.long >= 6 && !s.hamza && !arid && r < MADD.short6) return true;
    // madd munfasil (the madd ends the word, the hamza starts the next: بِمَآ أُنزِلَ): Hafs reads it
    // 4-5 by ash-Shatibiyyah but 2 (qasr) by at-Tayyibah, so a short one is not a mistake
    const munfasil = toks[s.next].from >= to;
    if (s.long >= 4 && s.long < 6 && !s.stop && !arid && !munfasil && r < MADD.short4) return true;
  }
  return false;
}

/** A long madd being held right now (for a live "hold it until the bar is full" meter). */
export interface MaddHold {
  /** counts the text asks for: 4 (muttasil / at a stop) or 6 (lazim / at a stop) */
  need: 4 | 6;
  /** counts held so far (estimated from the reciter's pace) */
  counts: number;
  /** 0..1+, how full the bar is (1 = held long enough) */
  fill: number;
  /** true once the next letter came: the final length of that madd */
  done: boolean;
}

/** How many plain syllables a madd of N counts spans, letter included (studio reciters' medians:
 *  4 counts ~7.6, 6 counts ~11). */
const SPAN_OF: Record<4 | 6, number> = { 4: 7.5, 6: 11 };

/**
 * The madd being held at time `now` (s, same clock as the sound times), or null. A madd is "held"
 * from the letter that carries it until the next letter is heard.
 */
export function maddHold(chars: TimedChar[], now: number, unit: number | undefined): MaddHold | null {
  if (!unit) return null;
  const toks = tokens(chars);
  let k = toks.length - 1;
  while (k > 0 && isVowelTok(toks[k].s) && Array.from(toks[k].s).filter((c) => LONG.has(c)).length < 4) k--;
  if (k <= 0 || !isVowelTok(toks[k].s) || isVowelTok(toks[k - 1].s)) return null;
  if (toks.slice(k + 1).some((t) => !isVowelTok(t.s))) return null; // the next letter already came
  const long = Array.from(toks[k].s).filter((c) => LONG.has(c)).length;
  const need: 4 | 6 = long >= 6 ? 6 : 4;
  const fill = Math.max(0, now - toks[k - 1].t) / unit / SPAN_OF[need];
  return { need, counts: Math.round(fill * need * 10) / 10, fill, done: false };
}

/** The final length of the madd that just ended (the latest one, now followed by a letter), or null. */
export function maddHeld(chars: TimedChar[], unit: number | undefined): MaddHold | null {
  if (!unit) return null;
  const toks = tokens(chars);
  const syl = syllables(toks).filter((s) => s.long >= 4);
  const s = syl[syl.length - 1];
  if (!s) return null;
  const need: 4 | 6 = s.long >= 6 ? 6 : 4;
  const fill = s.span / unit / SPAN_OF[need];
  return { need, counts: Math.round(fill * need * 10) / 10, fill, done: true };
}

// ---------- qalqalah at a stop (strict level) ----------
// A qalqalah letter (ق ط ب ج د) with sukun at a stop must bounce: after the closure the sound comes
// back for a moment (a burst) before it ends. Said flat, it just fades out. The model writes the
// bounce (ڇ) at a stop whatever was said, so this listens to the loudness instead: the biggest rise
// after a dip in the half second after the letter.
//   Moe's clips: flat 0.1-6.2 dB (أَحَد, ٱلْفَلَق, تَبّ), bounced 26-62 dB; studio reciter at stops:
//   median 11.4 dB, 1st percentile 2.8 dB.
export const QALQALAH = { flat: 2.5, look: 0.45, fps: 100 };

/** Loudness (dB) of each 10 ms of 16 kHz audio. */
export function frameEnergy(samples: Float32Array): number[] {
  const out: number[] = [];
  for (let i = 0; i + 160 <= samples.length; i += 160) {
    let s = 0;
    for (let j = i; j < i + 160; j++) s += samples[j] * samples[j];
    out.push(10 * Math.log10(s / 160 + 1e-10));
  }
  return out;
}

/** The burst (dB) after a qalqalah letter heard at time t, or undefined when the audio isn't there yet. */
export function qalqalahBurst(energy: number[], t: number): number | undefined {
  const a = Math.max(0, Math.floor(t * QALQALAH.fps) - 10);
  const b = Math.floor((t + QALQALAH.look) * QALQALAH.fps);
  if (b > energy.length || b - a < 8) return undefined;
  let lo = energy[a], best = 0;
  for (let i = a + 1; i < b; i++) { lo = Math.min(lo, energy[i]); best = Math.max(best, energy[i] - lo); }
  return best;
}
