/** Classes: a teacher (or parent) makes a class with a code; students join it. Membership lives in each
 *  person's own progress backup (no separate tables): the teacher sees a progress summary of signed-in students
 *  who joined with the code. Raw recordings, notes and period data are never shared. */
export type JoinedClass = { code: string; name: string; studentName: string; joinedAt: number };
export type TaughtClass = { code: string; name: string; createdAt: number };
export const JOINED_KEY = "husn:class:v1";
export const TEACHING_KEY = "husn:teaching:v1";
export const CLASSES_EVENT = "husn:classes";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I
export function newClassCode(rand: () => number = Math.random): string {
  return Array.from({ length: 6 }, () => ALPHABET[Math.floor(rand() * ALPHABET.length)]).join("");
}
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
export const validCode = (s: string) => /^[A-HJ-NP-Z2-9]{6}$/.test(s);

const read = <T,>(key: string): T[] => { try { const v = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (key: string, v: unknown[]) => { localStorage.setItem(key, JSON.stringify(v)); window.dispatchEvent(new Event(CLASSES_EVENT)); };
export const joinedClasses = () => read<JoinedClass>(JOINED_KEY);
export const taughtClasses = () => read<TaughtClass>(TEACHING_KEY);
export function joinClass(c: JoinedClass) { write(JOINED_KEY, [c, ...joinedClasses().filter(x => x.code !== c.code)].slice(0, 10)); }
export function leaveClass(code: string) { write(JOINED_KEY, joinedClasses().filter(x => x.code !== code)); }
export function createClass(name: string, now = Date.now()): TaughtClass {
  const c = { code: newClassCode(), name: name.trim().slice(0, 60) || "My class", createdAt: now };
  write(TEACHING_KEY, [c, ...taughtClasses()].slice(0, 20));
  return c;
}
export function deleteClass(code: string) { write(TEACHING_KEY, taughtClasses().filter(x => x.code !== code)); }

/** The class codes a backup snapshot belongs to (sent with the backup so a teacher's roster can find it). */
export function classCodesOf(data: Record<string, string>): string[] {
  try { const v = JSON.parse(data[JOINED_KEY] || "[]"); return Array.isArray(v) ? v.map((c: JoinedClass) => c.code).filter(validCode).slice(0, 10) : []; } catch { return []; }
}

export type StudentSummary = {
  name: string; joinedAt: number; lastBackup: number;
  pagesMemorized: number; pagesLearning: number; mistakes: number; topMistakes: string[]; lifetimeDhikr: number; /** Arabic reading lessons passed */ arabicLesson: number | null;
};
const parse = <T,>(raw?: string): T | null => { try { return raw ? JSON.parse(raw) as T : null; } catch { return null; } };
/** What a teacher sees for one student, computed from that student's backup. */
export function studentSummary(data: Record<string, string>, code: string, at: number): StudentSummary {
  const cls = (parse<JoinedClass[]>(data[JOINED_KEY]) ?? []).find(c => c.code === code);
  const hifz = parse<{ pages?: Record<string, { stage?: string; memory?: unknown }> }>(data["hifz_state_v1"]);
  const pages = Object.values(hifz?.pages ?? {});
  const mistakes = parse<{ words?: Record<string, { count?: number }> }>(data["husn:mistakes:v1"])?.words ?? {};
  const byVerse = new Map<string, number>();
  for (const [key, e] of Object.entries(mistakes)) { const v = key.split(":").slice(0, 2).join(":"); byVerse.set(v, (byVerse.get(v) ?? 0) + (e?.count ?? 1)); }
  const arabic = parse<{ passed?: Record<string, string> }>(data["arabic_state_v2"]);
  const lessonsPassed = arabic?.passed ? Object.keys(arabic.passed).filter(k => /^r\d+$/.test(k)).length : null;
  return {
    name: cls?.studentName || "Student", joinedAt: cls?.joinedAt ?? 0, lastBackup: at,
    pagesMemorized: pages.filter(p => p.memory).length, pagesLearning: pages.filter(p => !p.memory && p.stage === "learning").length,
    mistakes: Object.keys(mistakes).length, topMistakes: [...byVerse].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([v]) => v),
    lifetimeDhikr: Number(parse<{ total?: number }>(data["lifetimeDhikr"])?.total ?? 0) || 0,
    arabicLesson: lessonsPassed,
  };
}
