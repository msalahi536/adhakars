import type { CheckResult } from "@/lib/hifz-ai";
import type { Passage } from "@/components/recite/ai-performance";

export const TAJWEED_PROFILE_KEY = "tajweed_beta_profile";
export const TAJWEED_NOTES_SEEN_KEY = "tajweed_beta_notes_seen";

export type TajweedProfile = {
  id: string;
  credential: string;
  name: string;
  teacher: string | null;
  under18: boolean;
  consentedAt: string;
};

export type TajweedSessionStart = {
  sessionId: string;
  sittingId: string;
  startedAt: string;
  passages: Passage[];
};

export type TajweedTake = TajweedSessionStart & {
  recording: Blob;
  result: CheckResult;
  updates: { elapsed: number; result: CheckResult }[];
  duration: number;
};

export type TajweedDispute = {
  sessionId: string;
  wordKey: string;
  wordText: string;
  mark: "wrong" | "skipped" | "unsure" | "gold";
  issue: string | null;
};

export type TajweedSaveState = "idle" | "saving" | "saved" | "queued";

export type TajweedReaderBridge = {
  testerName: string;
  sittingId: string;
  hasNewNotes: boolean;
  saveState: TajweedSaveState;
  onEditProfile: () => void;
  onTakeStart: (take: TajweedSessionStart) => void;
  onTake: (take: TajweedTake) => void;
  onDispute: (dispute: TajweedDispute) => Promise<void>;
};

export type TeacherWordLabel = { word_key: string; word_text: string; label: string };
export type TajweedFeedbackSession = {
  id: string;
  sitting_id: string;
  created_at: string;
  reviewed_at: string | null;
  teacher_notes: string | null;
  teacher_labels: TeacherWordLabel[];
  surah: number | null;
  first_ayah: number | null;
  last_ayah: number | null;
};

export function readTajweedProfile(storage?: Pick<Storage, "getItem">): TajweedProfile | null {
  try {
    const value = JSON.parse((storage ?? window.localStorage).getItem(TAJWEED_PROFILE_KEY) ?? "null") as Partial<TajweedProfile> | null;
    if (!value || typeof value.id !== "string" || typeof value.credential !== "string" || typeof value.name !== "string" || !value.name.trim() || typeof value.consentedAt !== "string") return null;
    return {
      id: value.id,
      credential: value.credential,
      name: value.name,
      teacher: typeof value.teacher === "string" && value.teacher ? value.teacher : null,
      under18: value.under18 === true,
      consentedAt: value.consentedAt,
    };
  } catch {
    return null;
  }
}

export function writeTajweedProfile(profile: TajweedProfile) {
  window.localStorage.setItem(TAJWEED_PROFILE_KEY, JSON.stringify(profile));
}

export function passageRange(passages: Passage[]) {
  const first = passages[0];
  const last = passages[passages.length - 1];
  return { surah: first?.sura ?? null, first_ayah: first?.first ?? null, last_ayah: last?.last ?? null };
}

export function tajweedResultCounts(result: CheckResult) {
  const red = result.words.filter((word) => word.status === "wrong" || word.status === "skipped").length
    + (result.extras ?? []).filter((extra) => extra.kind === "extra").length;
  const grey = result.words.filter((word) => word.status === "unsure").length;
  const gold = new Set((result.polish ?? []).flatMap((tip) => tip.keys)).size;
  const words = result.words.filter((word) => word.status === "correct" || word.status === "wrong" || word.status === "unsure").length;
  return { red, grey, gold, words };
}

export function hasUnreadTeacherNotes(sessions: Pick<TajweedFeedbackSession, "reviewed_at">[], seen: string | null) {
  const latest = sessions.reduce((value, session) => session.reviewed_at && session.reviewed_at > value ? session.reviewed_at : value, "");
  return !!latest && latest !== seen;
}

export function groupTeacherNotes(sessions: TajweedFeedbackSession[]) {
  const groups = new Map<string, { sittingId: string; date: string; notes: string[]; labels: TeacherWordLabel[] }>();
  for (const session of sessions) {
    const group = groups.get(session.sitting_id) ?? { sittingId: session.sitting_id, date: session.created_at, notes: [], labels: [] };
    if (session.created_at < group.date) group.date = session.created_at;
    if (session.teacher_notes?.trim() && !group.notes.includes(session.teacher_notes)) group.notes.push(session.teacher_notes);
    group.labels.push(...session.teacher_labels);
    groups.set(session.sitting_id, group);
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date));
}
