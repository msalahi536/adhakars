/** Engine side of the long-press verse bar: hifz "mark for review", copy text, verse geometry. */
import { loadState, saveState, todayISO } from "@/lib/hifz";
import { rawPage } from "./offline";

/** "sura:aya:word" or "sura:aya" → "sura:aya" */
export const verseKeyOf = (key: string) => key.split(":").slice(0, 2).join(":");

/** Marks an ayah for hifz review: a weak spot on the way into it, so the hifz plan brings it back
 *  sooner (the engine clears it after it is recited cleanly twice more than it failed).
 *  Returns false when there is no hifz plan to add it to. */
export function markVerseForReview(verse: string, page: number): boolean {
  const s = loadState();
  if (!s) return false;
  const key = `t:${verse}`;
  const w = (s.weakSpots[key] ??= { key, kind: "transition", page, fails: 0, passes: 0, lastFailed: todayISO() });
  w.fails += 1; w.lastFailed = todayISO();
  saveState(s);
  return true;
}

export function isMarkedForReview(verse: string): boolean {
  return !!loadState()?.weakSpots[`t:${verse}`];
}

/** Plain text of an ayah for sharing: Arabic, its translation, and the reference. */
export async function verseShareText(verse: string, page: number, surahName: string, translation?: string): Promise<string> {
  const v = (await rawPage(page)).find(x => x.verse_key === verse);
  const arabic = v ? v.words.filter(w => w.char_type_name === "word").map(w => w.text_uthmani).join(" ") : "";
  const n = verse.split(":")[1];
  const plain = translation?.replace(/<sup[\s\S]*?<\/sup>/gi, "").replace(/<[^>]+>/g, "").trim();
  return [`${arabic} ﴿${n}﴾`, plain, `${surahName} ${verse}`].filter(Boolean).join("\n\n");
}

/** Union box of an ayah's words on screen (one page), for placing the bar above it. */
export function verseBox(root: ParentNode, verse: string, page?: number): { top: number; bottom: number; left: number; right: number } | null {
  const scope = page ? root.querySelector(`[data-q2-page="${page}"]`) ?? root : root;
  const els = [...scope.querySelectorAll<HTMLElement>(`[data-q2-word^="${verse}:"]`)];
  if (!els.length) return null;
  const r = els.map(e => e.getBoundingClientRect()).filter(b => b.width > 0);
  if (!r.length) return null;
  return { top: Math.min(...r.map(b => b.top)), bottom: Math.max(...r.map(b => b.bottom)), left: Math.min(...r.map(b => b.left)), right: Math.max(...r.map(b => b.right)) };
}
