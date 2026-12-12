/** Long-term consistency milestones: days of remembrance (any day with adhkar done, counted for life) and
 *  the current streak. Each is celebrated once per device; reaching several at once shows the biggest. */
export type DayMilestone = { kind: "days" | "streak"; value: number };
export const DAY_MARKS = [7, 30, 100, 200, 365, 500, 750, 1000] as const;
export const STREAK_MARKS = [7, 30, 100, 365] as const;
export const SEEN_KEY = "husn:milestones-seen:v1";

/** Every 1,000 days after 1,000 keeps going: 2,000, 3,000 … */
export function dayMarks(total: number): number[] {
  const marks: number[] = [...DAY_MARKS];
  for (let m = 2000; m <= total; m += 1000) marks.push(m);
  return marks;
}
export const milestoneId = (m: DayMilestone) => `${m.kind}:${m.value}`;

/** The biggest milestone reached and not yet celebrated. On a first run (nothing seen yet) older milestones
 *  are marked seen silently except the latest, so a long-time user isn't flooded. */
export function pendingMilestone(days: number, streak: number, seen: ReadonlySet<string>): DayMilestone | null {
  const reached: DayMilestone[] = [
    ...dayMarks(days).filter(v => v <= days).map(value => ({ kind: "days" as const, value })),
    ...STREAK_MARKS.filter(v => v <= streak).map(value => ({ kind: "streak" as const, value })),
  ];
  const fresh = reached.filter(m => !seen.has(milestoneId(m)));
  if (!fresh.length) return null;
  return fresh.sort((a, b) => b.value - a.value || (a.kind === "days" ? -1 : 1))[0]!;
}
/** All milestones up to now, to mark seen once the biggest one is shown. */
export function reachedIds(days: number, streak: number): string[] {
  return [...dayMarks(days).filter(v => v <= days).map(v => `days:${v}`), ...STREAK_MARKS.filter(v => v <= streak).map(v => `streak:${v}`)];
}
export function milestoneText(m: DayMilestone): { title: string; line: string } {
  const n = m.value.toLocaleString("en-US");
  return m.kind === "days"
    ? { title: `${n} days`, line: m.value >= 365 ? `${n} days of remembrance. May Allah accept every one of them.` : `${n} days of remembrance. Keep going, step by step.` }
    : { title: `${n}-day streak`, line: `${n} days in a row. The Prophet ﷺ said the deeds most beloved to Allah are the most consistent, even if small (al-Bukhari, Muslim).` };
}
