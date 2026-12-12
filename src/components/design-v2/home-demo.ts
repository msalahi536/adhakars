import type { AdhkarToday, HifzToday, ReadingSpot, TajweedSummary } from "@/lib/home/home-data";

export const HOME_DEMO_KEY = "home_demo";
export function saveDemoPreference(storage: Pick<Storage, "setItem">, enabled: boolean): boolean {
  try { storage.setItem(HOME_DEMO_KEY, enabled ? "1" : "0"); return true; } catch { return false; }
}
export function demoPreference(search: string): boolean | null {
  const value = new URLSearchParams(search).get("demo");
  return value === "1" ? true : value === "0" ? false : null;
}
// Display-only fixtures. Never pass these objects to progress/history writers.
export const DEMO_TAJWEED: TajweedSummary = { date: "", accuracy: 94, verses: 14, words: 0, rules: { madd: 92, ghunnah: 94, makhraj: 96, qalqalah: 95, waqf: 98 } };
export const DEMO_READING: ReadingSpot = { surah: 67, ayah: 12, page: 562, name: "Al-Mulk", versesCount: 30, percent: 40 };
export const DEMO_HIFZ: HifzToday = { duePages: 2, streak: 12, minutes: 0, lastDays: [2, 3, 4, 6, 4] };
export const DEMO_ADHKAR: AdhkarToday = { kind: "evening", title: "Evening Adhkar", done: 12, total: 25, hint: "Before Maghrib", route: "/app/evening" };
/** Demo card follows the real time of day like the live one: morning from Fajr to Asr, evening otherwise. */
export const DEMO_MORNING_ADHKAR: AdhkarToday = { kind: "morning", title: "Morning Adhkar", done: 9, total: 22, hint: "After Fajr", route: "/app" };
export function hifzCaption(streak: number): string {
  return streak > 0 ? `due today · ${streak}-day streak` : "due today";
}
export function historyBarHeight(value: number, max: number): number {
  return 14 + Math.max(0, value) / Math.max(1, max) * 46;
}

/** Shown on Home before the first recitation of the day, labelled "Sample score" so it is never mistaken for a real result. */
export const SAMPLE_TAJWEED: TajweedSummary = { date: "", accuracy: 99, verses: 0, words: 0, rules: { makhraj: 99, ghunnah: 99, qalqalah: 99, madd: 99, waqf: 99 } };
