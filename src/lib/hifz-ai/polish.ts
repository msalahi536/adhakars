/**
 * Polish tips (strict level): letters said in a way that leans toward a similar letter - an س with
 * some ص in it, a ظ that sounds almost like ل, a ه blended toward ء. The model still writes the
 * right letter (close enough), so these are never mistakes: a gentle tip, and only when it happens
 * more than once.
 *
 * How: when the model writes a letter, how much of its belief at that moment went to the similar
 * letter(s) (log-odds, partner vs the letter itself). Each letter's limit is where clean studio
 * reciters almost never go (99.9th percentile of ~1,200 ayat from many reciters, same streaming as
 * the app), so a tip means "outside what good reciters do", not "different from one qari".
 * Checked: ~60 everyday QDAT readers - 3 of 60 clips get a tip; Moe's and Laiba's test recordings -
 * almost none. A teacher's notes on one phone recording (An-Nur 24:50-53): his unclear qaf of
 * وَيَتَّقْهِ came out as a tip; his "the ظ almost sounds like a ل" leaned that way but stayed under
 * the limit (studio reciters' ظ varies too much there) - this catches the clearest cases only.
 */
import type { WordResult } from "./checker";

/** the letter -> the letters it is commonly confused with */
export const PARTNERS: Record<string, string> = {
  "س": "صز", "ص": "س", "ت": "ط", "ط": "ت", "د": "ض", "ض": "دظ", "ذ": "ظز", "ظ": "ذضلز", "ز": "ذس",
  "ك": "ق", "ق": "ك", "ه": "حء", "ح": "هخ", "ء": "ع", "ع": "ءح", "ث": "سذ", "غ": "خ", "خ": "حغ",
};

/** per letter: log-odds above which clean reciters (almost) never go - the 99.9th percentile of 1,200
 *  studio ayat (21,000 letters), the app's own streaming. Wide ones (ظ, ط, ث, ز) are letters the
 *  model often half-hears as their partner even from good reciters: only a big lean counts there. */
export const LIMITS: Record<string, number> = { "ء": 0.52, "ه": 1.6, "ت": -2.62, "ك": -0.08, "ع": 0.62, "ق": 0.35, "س": 0.42, "د": 1.72, "ذ": -0.11, "ح": 0.54, "خ": 0.96, "ص": 1.06, "ض": 1.8, "ز": 3.44, "ث": 4.56, "ط": 4.31, "غ": 0.84, "ظ": 5.46 };

export interface Lean { letter: string; partner: string; score: number; time: number }
export interface PolishTip {
  letter: string; // what the text has
  like: string; // what it leaned toward
  count: number; // how many times
  of: number; // out of how many times the letter was said
  keys: string[]; // the words (s:a:w)
}

/** token ids that are this letter alone (ص and its doubled form صص), for the recognizer */
export function letterIds(tokens: Map<number, string>, letters: string): number[] {
  const out: number[] = [];
  for (const [id, t] of tokens) if (t && letters.includes(t[0]) && Array.from(t).every((c) => c === t[0])) out.push(id);
  return out;
}

const lse = (d: Float32Array, base: number, ids: number[]) => {
  let m = -Infinity;
  for (const i of ids) m = Math.max(m, d[base + i]);
  if (m === -Infinity) return m;
  let s = 0;
  for (const i of ids) s += Math.exp(d[base + i] - m);
  return m + Math.log(s);
};

/** The lean of a letter written at output frame t: max over frames t-1..t+1 (within reach) of
 *  log P(similar letters) - log P(the letter). `prev` = the frame before this call's first one. */
export function leanAt(d: Float32Array, vocab: number, t: number, frames: number, prev: Float32Array | null, mine: number[], partners: number[]): number {
  let best = -Infinity;
  for (let k = t - 1; k <= Math.min(frames - 1, t + 1); k++) {
    let row: Float32Array, base: number;
    if (k < 0) { if (!prev) continue; row = prev; base = 0; }
    else { row = d; base = k * vocab; }
    best = Math.max(best, lse(row, base, partners) - lse(row, base, mine));
  }
  return best;
}

/** Tips for a recitation: leans over their letter's limit, grouped by letter and what it leaned to.
 *  A tip needs 2+ times (one odd sound is not a habit), or 1 time when the letter came up only once
 *  or twice. Words are found by time. */
export function polishTips(leans: Lean[], words: WordResult[], times: number[], limits = LIMITS): PolishTip[] {
  const said = new Map<string, number>();
  const groups = new Map<string, PolishTip>();
  for (const l of leans) {
    said.set(l.letter, (said.get(l.letter) ?? 0) + 1);
    const lim = limits[l.letter];
    if (lim === undefined || l.score < lim) continue;
    const key = wordAt(words, times, l.time);
    if (!key) continue; // not inside a recited word (a breath, an isti'adha): no tip
    const id = l.letter + l.partner;
    const g = groups.get(id) ?? { letter: l.letter, like: l.partner, count: 0, of: 0, keys: [] };
    g.count++;
    if (!g.keys.includes(key)) g.keys.push(key);
    groups.set(id, g);
  }
  const out: PolishTip[] = [];
  for (const g of groups.values()) {
    g.of = said.get(g.letter) ?? g.count;
    if (g.count >= 2 || g.of <= 2) out.push(g);
  }
  return out.sort((a, b) => b.count - a.count);
}

function wordAt(words: WordResult[], times: number[], t: number): string | undefined {
  for (const w of words) {
    if (w.at === undefined || w.end === undefined || w.status === "pending") continue;
    const a = times[w.at], b = times[w.end];
    if (a !== undefined && b !== undefined && t >= a - 0.12 && t <= b + 0.12) return w.key;
  }
}

/** Merge two pages' tips (same letter and lean: counts add up). */
export function mergeTips(a: PolishTip[] = [], b: PolishTip[] = []): PolishTip[] {
  const m = new Map<string, PolishTip>();
  for (const t of [...a, ...b]) {
    const id = t.letter + t.like, o = m.get(id);
    m.set(id, o ? { ...o, count: o.count + t.count, of: o.of + t.of, keys: [...new Set([...o.keys, ...t.keys])] } : { ...t, keys: [...t.keys] });
  }
  return [...m.values()].sort((x, y) => y.count - x.count);
}
