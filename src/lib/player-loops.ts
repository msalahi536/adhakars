/** Repeat rules for the Quran player, kept pure so they can be tested:
 *  - verse loop: one ayah over and over (long-press "Repeat");
 *  - ayah repeat: each ayah N times before moving on (hifz listening: 1, 3, 5, 7 or 10×);
 *  - range: play ayat a..b and start again at a.
 *  The player calls `loopStep` from its animation frame and from timeupdate (the only clock that
 *  keeps running on a locked iPhone), and once more when the audio ends. */

export interface Timing { key: string; from: number; to: number }
export interface LoopConfig {
  verse: string | null;
  ayahRepeat: number;
  range: { from: string; to: string } | null;
}
export interface LoopMemory { verse: string | null; done: number }

/** How early (ms) before an ayah's end the jump happens, so no syllable of the next ayah leaks in
 *  even when the clock only ticks every 250 ms. */
export const LOOP_LEAD = 60;

const verseNo = (key: string) => { const [s, a] = key.split(":").map(Number); return s! * 1000 + a!; };

/** Returns where to seek (ms) or null, and the updated repeat memory. `ended` is true when the
 *  audio element finished (the last ayah of the surah). */
export function loopStep(timings: Timing[], ms: number, cfg: LoopConfig, mem: LoopMemory, ended = false): { seek: number | null; mem: LoopMemory } {
  if (!timings.length) return { seek: null, mem };
  const lead = ended ? Infinity : LOOP_LEAD;
  const at = (k: string) => timings.find(t => t.key === k);
  const nearEnd = (t: Timing) => ended ? t === timings[timings.length - 1] : ms >= t.to - lead && ms < t.to + 400;

  if (cfg.verse) {
    const t = at(cfg.verse);
    if (t && (nearEnd(t) || (ended && t === timings[timings.length - 1]))) return { seek: t.from, mem };
    return { seek: null, mem };
  }

  // the ayah playing now (or, when the audio ended, the last one)
  const cur = ended ? timings[timings.length - 1]! : timings.find(t => ms >= t.from && ms < t.to) ?? null;
  let next: LoopMemory = mem;
  if (cur && cur.key !== mem.verse) next = { verse: cur.key, done: 0 };

  if (cur && cfg.ayahRepeat > 1 && nearEnd(cur)) {
    if (next.done + 1 < cfg.ayahRepeat) return { seek: cur.from, mem: { verse: cur.key, done: next.done + 1 } };
  }
  if (cfg.range && cur) {
    const a = at(cfg.range.from), b = at(cfg.range.to);
    if (a && b) {
      if (cur.key === b.key && nearEnd(cur)) return { seek: a.from, mem: { verse: null, done: 0 } };
      if (verseNo(cur.key) > verseNo(b.key) || verseNo(cur.key) < verseNo(a.key)) return { seek: a.from, mem: { verse: null, done: 0 } };
    }
  }
  return { seek: null, mem: next };
}

export const AYAH_REPEATS = [1, 3, 5, 7, 10] as const;
export const nextAyahRepeat = (n: number) => AYAH_REPEATS[(AYAH_REPEATS.indexOf(n as (typeof AYAH_REPEATS)[number]) + 1) % AYAH_REPEATS.length]!;
