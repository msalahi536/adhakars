/** Personal ayah highlights and notes (device only, included in the account backup). */
export const AYAH_MARK_COLORS = ["slate", "sky", "rose", "lilac"] as const;
export type AyahMarkColor = (typeof AYAH_MARK_COLORS)[number];
export type AyahMark = { color?: AyahMarkColor; note?: string; at: number };
export const AYAH_MARKS_KEY = "husn:ayah-marks:v1";
export const AYAH_MARKS_EVENT = "husn:ayah-marks";

export function readAyahMarks(): Record<string, AyahMark> {
  try { const v = JSON.parse(localStorage.getItem(AYAH_MARKS_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
/** Set (or clear, with nothing left) the mark of one ayah. */
export function setAyahMark(verse: string, patch: { color?: AyahMarkColor | null; note?: string | null }, now = Date.now()): Record<string, AyahMark> {
  const all = readAyahMarks();
  const old = all[verse] ?? { at: now };
  const next: AyahMark = { ...old, at: now };
  if (patch.color !== undefined) { if (patch.color) next.color = patch.color; else delete next.color; }
  if (patch.note !== undefined) { const n = patch.note?.trim(); if (n) next.note = n.slice(0, 2000); else delete next.note; }
  if (next.color || next.note) all[verse] = next; else delete all[verse];
  try { localStorage.setItem(AYAH_MARKS_KEY, JSON.stringify(all)); window.dispatchEvent(new Event(AYAH_MARKS_EVENT)); } catch { /* storage blocked */ }
  return all;
}
