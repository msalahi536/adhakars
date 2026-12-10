/** "Counts toward your hifz review": a reader recitation reviews a memorized hifz page when it was
 *  recited from memory (words hidden) and covered at least COVERAGE of that page's words. Reading
 *  with the words showing never counts, because hifz grades recall, not reading. */
import type { CheckResult } from "@/lib/hifz-ai";
import { loadState, performanceFromAI, recordReview, saveState, todayISO, type HifzState } from "@/lib/hifz";
import { rawPage, verseLocation } from "./offline";

export const COVERAGE = 0.9;
const judged = (s: string) => s === "correct" || s === "wrong" || s === "skipped";

/** Pages (from `pageWords`, page → its word keys) that this recitation covered well enough. */
export function coveredPages(result: Pick<CheckResult, "words">, pageWords: Record<number, string[]>): number[] {
  const done = new Set(result.words.filter(w => judged(w.status)).map(w => w.key));
  return Object.entries(pageWords)
    .filter(([, keys]) => keys.length > 0 && keys.filter(k => done.has(k)).length / keys.length >= COVERAGE)
    .map(([p]) => Number(p)).sort((a, b) => a - b);
}

/** Memorized pages (past learning) among `pages`; only these can take a review. */
export function reviewablePages(state: HifzState | null, pages: number[]): number[] {
  if (!state) return [];
  return pages.filter(p => { const r = state.pages[p]; return !!r && r.stage !== "learning" && r.stage !== "new"; });
}

/** Applies the credit and saves; returns the pages credited (empty when nothing counted). */
export async function creditHifzReview(result: CheckResult, hidden: boolean): Promise<number[]> {
  if (!hidden) return [];
  const state = loadState();
  if (!state) return [];
  const verses = [...new Set(result.words.filter(w => judged(w.status)).map(w => w.key.split(":").slice(0, 2).join(":")))];
  if (!verses.length) return [];
  const pages = new Set<number>();
  for (const v of [verses[0]!, verses[verses.length - 1]!]) pages.add((await verseLocation(v)).page);
  const [lo, hi] = [Math.min(...pages), Math.max(...pages)];
  const candidates = reviewablePages(state, Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
  if (!candidates.length) return [];
  const pageWords: Record<number, string[]> = {};
  for (const p of candidates) {
    pageWords[p] = (await rawPage(p)).flatMap(v => v.words.filter(w => w.char_type_name === "word").map(w => `${v.verse_key}:${w.position}`));
  }
  const credited = coveredPages(result, pageWords);
  if (!credited.length) return [];
  const today = todayISO();
  for (const p of credited) {
    const keys = new Set(pageWords[p]);
    recordReview(state, p, performanceFromAI({ ...result, words: result.words.filter(w => keys.has(w.key)) }, []), today);
  }
  saveState(state);
  return credited;
}
