// Data for the home screen cards. Pure where possible; everything reads device-only storage
// that the rest of the app already writes (no new network calls except cached prayer times).
import { useEffect, useState } from "react";
import { morningAdhkar, eveningAdhkar } from "@/data/adhkar";
import { getCounts } from "@/lib/storage";
import type { Chapter } from "@/lib/quran";
import { buildSession, stats, todayISO, addDays, type QuranIndex, type HifzState } from "@/lib/hifz";
import { fetchDay, getPrayerSettings, PRAYER_LABELS, SALAH_IDS, addDays as addCalendarDays, type PrayerId } from "@/lib/prayer-times";
import { onTajweedChange, tajweedToday, type TajweedSummary } from "./tajweed-day";

export { tajweedToday, RULE_FAMILIES, RULE_LABELS, type TajweedSummary, type RuleFamily } from "./tajweed-day";

/** Live today's tajweed score: re-renders whenever a recitation adds words. */
export function useTajweedToday(): TajweedSummary {
  const [value, setValue] = useState(() => tajweedToday());
  useEffect(() => {
    const refresh = () => setValue(tajweedToday());
    refresh();
    const off = onTajweedChange(refresh);
    const timer = setInterval(refresh, 60_000); // the day can change while the app is open
    return () => { off(); clearInterval(timer); };
  }, []);
  return value;
}

// ---- Continue ----
export type ReadingSpot = { surah: number; ayah: number; page: number; name: string; versesCount: number | null; percent: number | null };
/** The last place read in the Quran reader (the reader saves it as "quran-v2:recent"). */
export function continueReading(chapters?: Pick<Chapter, "id" | "verses_count" | "name_simple">[]): ReadingSpot | null {
  try {
    const recent = JSON.parse(localStorage.getItem("quran-v2:recent") ?? "[]") as { s: number; v: number; page: number; name: string }[];
    const last = recent[0];
    if (!last) return null;
    const chapter = chapters?.find((c) => c.id === last.s);
    const versesCount = chapter?.verses_count ?? null;
    return {
      surah: last.s, ayah: last.v, page: last.page, name: chapter?.name_simple ?? last.name,
      versesCount, percent: versesCount ? Math.min(100, Math.round((last.v / versesCount) * 100)) : null,
    };
  } catch { return null; }
}

// ---- Hifz ----
export type HifzToday = { duePages: number; streak: number; minutes: number; lastDays: number[] };
/** Pages due today, streak, and the last 5 days of work (for the 5 bars; today last). */
export function hifzToday(state: HifzState | null, quran: QuranIndex | undefined, today = todayISO()): HifzToday | null {
  if (!state || !quran) return null;
  const session = buildSession(state, quran, today);
  const pages = new Set<number>();
  for (const step of session.steps) {
    if (step.type === "sabaq") pages.add(step.page);
    else if (step.type === "weakSpots") continue;
    else step.pages.forEach((p) => pages.add(p));
  }
  const lastDays = [4, 3, 2, 1, 0].map((n) => {
    const day = state.dayLog[addDays(today, -n)];
    return day ? day.newLines + day.reviews : 0;
  });
  return { duePages: pages.size, streak: stats(state, quran, today).streak, minutes: Math.round(session.totalMinutes), lastDays };
}

// ---- Adhkar ----
export type AdhkarToday = { kind: "morning" | "evening"; title: string; done: number; total: number; hint: string; route: "/app" | "/app/evening" };
/** Morning adhkar until Asr, evening adhkar after (Asr from today's prayer times, 3 pm if unknown). */
/** Morning adhkar from Fajr until Asr; evening adhkar from Asr until the next Fajr (so after midnight too). */
export function isEveningAdhkarTime(now = new Date(), asrMinutes?: number | null, fajrMinutes?: number | null): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes >= (asrMinutes ?? 15 * 60) || minutes < (fajrMinutes ?? 5 * 60);
}

export function adhkarToday(now = new Date(), asrMinutes?: number | null, fajrMinutes?: number | null): AdhkarToday {
  const evening = isEveningAdhkarTime(now, asrMinutes, fajrMinutes);
  const list = evening ? eveningAdhkar : morningAdhkar;
  const counts = getCounts(evening ? "evening" : "morning");
  const done = list.filter((d) => (counts[d.id] ?? 0) >= d.target).length;
  return evening
    ? { kind: "evening", title: "Evening Adhkar", done, total: list.length, hint: "Before Maghrib", route: "/app/evening" }
    : { kind: "morning", title: "Morning Adhkar", done, total: list.length, hint: "After Fajr", route: "/app" };
}

// ---- Salah ----
export type NextSalah = { id: PrayerId; name: string; at: Date; inMinutes: number; passedToday: number; asrMinutes: number; fajrMinutes: number };
/** Next prayer from the user's saved prayer settings (cached day times). Null without a location. */
export async function nextSalah(now = new Date()): Promise<NextSalah | null> {
  const settings = getPrayerSettings();
  const day = await fetchDay(now, settings).catch(() => null);
  if (!day) return null;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const prayers = SALAH_IDS.map((id) => ({ id, m: day.times[id] }));
  const passedToday = prayers.filter((p) => p.m <= minutes).length;
  let next = prayers.find((p) => p.m > minutes);
  let date = new Date(now);
  if (!next) {
    const tomorrow = await fetchDay(addCalendarDays(now, 1), settings).catch(() => null);
    if (!tomorrow) return null;
    next = { id: "fajr", m: tomorrow.times.fajr };
    date = addCalendarDays(now, 1);
  }
  const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(next.m / 60), next.m % 60);
  return { id: next.id, name: PRAYER_LABELS[next.id], at, inMinutes: Math.max(0, Math.round((at.getTime() - now.getTime()) / 60000)), passedToday, asrMinutes: day.times.asr, fajrMinutes: day.times.fajr };
}
/** "1h 12m", "45m" */
export const countdown = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`);
