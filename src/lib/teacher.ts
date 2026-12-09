import type { CheckResult, WordResult } from "@/lib/hifz-ai";

export const TEACHER_SESSION_KEY = "tajweed_teacher_session";
export const TEACHER_LABEL_TYPES = [
  ["correct", "Correct"],
  ["wrong-letter", "Wrong letter / makhraj"],
  ["harakah", "Harakah (vowel)"],
  ["madd", "Madd length"],
  ["ghunnah", "Ghunnah / nūn / mīm"],
  ["qalqalah", "Qalqalah"],
  ["tafkhim", "Heavy / light (tafkhīm)"],
  ["shaddah", "Shaddah"],
  ["stop-start", "Stop / start"],
  ["other", "Other"],
] as const;

export type TeacherLabelType = typeof TEACHER_LABEL_TYPES[number][0];
export type TeacherVerdict = "app_right" | "app_wrong" | "different" | "missed";
export type TeacherPassage = { sura: number; first: number; last: number };
export type TeacherSession = {
  id: string;
  sitting_id: string;
  tester_id: string;
  tester_name: string;
  under_18: boolean;
  created_at: string;
  surah: number | null;
  first_ayah: number | null;
  last_ayah: number | null;
  passages: TeacherPassage[];
  duration: number;
  red_count: number;
  grey_count: number;
  gold_count: number;
  reviewed: boolean;
  reviewed_at: string | null;
  teacher_notes: string | null;
  storage_path: string;
  uploaded_at: string;
};
export type TeacherLabel = {
  id: string;
  session_id: string;
  word_key: string;
  word_text: string;
  app_status: "correct" | "wrong" | "skipped" | "unsure" | "gold" | "extra";
  app_issue: string | null;
  teacher_verdict: TeacherVerdict;
  teacher_type: TeacherLabelType | null;
  note: string | null;
  created_at: string;
};
export type TeacherDispute = {
  id: string;
  session_id: string;
  tester_id: string;
  word_key: string;
  word_text: string;
  mark: "wrong" | "skipped" | "unsure" | "gold";
  issue: string | null;
  created_at: string;
};
export type TeacherStudent = { id: string; name: string; under18: boolean; unreviewed: number };
export type TeacherSitting = { id: string; testerId: string; sessions: TeacherSession[]; reviewed: boolean };
export type TeacherReviewTake = { sessionId: string; result: CheckResult; disputes: TeacherDispute[] };
export type ReviewCategory = "disputed" | "grey" | "red" | "gold";
export type ReviewItem = {
  id: string;
  sessionId: string;
  word: WordResult;
  category: ReviewCategory;
  appStatus: TeacherLabel["app_status"];
  appIssue: string | null;
  dispute?: TeacherDispute;
};
export type TeacherRange = { from: string; to: string };
export type Agreement = { right: number; wrong: number; percent: number | null };
export type TeacherStats = { reviewed: number; red: Agreement; grey: Agreement; gold: Agreement; missed: number };
export type TeacherExportSession = TeacherSession & { signedUrl: string };
export type TeacherExportData = { sessions: TeacherExportSession[]; labels: TeacherLabel[]; disputes: TeacherDispute[] };

export function groupTeacherStudents(sessions: TeacherSession[]): TeacherStudent[] {
  const students = new Map<string, { name: string; under18: boolean; sittings: Map<string, boolean> }>();
  for (const session of sessions) {
    const student = students.get(session.tester_id) ?? { name: session.tester_name, under18: session.under_18, sittings: new Map<string, boolean>() };
    student.name = session.tester_name;
    student.under18 = session.under_18;
    student.sittings.set(session.sitting_id, (student.sittings.get(session.sitting_id) ?? true) && session.reviewed);
    students.set(session.tester_id, student);
  }
  return [...students.entries()].map(([id, student]) => ({
    id,
    name: student.name,
    under18: student.under18,
    unreviewed: [...student.sittings.values()].filter((reviewed) => !reviewed).length,
  })).sort((a, b) => b.unreviewed - a.unreviewed || a.name.localeCompare(b.name));
}

export function groupTeacherSittings(sessions: TeacherSession[]): TeacherSitting[] {
  const groups = new Map<string, TeacherSession[]>();
  for (const session of sessions) groups.set(session.sitting_id, [...(groups.get(session.sitting_id) ?? []), session]);
  return [...groups.entries()].map(([id, takes]) => {
    const ordered = [...takes].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { id, testerId: ordered[0]?.tester_id ?? "", sessions: ordered, reviewed: ordered.every((take) => take.reviewed) };
  }).sort((a, b) => (b.sessions[0]?.created_at ?? "").localeCompare(a.sessions[0]?.created_at ?? ""));
}

export function teacherReviewQueue(takes: TeacherReviewTake[]): ReviewItem[] {
  const queues: Record<ReviewCategory, ReviewItem[]> = { disputed: [], grey: [], red: [], gold: [] };
  for (const take of takes) {
    const disputes = new Map(take.disputes.map((dispute) => [dispute.word_key, dispute]));
    const gold = new Set((take.result.polish ?? []).flatMap((tip) => tip.keys));
    for (const word of take.result.words) {
      const dispute = disputes.get(word.key);
      const isGold = gold.has(word.key);
      const category: ReviewCategory | null = dispute ? "disputed" : word.status === "unsure" ? "grey" : word.status === "wrong" || word.status === "skipped" ? "red" : isGold ? "gold" : null;
      if (!category) continue;
      const appStatus: TeacherLabel["app_status"] = isGold && word.status === "correct" ? "gold" : word.status === "pending" || word.status === "in_progress" ? "correct" : word.status;
      queues[category].push({
        id: `${take.sessionId}:${word.key}`,
        sessionId: take.sessionId,
        word,
        category,
        appStatus,
        appIssue: word.issue ?? dispute?.issue ?? null,
        ...(dispute ? { dispute } : {}),
      });
    }
  }
  return [...queues.disputed, ...queues.grey, ...queues.red, ...queues.gold];
}

export function teacherWordClip(result: CheckResult, word: WordResult) {
  if (word.at === undefined || word.end === undefined) return null;
  const start = result.times?.[word.at];
  const end = result.times?.[word.end];
  if (start === undefined || end === undefined || !Number.isFinite(start) || !Number.isFinite(end)) return null;
  return { from: Math.max(0, start - 0.25), to: Math.max(start + 0.05, end + 0.35) };
}

export function teacherAyahClip(result: CheckResult, ayah: string) {
  const words = result.words.filter((word) => word.key.split(":").slice(0, 2).join(":") === ayah);
  const clips = words.map((word) => teacherWordClip(result, word)).filter((clip) => clip !== null);
  if (!clips.length) return null;
  return { from: clips[0]!.from, to: Math.max(...clips.map((clip) => clip.to)) };
}

export function teacherPlayingWord(result: CheckResult, time: number) {
  for (const word of result.words) {
    const clip = teacherWordClip(result, word);
    if (clip && clip.from <= time && time <= clip.to) return word.key;
  }
  return null;
}

export function teacherLabelText(label: Pick<TeacherLabel, "teacher_verdict" | "teacher_type">) {
  if (label.teacher_verdict === "app_right") return "App confirmed";
  if (label.teacher_verdict === "app_wrong") return "Said correctly";
  return TEACHER_LABEL_TYPES.find(([value]) => value === label.teacher_type)?.[1] ?? "Teacher correction";
}

function emptyAgreement(): Agreement { return { right: 0, wrong: 0, percent: null }; }
export function teacherReviewStats(sessions: Pick<TeacherSession, "reviewed">[], labels: Pick<TeacherLabel, "app_status" | "teacher_verdict">[]): TeacherStats {
  const stats: TeacherStats = { reviewed: sessions.filter((session) => session.reviewed).length, red: emptyAgreement(), grey: emptyAgreement(), gold: emptyAgreement(), missed: 0 };
  for (const label of labels) {
    if (label.teacher_verdict === "missed") stats.missed += 1;
    const group = label.app_status === "unsure" ? stats.grey : label.app_status === "gold" ? stats.gold : label.app_status === "wrong" || label.app_status === "skipped" || label.app_status === "extra" ? stats.red : null;
    if (!group) continue;
    if (label.teacher_verdict === "app_right") group.right += 1;
    if (label.teacher_verdict === "app_wrong") group.wrong += 1;
  }
  for (const group of [stats.red, stats.grey, stats.gold]) {
    const total = group.right + group.wrong;
    group.percent = total ? Math.round(group.right / total * 100) : null;
  }
  return stats;
}

export function teacherRangeText(session: Pick<TeacherSession, "passages" | "surah" | "first_ayah" | "last_ayah">, names: Map<number, string>) {
  const passages = session.passages.length ? session.passages : session.surah && session.first_ayah && session.last_ayah ? [{ sura: session.surah, first: session.first_ayah, last: session.last_ayah }] : [];
  return passages.map((passage) => `${names.get(passage.sura) ?? `Surah ${passage.sura}`} ${passage.sura}:${passage.first}${passage.last === passage.first ? "" : `–${passage.last}`}`).join(" · ") || "Passage unavailable";
}

export function defaultTeacherRange(today = new Date()): TeacherRange {
  const to = today.toISOString().slice(0, 10);
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 6)).toISOString().slice(0, 10);
  return { from, to };
}
