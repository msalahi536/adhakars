/** Hadith linked to an ayah: sunnah.com collections served by Quran Foundation (cached at most a week, see recite/offline). */
import { QURAN_API } from "@/lib/qf-base";
import { cachedJson } from "@/lib/recite/offline";

export type AyahHadith = {
  urn: string; collection: string; name: string; number: string;
  english?: { body: string; chapter?: string; grades: string[] };
  arabic?: { body: string; grades: string[] };
};
export type AyahHadithPage = { items: AyahHadith[]; hasMore: boolean };

type RawText = { lang?: string; chapterTitle?: string; body?: string; grades?: { graded_by?: string | null; grade?: string | null }[] };
type Raw = { hadiths?: { urn?: string | number; collection?: string; name?: string; hadithNumber?: string | number; hadith?: RawText[] }[]; has_more?: boolean };

const grades = (t?: RawText) => (t?.grades ?? []).map((g) => [g.grade, g.graded_by].filter(Boolean).join(", ")).filter(Boolean);
/** Keeps only simple text formatting from the source HTML; everything else (attributes, links, scripts) is removed. */
export function cleanHadithHtml(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<(\/?)(p|br|b|i|em|strong)\b[^>]*>/gi, "<$1$2>")
    .replace(/<(?!\/?(p|br|b|i|em|strong)>)[^>]*>/gi, "")
    .trim();
}

export function mapAyahHadith(raw: Raw): AyahHadithPage {
  const items = (raw.hadiths ?? []).map((h) => {
    const en = h.hadith?.find((t) => t.lang === "en");
    const ar = h.hadith?.find((t) => t.lang === "ar");
    return {
      urn: String(h.urn ?? `${h.collection}:${h.hadithNumber}`), collection: h.collection ?? "", name: h.name ?? h.collection ?? "Hadith", number: String(h.hadithNumber ?? ""),
      english: en?.body ? { body: cleanHadithHtml(en.body), chapter: en.chapterTitle || undefined, grades: grades(en) } : undefined,
      arabic: ar?.body ? { body: cleanHadithHtml(ar.body), grades: grades(ar) } : undefined,
    };
  }).filter((h) => h.english || h.arabic);
  return { items, hasMore: !!raw.has_more };
}

export async function hadithForAyah(verse: string, page = 1): Promise<AyahHadithPage> {
  try {
    const raw = await cachedJson<Raw>(`${QURAN_API}/hadith_references/by_ayah/${verse}/hadiths?language=en&limit=5&page=${page}`);
    return mapAyahHadith(raw);
  } catch (e) {
    // an ayah with no linked hadith can come back as 404
    if (e instanceof Error && e.message === "HTTP 404") return { items: [], hasMore: false };
    throw e;
  }
}
export const sunnahLink = (h: AyahHadith) => h.collection && h.number ? `https://sunnah.com/${h.collection}:${h.number}` : null;
