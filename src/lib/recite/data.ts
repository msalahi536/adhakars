import { QURAN_API } from "@/lib/qf-base";
import { queryOptions } from "@tanstack/react-query";
import { getChapters, stripTags } from "@/lib/quran";
import type { RecitePage, ReciteVerse } from "./model";
import { cachedJson, destinationFromIndex, pageFontData, pageWordMeanings, rawPage, type WordMeanings } from "./offline";
const API = QURAN_API;
const wordAudio = (path?: string) => (path ? `https://audio.qurancdn.com/${path}` : null);
export async function fetchRecitePage(page: number): Promise<RecitePage> {
  const verses: ReciteVerse[] = [];
  const seen = new Set<string>();
  // Word meanings are not part of Content Sync: fetched per page (kept a week); without them the page still opens.
  const meanings: WordMeanings = await settleWithin(pageWordMeanings(page).catch((): WordMeanings => ({})), 4000, {} as WordMeanings);
  // Verse membership follows its first word; an ending can belong to the next page.
  for (const membership of page > 1 ? [page-1,page] : [page]) {
    // Saved on the device after the first visit (see ./offline), so this works without internet.
    const raw = await rawPage(membership).catch(() => { throw new Error("This page could not be loaded. Please check your connection."); });
    for (const v of raw) {
      if (seen.has(v.verse_key) || !v.words.some(w=>w.page_number===page)) continue;
      seen.add(v.verse_key);
      verses.push({
      key: v.verse_key, number: v.verse_number, chapter: Number(v.verse_key.split(":")[0]), juz: v.juz_number,
      translation: stripTags(v.translations?.[0]?.text ?? ""),
      words: v.words.filter((w) => w.page_number === page).map((w) => ({
        key: `${v.verse_key}:${w.position}`, verse: v.verse_key, position: w.position, page: w.page_number, line: w.line_number,
        text: w.text_uthmani, qpc: w.text_qpc_hafs, indopak: meanings[`${v.verse_key}:${w.position}`]?.ip, glyph: w.code_v2, tajweed: w.text_uthmani_tajweed, end: w.char_type_name === "end",
        audio: wordAudio(w.audio_url ?? meanings[`${v.verse_key}:${w.position}`]?.a),
        translation: stripTags(w.translation?.text ?? meanings[`${v.verse_key}:${w.position}`]?.t ?? ""),
        transliteration: w.transliteration?.text ?? meanings[`${v.verse_key}:${w.position}`]?.tr ?? "",
      })),
    });
    }
  }
  verses.sort((a,b)=>a.chapter-b.chapter||a.number-b.number);
  return { page, verses };
}
export const recitePageOptions = (page: number) => queryOptions({ queryKey: ["fresh-recitation-page", page], queryFn: () => fetchRecitePage(page), staleTime: Infinity });
export const reciteChaptersOptions = queryOptions({ queryKey: ["fresh-recitation-chapters"], queryFn: getChapters, staleTime: Infinity });
const pageFonts = new Map<number, Promise<string | null>>();
export const PAGE_FONT_TIMEOUT_MS = 8000;
/** A suspended browser can leave FontFace.load() pending forever after tab/app switches. */
export async function settleWithin<T>(pending: Promise<T>, milliseconds: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), milliseconds); });
  try { return await Promise.race([pending, timeout]); }
  finally { if (timer) clearTimeout(timer); }
}
export function loadPageFont(page: number): Promise<string | null> {
  const cached = pageFonts.get(page);
  if (cached) return cached;
  const pending = fetchPageFont(page);
  pageFonts.set(page, pending);
  void pending.then((name) => { if (!name) pageFonts.delete(page); });
  return pending;
}
async function fetchPageFont(page: number): Promise<string | null> {
  try {
    const name = `RecitePage${page}`;
    // The font file comes from the device when saved; the FontFace is built from bytes, so it can't hang on a URL.
    const data = await settleWithin(pageFontData(page).catch(() => null), PAGE_FONT_TIMEOUT_MS * 2, null);
    if (!data) return null;
    const loaded = await settleWithin(new FontFace(name, data).load(), PAGE_FONT_TIMEOUT_MS, null);
    if (!loaded) return null;
    document.fonts.add(loaded);
    return name;
  } catch { return null; }
}

export async function reciteDestinationPage(kind: "surah" | "juz", id: number): Promise<number> {
  const saved = await destinationFromIndex(kind, id);
  if (saved) return saved;
  const path = kind === "surah" ? `by_chapter/${id}` : `by_juz/${id}`;
  const data = await cachedJson<{ verses: { page_number: number }[] }>(`${API}/verses/${path}?fields=page_number&per_page=1&page=1`).catch(() => { throw new Error("This destination could not be loaded. Please try again."); });
  const page = data.verses[0]?.page_number;
  if (!page || page < 1 || page > 604) throw new Error("This destination is unavailable.");
  return page;
}
