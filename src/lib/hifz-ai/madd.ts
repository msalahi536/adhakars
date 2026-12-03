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
const isVowelCh = (c: string) => SHORT.has(c) || LONG.has(c);
const isVowelTok = (t: string) => Array.from(t).every(isVowelCh);
const longIn = (t: string) => Array.from(t).filter((c) => LONG.has(c)).length;

/**
 * The madd counts the TEXT asks for, syllable by syllable (a letter, then its vowel):
 * ضضَااااااللِۦۦۦۦن -> [6, 4]. The model sometimes writes a long madd that was said short with only
 * 1-2 long marks (ضَاا), so which madd is long comes from the text, how long it was held from the times.
 */
export function textMadds(ph: string): number[] {
  const cs = Array.from(ph);
  const out: number[] = [];
  for (let i = 1; i < cs.length; i++) {
    if (!isVowelCh(cs[i]) || isVowelCh(cs[i - 1])) continue;
    let n = 0;
    for (let j = i; j < cs.length && isVowelCh(cs[j]); j++) if (LONG.has(cs[j])) n++;
    out.push(n);
  }
  return out;
}

/** The syllables of a word (heard from character `from` on), each with the long counts the text asks
 *  for when the heard syllables line up with the text's (same count, or one short at the very end). */
function withText<S extends { k: number; long: number }>(syl: S[], toks: Tok[], from: number, to: number, ph?: string): S[] {
  const mine = syl.filter((s) => toks[s.k].from >= from && toks[s.k].from < to);
  if (!ph) return mine;
  const want = textMadds(ph);
  if (mine.length !== want.length && mine.length !== want.length - 1) return mine;
  return mine.map((s, i) => (want[i] >= 4 ? { ...s, long: want[i] } : s));
}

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
export function maddShort(chars: TimedChar[], from: number, to: number, unit: number | undefined, ayahEnd = false, ph?: string): boolean {
  if (!unit) return false;
  const toks = tokens(chars);
  to = Math.min(to, chars.length);
  let lastLetter = to - 1;
  // the word's last letter: past the vowels and the bounce mark, and the first of a letter heard
  // twice (ٱلْغُيُوبِ heard "...ۥۥۥۥببڇ": a madd before it is still the 'arid one)
  while (lastLetter > from && (SHORT.has(chars[lastLetter].c) || LONG.has(chars[lastLetter].c) || chars[lastLetter].c === "ڇ")) lastLetter--;
  while (lastLetter > from && chars[lastLetter - 1].c === chars[lastLetter].c) lastLetter--;
  for (const s of withText(syllables(toks), toks, from, to, ph)) {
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
  /** counts the text asks for: 4 (muttasil / at a stop) or 6 (lazim / at a stop); 2 for a nasal */
  need: 2 | 4 | 6;
  /** what is held: a madd (default), a ghunnah (نّ / مّ) or a hidden nun (ikhfa / idgham / iqlab) */
  kind?: "madd" | "ghunnah" | "ikhfa";
  /** counts held so far (estimated from the reciter's pace) */
  counts: number;
  /** 0..1+, how full the bar is (1 = held long enough) */
  fill: number;
  /** true once the next letter came: the final length of that madd */
  done: boolean;
  /** when the letter carrying the madd was heard (s) */
  start?: number;
  /** done and held so short it is a mistake (the same line as maddShort) */
  short?: boolean;
  /** the word being held (its key), for placing the meter */
  key?: string;
  /** which syllable of `word.ph` is held (maddHold with a word) */
  syllable?: number;
}

/** How many plain syllables a madd of N counts spans, letter included (studio reciters' medians:
 *  4 counts ~7.6, 6 counts ~11). */
const SPAN_OF: Record<4 | 6, number> = { 4: 5, 6: 11 };
/** Held less than this (plain syllables) is what maddShort flags: the meter says "too short" only then. */
const SHORT_AT: Record<4 | 6, number> = { 4: MADD.short4, 6: MADD.short6 };

/**
 * The madd being held at time `now` (s, same clock as the sound times), or null. A madd is "held"
 * from the letter that carries it until the next letter is heard. word: the word being said (its first
 * heard character and its text): then the text decides which madd is long and how long, so the meter
 * shows even when the model wrote a held madd with only 1-2 long marks.
 */
export function maddHold(chars: TimedChar[], now: number, unit: number | undefined, word?: { from: number; ph: string; exact?: boolean }): MaddHold | null {
  if (!unit) return null;
  const toks = tokens(chars);
  const min = word ? 1 : 4;
  let k = toks.length - 1;
  while (k > 0 && isVowelTok(toks[k].s) && longIn(toks[k].s) < min) k--;
  if (k <= 0 || !isVowelTok(toks[k].s) || isVowelTok(toks[k - 1].s)) return null;
  if (toks.slice(k + 1).some((t) => !isVowelTok(t.s))) return null; // the next letter already came
  let long = longIn(toks[k].s);
  let syllable: number | undefined;
  if (word) {
    if (toks[k].from < word.from) return null;
    // which syllable of the word this is: count the syllables before it
    let idx = 0;
    for (let i = 1; i < k; i++) if (toks[i].from >= word.from && isVowelTok(toks[i].s) && !isVowelTok(toks[i - 1].s)) idx++;
    if (word.exact) {
      // not placed yet: the letters heard so far must be the text's opening letters, and the held
      // syllable is found by its letter (the model may drop a short vowel: إِذَا heard as ءذَا)
      const letters = (cs: string[]) => cs.filter((c) => !isVowelCh(c)).filter((c, i, a) => c !== a[i - 1]);
      const got = letters(chars.slice(word.from, toks[k].from).map((x) => x.c));
      const want = letters(Array.from(word.ph)).slice(0, got.length);
      if (got.length < 2 || got.join("") !== want.join("")) return null;
      const cs = Array.from(word.ph);
      let n = 0, sy = 0, found = -1, prev = "";
      for (let i = 0; i < cs.length && found < 0; i++) {
        if (isVowelCh(cs[i])) continue;
        if (cs[i] !== prev) n++;
        prev = cs[i];
        if (i + 1 < cs.length && isVowelCh(cs[i + 1])) { if (n === got.length) found = sy; sy++; }
      }
      if (found < 0) return null;
      idx = found;
    }
    const wants = textMadds(word.ph);
    const want = wants[idx];
    syllable = idx;
    if (want === undefined) { if (long < 4 || word.exact) return null; } else if (want < 4) return null; else long = want;
    // madd munfasil / silah (the word ends on the madd, a hamza starts the next): Hafs may read it 2
    if (want !== undefined && want < 6 && idx === wants.length - 1 && LONG.has(Array.from(word.ph).pop()!)) return null;
  }
  const need: 4 | 6 = long >= 6 ? 6 : 4;
  const start = toks[k - 1].t;
  const fill = Math.max(0, now - start) / unit / SPAN_OF[need];
  return { need, counts: Math.round(fill * need * 10) / 10, fill, done: false, start, syllable };
}

/**
 * Before the recitation is placed on the page (the reciter may start at any ayah: An-Nasr in the
 * middle of a page, after the basmala or not), find a madd being held by matching the letters heard
 * so far against the text from each ayah start. words: the page's words in order (key, ph);
 * ayahStarts: indexes of the words that start an ayah. Only exact letter matches count.
 */
export function startHold(chars: TimedChar[], now: number, unit: number | undefined, words: { key: string; ph: string }[], ayahStarts: number[]): MaddHold | null {
  if (!unit || chars.length > 160) return null;
  const toks = tokens(chars);
  if (!toks.length || !isVowelTok(toks[toks.length - 1].s)) return null;
  // where a recitation can begin in what was heard: the start, or any letter (after the basmala,
  // whose last vowel the model may drop: ...رَّحِيمِ إِذَا heard as ...رَحِۦم ءذَا)
  const offsets = [0];
  for (let i = 1; i < toks.length; i++) if (!isVowelTok(toks[i].s)) offsets.push(toks[i].from);
  for (const from of offsets) {
    for (const a of ayahStarts) {
      const span = words.slice(a, a + 12);
      const h = maddHold(chars, now, unit, { from, ph: span.map((w) => w.ph).join(""), exact: true });
      if (!h || h.syllable === undefined) continue;
      // the word holding that syllable
      let n = h.syllable;
      for (const w of span) {
        const m = textMadds(w.ph);
        if (n < m.length) {
          // madd munfasil / silah (the word ends on the madd): Hafs may read it 2, no meter
          if (h.need === 4 && n === m.length - 1 && LONG.has(Array.from(w.ph).pop()!)) return null;
          return { ...h, key: w.key };
        }
        n -= m.length;
      }
    }
  }
  return null;
}

/** The final length of a madd that just ended: the one held from `start` (or the latest long one),
 *  now followed by a letter; null if no letter came after it yet. */
export function maddHeld(chars: TimedChar[], unit: number | undefined, start?: number, need?: 4 | 6): MaddHold | null {
  if (!unit) return null;
  const toks = tokens(chars);
  if (start !== undefined && need) {
    const k = toks.findIndex((t) => t.t === start);
    if (k < 0) return null;
    let j = k + 1;
    while (j < toks.length && isVowelTok(toks[j].s)) j++;
    if (j >= toks.length) return null;
    const r = (toks[j].t - start) / unit;
    const fill = r / SPAN_OF[need];
    return { need, counts: Math.round(fill * need * 10) / 10, fill, done: true, start, short: r < SHORT_AT[need] };
  }
  const syl = syllables(toks).filter((s) => s.long >= 4);
  const s = syl[syl.length - 1];
  if (!s) return null;
  const n: 4 | 6 = s.long >= 6 ? 6 : 4;
  const fill = s.span / unit / SPAN_OF[n];
  return { need: n, counts: Math.round(fill * n * 10) / 10, fill, done: true, short: s.span / unit < SHORT_AT[n] };
}

// ---------- qalqalah at a stop (strict level) ----------
// A qalqalah letter (ق ط ب ج د) with sukun at a stop must bounce: after the closure the sound comes
// back for a moment (a burst) before it ends. Said flat, it just fades out. The model writes the
// bounce (ڇ) at a stop whatever was said, so this listens to the loudness instead: the biggest rise
// after a dip in the half second after the letter.
//   Moe's clips: flat 0.1-6.2 dB (أَحَد, ٱلْفَلَق, تَبّ), bounced 26-62 dB; studio reciter at stops:
//   median 11.4 dB, 1st percentile 2.8 dB.
// OFF for now: on 159 people (QDAT bench, teacher-labeled) it caught none of 41 flat endings and
// flagged 1 of 96 bounced ones; it needs a trained detector (phone recordings of flat vs bounced).
export const QALQALAH = { on: false, flat: 2.5, look: 0.45, fps: 100 };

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

// ---------- ghunnah held (strict level) ----------
// A doubled nun or mim (ثُمَّ، إِنَّ، ٱلنَّاسِ) is held with ghunnah for 2 counts. The model writes the
// doubled nasal (مممم / نننن) whatever was said, so this times it like the madd stopwatch: from the
// letter before to the nasal coming out = that letter, its short vowel and the nasal held, in the
// reciter's own plain syllables.
//   studio reciter (1,194 doubled nasals): 1st percentile 0.64 s, median 0.96 s; in syllables 1st pct 2.5
//   Moe: ثُمَّ held 0.80 s / 2.5 syllables (right), said without holding 0.36 s / 1.5
//   QDAT (1,505 recordings of إِنَّكَ, men, women and children, labeled): this line catches 132 of 204
//   not held and flags 8 of 1,173 held (0.7%); studio reciter: 0.1%
// Both must be short: the pace alone is unsure early on or in a slow ayah, a fixed time alone
// would flag a fast (hadr) reciter.
export const GHUNNAH = { short: 1.6, shortSeconds: 0.4 };
const NASAL2 = new Set(["مممم", "نننن"]);

/** Is a doubled nun / mim inside characters [from, to) said without its ghunnah? */
export function ghunnahShort(chars: TimedChar[], from: number, to: number, unit: number | undefined): boolean {
  if (!unit) return false;
  const toks = tokens(chars);
  for (let k = 2; k < toks.length - 1; k++) {
    const t = toks[k];
    if (!NASAL2.has(t.s) || t.from < from || t.from >= to) continue;
    // a plain letter + short vowel right before (not a nasal / madd before it: ںںںمممم is idgham)
    if (!["َ", "ُ", "ِ"].includes(toks[k - 1].s) || isVowelTok(toks[k - 2].s) || toks[k - 2].s.includes("ں")) continue;
    const held = t.t - toks[k - 2].t;
    if (held < GHUNNAH.shortSeconds && held / unit < GHUNNAH.short) return true;
  }
  return false;
}

// ---------- ikhfa / idgham with ghunnah held (strict level) ----------
// A nun sakinah or tanwin hidden before a letter (أَنتَ، مِن شَرِّ) or merged into ي / و (خَيْرًا يَرَهُۥ) keeps
// its nasal sound for 2 counts. The model writes the nasal (ںںں) whatever was said, so this times it:
// from the letter before, through its short vowel and the nasal, to the next letter.
//   QDAT (1,275 recordings of أَنتَ, labeled): catches 223 of 523 not held, flags 0 of 752 held;
//   studio reciter (2,179): 0.05%.
export const IKHFA = { short: 1.8, shortSeconds: 0.5 };
// Iqlab (مِنۢ بَعْدِ -> "mim-ba'di") and ikhfa shafawi (هُم بِ): the model writes م then the nasal ںںں
// before the ب. Timed from the letter before, through its vowel, the م and the nasal. No labeled
// mistakes to tune on, so set just under the studio reciter's lowest (304: 0.5th percentile 0.68 s /
// 2.8 syllables).
export const IQLAB = { short: 2.4, shortSeconds: 0.6 };

/** Is a hidden / merged nun (ںںں) inside characters [from, to) said without holding its nasal? */
export function ikhfaShort(chars: TimedChar[], from: number, to: number, unit: number | undefined): boolean {
  if (!unit) return false;
  const toks = tokens(chars);
  for (let k = 2; k + 1 < toks.length; k++) {
    const t = toks[k];
    if (t.s !== "ںںں" || t.from < from || t.from >= to) continue;
    const next = toks[k + 1].s;
    // iqlab / ikhfa shafawi: ...َ م ںںں ب
    if (toks[k - 1].s === "م" && next.startsWith("ب")) {
      if (k < 3 || !["َ", "ُ", "ِ"].includes(toks[k - 2].s) || isVowelTok(toks[k - 3].s)) continue;
      const held = toks[k + 1].t - toks[k - 3].t;
      if (held < IQLAB.shortSeconds && held / unit < IQLAB.short) return true;
      continue;
    }
    // a plain letter + short vowel before; a letter (not a doubled م / ن: that's timed as ghunnah) after
    if (!["َ", "ُ", "ِ"].includes(toks[k - 1].s) || isVowelTok(toks[k - 2].s) || toks[k - 2].s.includes("ں")) continue;
    if (isVowelTok(next) || next.startsWith("م") || next.startsWith("ن")) continue;
    const held = toks[k + 1].t - toks[k - 2].t;
    if (held < IKHFA.shortSeconds && held / unit < IKHFA.short) return true;
  }
  return false;
}

// ---------- madd 'arid kept the same length (strict level) ----------
// At an ayah's end the reciter may hold the madd before the last letter 2, 4 or 6 counts, but must
// keep to one choice. The model's times can't tell these apart (it writes the madd as the text asks),
// the loudness can: how long the vowel sounds, from its peak until it falls 12 dB.
//   QDAT (teacher-labeled ٱلْغُيُوبِ): 2 counts median 0.11 s, 4 counts 0.81 s, 6 counts 2.1 s
//   studio reciter, each 'arid vs the median of its surah: 98% within x0.55 - x1.9
// Flagged only far outside one's own habit (under a quarter or over 4x the median of the earlier
// ones, 3 heard first): studio, 962 ayah ends replayed by surah: 1 flagged.
export const ARID = { ratio: 4, minHeard: 3, drop: 12 };

/** How long (s) the madd before the last letter of characters [from, to) sounds, or undefined. */
export function aridLength(chars: TimedChar[], from: number, to: number, energy: number[] | undefined): number | undefined {
  if (!energy) return undefined;
  const toks = tokens(chars);
  let j = -1;
  for (let i = toks.length - 1; i >= 0; i--) if (toks[i].from < to && !isVowelTok(toks[i].s) && toks[i].s !== "ڇ") { j = i; break; }
  const k = j - 1;
  if (k < 1 || toks[k].from < from || !isVowelTok(toks[k].s) || longIn(toks[k].s) < 2 || isVowelTok(toks[k - 1].s)) return undefined;
  const c = Math.floor(toks[k - 1].t * QALQALAH.fps), a = Math.max(0, c - 10);
  if (c + 30 > energy.length) return undefined;
  let p = a;
  for (let i = a; i < Math.min(energy.length, a + 60); i++) if (energy[i] > energy[p]) p = i;
  let e = p;
  while (e < Math.min(energy.length, a + 310) && energy[e] > energy[p] - ARID.drop) e++;
  return (e - p) / QALQALAH.fps;
}

/** Is this 'arid length far off the reciter's own (the median of the earlier ones)? */
export function aridInconsistent(len: number, earlier: number[]): "short" | "long" | undefined {
  if (earlier.length < ARID.minHeard) return undefined;
  const s = [...earlier].sort((a, b) => a - b), m = s[Math.floor(s.length / 2)];
  if (m <= 0) return undefined;
  if (len < m / ARID.ratio) return "short";
  if (len > m * ARID.ratio && len > 0.6) return "long";
  return undefined;
}

// ---------- the live nasal meter (ghunnah / ikhfa held 2 counts) ----------
/** Seconds from the letter before to a full 2-count nasal (studio reciter: ghunnah 1st percentile
 *  0.64 s, ikhfa 0.52 s, medians ~1 s). */
const NASAL_FULL = { ghunnah: 0.7, ikhfa: 0.65 };

function nasalAt(toks: Tok[], k: number): { kind: "ghunnah" | "ikhfa"; start: number } | null {
  const s = toks[k]?.s;
  if (s === "مممم" || s === "نننن") {
    if (k < 2 || !["َ", "ُ", "ِ"].includes(toks[k - 1].s) || isVowelTok(toks[k - 2].s) || toks[k - 2].s.includes("ں")) return null;
    return { kind: "ghunnah", start: toks[k - 2].t };
  }
  if (s === "ںںں") {
    if (k >= 3 && toks[k - 1].s === "م" && ["َ", "ُ", "ِ"].includes(toks[k - 2].s) && !isVowelTok(toks[k - 3].s)) return { kind: "ikhfa", start: toks[k - 3].t };
    if (k < 2 || !["َ", "ُ", "ِ"].includes(toks[k - 1].s) || isVowelTok(toks[k - 2].s)) return null;
    return { kind: "ikhfa", start: toks[k - 2].t };
  }
  return null;
}

/** A doubled / hidden nun or mim being held right now (the latest sound, nothing after it yet), or null. */
export function nasalHold(chars: TimedChar[], now: number): MaddHold | null {
  const toks = tokens(chars);
  const k = toks.length - 1;
  const n = nasalAt(toks, k);
  if (!n) return null;
  const fill = Math.max(0, now - n.start) / NASAL_FULL[n.kind];
  return { need: 2, kind: n.kind, counts: Math.round(fill * 20) / 10, fill, done: false, start: n.start };
}

/** The final length of the nasal held from `start` (now followed by a sound), or null. */
export function nasalHeld(chars: TimedChar[], unit: number | undefined, start: number, kind: "ghunnah" | "ikhfa"): MaddHold | null {
  const toks = tokens(chars);
  for (let k = 0; k + 1 < toks.length; k++) {
    const n = nasalAt(toks, k);
    if (!n || n.start !== start) continue;
    const held = toks[k + 1].t - start;
    const fill = held / NASAL_FULL[kind];
    const rule = kind === "ghunnah" ? GHUNNAH : IKHFA;
    const short = held < rule.shortSeconds && (!unit || held / unit < rule.short);
    return { need: 2, kind, counts: Math.round(fill * 20) / 10, fill, done: true, start, short };
  }
  return null;
}
