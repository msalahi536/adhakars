import type { Chapter } from "@/lib/quran";

export type HubLocation = { s: number; v: number; page: number; name: string };
export type HubJuz = { number: number; surah: number; ayah: number; surahs: number[] };
export const HUB_TABS = ["Surah", "Juz", "Bookmarks", "Pages"] as const;
export function hubTab(value?: string) { return HUB_TABS.find(tab => tab.toLowerCase() === value?.toLowerCase()) ?? "Surah"; }
export function normalizedHubSearch(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0300-\u036f]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/(^|\s)al[\s-]*/g, "$1").replace(/[^\p{L}\p{N}]/gu, "");
}
export function queryJuz(query: string): number | null {
  const match = /^\s*(?:juz|جزء)\s*(\d+)\s*$/i.exec(query);
  const n = Number(match?.[1]);
  return n >= 1 && n <= 30 ? n : null;
}
export function hubMatches(chapter: Chapter, query: string, filter: string, juzs: HubJuz[]) {
  if (filter === "makki" && chapter.revelation_place !== "makkah") return false;
  if (filter === "madani" && chapter.revelation_place !== "madinah") return false;
  const juz = queryJuz(query);
  if (juz) return juzs.find(j => j.number === juz)?.surahs.includes(chapter.id) ?? false;
  const q = normalizedHubSearch(query);
  return !q || String(chapter.id) === q || [chapter.name_simple, chapter.name_arabic, chapter.translated_name.name].some(name => normalizedHubSearch(name).includes(q));
}
export function validHubLocations(value: unknown): HubLocation[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is HubLocation => !!item && typeof item === "object" && Number.isInteger(item.s) && item.s >= 1 && item.s <= 114 && Number.isInteger(item.v) && item.v >= 1 && Number.isInteger(item.page) && item.page >= 1 && item.page <= 604 && typeof item.name === "string");
}
export function versesLeft(total: number | null, ayah: number) { return total === null ? null : Math.max(0, total - ayah); }
export function playerProgress(cur: number, dur: number) { return Number.isFinite(cur) && Number.isFinite(dur) && dur > 0 ? Math.min(100, Math.max(0, cur / dur * 100)) : 0; }
export function dismissDown(dx: number, dy: number) { return dy > 48 && dy > Math.abs(dx); }