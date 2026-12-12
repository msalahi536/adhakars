/** Pure rules for the new-design Quran reader chrome (display only, never grading). */
export type DvMushafTheme = "paper" | "white" | "night";
export const DV_MUSHAF_THEMES: { id: DvMushafTheme; label: string }[] = [
  { id: "paper", label: "Paper" }, { id: "white", label: "White" }, { id: "night", label: "Night" },
];
export const DV_THEME_KEY = "design_v2:mushaf-theme";
/** The new design is dark, so a reader who never picked a theme gets Night; a saved Paper or White is kept. */
export function dvMushafTheme(raw: string | null | undefined): DvMushafTheme {
  return raw === "white" || raw === "paper" ? raw : "night";
}
/** Mushaf text style: "smooth" sets each line as one Uthmanic-script run, "printed" keeps the QPC page fonts. */
export type DvMushafStyle = "smooth" | "printed" | "indopak";
export const DV_MUSHAF_STYLES: { id: DvMushafStyle; label: string; hint: string }[] = [
  { id: "smooth", label: "Smooth", hint: "Uthmanic script" },
  { id: "printed", label: "Printed", hint: "Printed page fonts" },
  { id: "indopak", label: "IndoPak", hint: "Nastaleeq script" },
];
export const DV_STYLE_KEY = "design_v2:mushaf-style";
/** New users get Smooth; an explicit "printed" or "indopak" is kept. IndoPak sets the IndoPak Nastaleeq
 *  text (`text_indopak_nastaleeq`) on the same 604-page lines as Smooth, so page numbers, Hifz progress
 *  and mistakes stay the same in every style. */
export function dvMushafStyle(raw: string | null | undefined): DvMushafStyle {
  return raw === "printed" || raw === "indopak" ? raw : "smooth";
}
/** Ink for each theme in Smooth style. */
export const DV_SMOOTH_INK: Record<DvMushafTheme, string> = { paper: "#1F1A12", white: "#111827", night: "#E8EDF1" };
type Word = { key: string; status: string };
/** Session accuracy = correct / judged words; unsure, pending and in-progress words are ignored. */
export function sessionAccuracy(words: readonly Word[] | null | undefined, minJudged = 5): number | null {
  let correct = 0, judged = 0;
  for (const w of words ?? []) {
    if (w.status === "correct") { correct++; judged++; }
    else if (w.status === "wrong" || w.status === "skipped") judged++;
  }
  return judged >= minJudged ? Math.round((correct / judged) * 100) : null;
}
/** Judged ayat of a session in recitation order, e.g. first/last for "Al-Mulk 1–12". */
export function judgedAyat(words: readonly Word[] | null | undefined): { sura: number; aya: number }[] {
  const seen = new Set<string>(); const out: { sura: number; aya: number }[] = [];
  for (const w of words ?? []) {
    if (w.status !== "correct" && w.status !== "wrong" && w.status !== "skipped" && w.status !== "unsure") continue;
    const [s, a] = w.key.split(":").map(Number);
    const id = `${s}:${a}`; if (seen.has(id) || !s || !a) continue;
    seen.add(id); out.push({ sura: s, aya: a });
  }
  return out;
}
export function ayatRangeLabel(ayat: { aya: number }[]): string {
  if (!ayat.length) return "";
  const first = ayat[0]!.aya, last = ayat[ayat.length - 1]!.aya;
  return first === last ? `${first}` : `${first}–${last}`;
}
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Tajweed colours follow the checking level (on only for strict) until the reader flips the toggle themselves. */
export function withTajweedDefault<T extends { tajweed: boolean; tajweedChosen?: boolean; level?: string }>(prefs: T, patch: Partial<T> = {}): T {
  const next = { ...prefs, ...patch };
  if ("tajweed" in patch) return { ...next, tajweedChosen: true };
  return next.tajweedChosen ? next : { ...next, tajweed: next.level === "strict" };
}

/** "Not a mistake": the result as the reciter corrected it. A dismissed word counts as correct; a dismissed
 *  added-word row (id `<key>+`) drops that addition. Pure, so the summary, its score and its count agree. */
export function withoutDismissed<R extends { words: readonly Word[]; extras?: readonly { kind: string; atKey: string }[] }>(result: R, dismissed: ReadonlySet<string>): R {
  if (!dismissed.size) return result;
  return {
    ...result,
    words: result.words.map(w => dismissed.has(w.key) && (w.status === "wrong" || w.status === "skipped") ? { ...w, status: "correct" } : w),
    extras: result.extras?.filter(e => !(e.kind === "extra" && dismissed.has(`${e.atKey}+`))),
  } as R;
}

/** Choices for "Mark when I'm stuck" (seconds without moving on, mid-ayah). 0 = off. */
export const STUCK_CHOICES = [0, 3, 5, 8, 12] as const;
/** The word the reciter is stuck on: the first word not yet said, when it continues an ayah already begun
 *  (being quiet between ayat is never "stuck"). Null when nothing was said yet or the reading is at an ayah end. */
export function stuckCandidate(words: readonly Word[]): string | null {
  let last = -1;
  for (let i = 0; i < words.length; i++) if (words[i]!.status !== "pending") last = i;
  if (last < 0) return null;
  const current = words[last]!;
  if (current.status === "in_progress") return current.key;
  const next = words[last + 1];
  if (!next || next.status !== "pending") return null;
  const verse = (k: string) => k.split(":").slice(0, 2).join(":");
  return verse(next.key) === verse(current.key) ? next.key : null;
}
/** Words the reciter got stuck on count as mistakes (unless they were already marked). */
export function withStuck<R extends { words: readonly Word[] }>(result: R, stuck: ReadonlySet<string>, flag: "stuck" | "marked" = "stuck"): R {
  if (!stuck.size) return result;
  return { ...result, words: result.words.map(w => stuck.has(w.key) && w.status !== "wrong" && w.status !== "skipped" && w.status !== "pending" ? { ...w, status: "wrong", [flag]: true } : w) } as R;
}
