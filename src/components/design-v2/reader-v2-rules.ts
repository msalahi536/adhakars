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
export type DvMushafStyle = "smooth" | "printed";
export const DV_MUSHAF_STYLES: { id: DvMushafStyle; label: string; hint: string }[] = [
  { id: "smooth", label: "Smooth", hint: "Uthmanic script" },
  { id: "printed", label: "Printed", hint: "Printed page fonts" },
];
export const DV_STYLE_KEY = "design_v2:mushaf-style";
/** New users get Smooth; only an explicit "printed" keeps the page fonts. */
export function dvMushafStyle(raw: string | null | undefined): DvMushafStyle {
  return raw === "printed" ? "printed" : "smooth";
}
/** Ink for each theme in Smooth style. */
export const DV_SMOOTH_INK: Record<DvMushafTheme, string> = { paper: "#1F1A12", white: "#111827", night: "#E6E0D2" };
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
