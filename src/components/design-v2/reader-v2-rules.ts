/** Pure rules for the new-design Quran reader chrome (display only, never grading). */
export type DvMushafTheme = "paper" | "white" | "night";
export const DV_MUSHAF_THEMES: { id: DvMushafTheme; label: string }[] = [
  { id: "paper", label: "Paper" }, { id: "white", label: "White" }, { id: "night", label: "Night" },
];
export const DV_THEME_KEY = "design_v2:mushaf-theme";
export function dvMushafTheme(raw: string | null | undefined): DvMushafTheme {
  return raw === "white" || raw === "night" ? raw : "paper";
}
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
