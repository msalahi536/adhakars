import { queryOptions } from "@tanstack/react-query";
import { QURAN_API } from "@/lib/qf-base";
import { quranPlayer } from "@/lib/quran-player";
import { findReciter } from "@/lib/quran";
import type { HubJuz } from "./quran-hub-rules";
import { useSyncExternalStore } from "react";
import { createHubPlayback } from "./hub-playback";

const playback = createHubPlayback(quranPlayer);
export const stopHubPlayback = playback.stop;
export function useHubPlaybackPending() { return useSyncExternalStore(playback.subscribe,playback.getPending,()=>null); }

export const hubJuzOptions = queryOptions({
  queryKey: ["quran-hub-juzs"], staleTime: Infinity,
  queryFn: async (): Promise<HubJuz[]> => {
    const response = await fetch(`${QURAN_API}/juzs`);
    if (!response.ok) throw new Error("Juz details could not be loaded.");
    const data = await response.json() as { juzs: { juz_number: number; verse_mapping: Record<string, string> }[] };
    const result = new Map<number, HubJuz>();
    for (const juz of data.juzs) {
      const surahs = Object.keys(juz.verse_mapping).map(Number).sort((a,b) => a-b);
      const surah = surahs[0];
      if (!surah || result.has(juz.juz_number)) continue;
      const ayah = Number(juz.verse_mapping[String(surah)]?.split("-")[0]);
      if (!Number.isInteger(ayah) || ayah < 1) continue;
      result.set(juz.juz_number, { number: juz.juz_number, surah, ayah, surahs });
    }
    return [...result.values()].sort((a,b) => a.number-b.number);
  },
});
export function preferredHubReciter() {
  try {
    const prefs = JSON.parse(localStorage.getItem("adhkar:quran") ?? "{}");
    return findReciter(Number(prefs.reciter) || 7).id;
  } catch { return 7; }
}
export async function playHubSurah(surah: number, name: string, ayah?: number) {
  await playback.select(preferredHubReciter(),surah,name,ayah);
}
/** Listen opens where you left off: the last surah you listened to, with that reciter, at the saved spot,
 *  loaded but not playing, so Listen never starts audio on its own. */
export async function cueLastListen(fallbackSurah: number, nameOf: (s: number) => string) {
  let s = fallbackSurah, r = preferredHubReciter();
  try {
    const last = JSON.parse(localStorage.getItem("adhkar:quran:last") ?? "{}") as { s?: number; r?: number; mode?: string };
    if (Number.isInteger(last.s) && last.s! >= 1 && last.s! <= 114) s = last.s!;
    if (last.mode === "listen" && Number.isInteger(last.r)) r = findReciter(last.r!).id;
  } catch { /* reading history */ }
  await quranPlayer.select(r, s, nameOf(s), false);
}
