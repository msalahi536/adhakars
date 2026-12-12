/** The memory strip under each surah in the Quran list: one segment per ayah, colored by how well the page it
 *  sits on is held (Hifz memory) and marked weak where the reciter has a saved mistake. Runs of the same color
 *  are merged so a 286-ayah surah is a handful of segments. */
import type { QuranIndex } from "./types";
import type { MemoryLevel } from "./insights";

export type StripLevel = MemoryLevel | "mistake";
export type StripRun = { level: StripLevel; count: number };

/** First page each ayah of a surah appears on, from the mushaf index. */
export function surahVersePages(q: QuranIndex, surah: number): { key: string; page: number }[] {
  const range = q.surahPages[surah];
  if (!range) return [];
  const seen = new Set<string>(), out: { key: string; page: number }[] = [];
  for (let p = range[0]; p <= range[1]; p++) for (const key of q.pages[p - 1]?.verseKeys ?? []) {
    if (!key.startsWith(`${surah}:`) || seen.has(key)) continue;
    seen.add(key); out.push({ key, page: p });
  }
  return out;
}

/** Null when nothing in the surah is memorized or marked: no strip is shown. */
export function memoryStrip(q: QuranIndex, surah: number, levelOf: (page: number) => MemoryLevel, mistakeVerses: ReadonlySet<string>): StripRun[] | null {
  const verses = surahVersePages(q, surah);
  const levels: StripLevel[] = verses.map(v => mistakeVerses.has(v.key) ? "mistake" : levelOf(v.page));
  if (!levels.some(l => l !== "new")) return null;
  const runs: StripRun[] = [];
  for (const level of levels) {
    const last = runs[runs.length - 1];
    if (last && last.level === level) last.count++; else runs.push({ level, count: 1 });
  }
  return runs;
}
