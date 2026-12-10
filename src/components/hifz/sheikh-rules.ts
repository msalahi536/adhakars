// Recite with a Sheikh: who recites which ayah, and when the student's turn is over.
// Pure (no audio / mic) so it can be tested.
import type { CheckResult } from "@/lib/hifz-ai";

export type SheikhMode = "turns" | "repeat";
export type Turn = { who: "sheikh" | "you"; key: string };
export const SHEIKH_DEFAULTS = { mode: "turns" as SheikhMode, correct: true, hide: false, speed: 1, tries: 2 };

/**
 * turns:  sheikh 1, you 2, sheikh 3, you 4 … (`youStart` swaps who takes the odd ayat)
 * repeat: sheikh 1, you 1, sheikh 2, you 2 …
 */
export function sheikhPlan(keys: string[], mode: SheikhMode, youStart = false): Turn[] {
  if (mode === "repeat") return keys.flatMap((key) => [{ who: "sheikh" as const, key }, { who: "you" as const, key }]);
  return keys.map((key, i) => ({ who: (i % 2 === 0) !== youStart ? "sheikh" as const : "you" as const, key }));
}

/** How long the student may take: generous, from the qari's own length for that ayah. */
export function turnLimits(ayahMs: number) {
  const base = Math.max(1500, ayahMs || 6000);
  return { silentMs: Math.max(12000, base * 3), maxMs: Math.max(20000, base * 4) };
}

export type TurnState = "waiting" | "reciting" | "done" | "silent";
/**
 * done:   the last word of the ayah has been reached and the student has been quiet for 1.2 s,
 *         or they stopped partway and stayed quiet for 4 s, or the hard time cap passed.
 * silent: nothing at all was said for a long time (paused: the student may have stepped away).
 */
export function turnState(result: CheckResult | null, heardChars: number, quietMs: number, elapsedMs: number, ayahMs: number): TurnState {
  const { silentMs, maxMs } = turnLimits(ayahMs);
  if (!heardChars) return elapsedMs >= silentMs ? "silent" : "waiting";
  if (elapsedMs >= maxMs) return "done";
  const words = result?.words ?? [];
  const last = words.length - 1;
  const reached = last >= 0 && (result!.reachedIndex >= last || !["pending"].includes(words[last].status));
  if (reached && quietMs >= 1200) return "done";
  if (quietMs >= 4000) return "done";
  return "reciting";
}

/** Words the student got wrong or left out in their turn (unsure words never count against them). */
export function turnMistakes(result: CheckResult | null): string[] {
  return (result?.words ?? []).filter((w) => w.status === "wrong" || w.status === "skipped" || w.status === "pending").map((w) => w.key);
}
