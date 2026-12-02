export type PersonalGoals = { quran: boolean; prayer: boolean };
export const EMPTY_GOALS: PersonalGoals = { quran: false, prayer: false };
export function readPersonalGoals(raw: string | null, day: string): PersonalGoals {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object" || !("day" in value) || value.day !== day) return { ...EMPTY_GOALS };
    return {
      quran: "quran" in value && value.quran === true,
      prayer: "prayer" in value && value.prayer === true,
    };
  } catch { return { ...EMPTY_GOALS }; }
}