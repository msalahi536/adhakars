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
export type TeacherMarkColour = "red" | "blue" | "gold";
export type TeacherMarkedWord = {
  key: string;
  text: string;
  ayah: string;
  colour: TeacherMarkColour;
  why: string;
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

/** "9 Dec · 14:05" — date parts plus a manual clock, because `timeStyle` is unsupported in some browsers. */
export function teacherTimeText(value: string) {
  const date = new Date(value);
  const day = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  const hour = date.getHours().toString().padStart(2, "0");
  const minute = date.getMinutes().toString().padStart(2, "0");
  return `${day} · ${hour}:${minute}`;
}

export function groupTeacherSittings(sessions: TeacherSession[]): TeacherSitting[] {
  const groups = new Map<string, TeacherSession[]>();
  for (const session of sessions) groups.set(session.sitting_id, [...(groups.get(session.sitting_id) ?? []), session]);
  return [...groups.entries()].map(([id, takes]) => {
    const ordered = [...takes].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { id, testerId: ordered[0]?.tester_id ?? "", sessions: ordered, reviewed: ordered.every((take) => take.reviewed) };
  }).sort((a, b) => (b.sessions[0]?.created_at ?? "").localeCompare(a.sessions[0]?.created_at ?? ""));
}

/** One plain line saying why the app marked this word, matching the reader's Mistakes sheet. */
export function teacherIssueText(word: WordResult): string {
  switch (word.issue) {
    case "qalqalah": return "Qalqalah missing: bounce a sākin ق ط ب ج د (and when stopping on one)";
    case "madd": return "Madd too short";
    case "ghunnah": return "Ghunnah too short (hold the doubled ن / م for 2 counts)";
    case "arid": return "Ayah-end madd (the last ā / ī / ū you stop on): use the same length at every ayah end — 2, 4 or 6. (Not a madd before a shaddah like the ḍāā in ٱلضَّآلِّينَ: that one is always 6.)";
    case "nostop": return "Don't stop before this word (ۙ): go back and join it";
    case "muststop": return "Stop before this word (ۘ): joining changes the meaning";
    case "idgham": return "Merge the nūn into the ل / ر (no clear n)";
    case "wasl": return "Starting on ٱ: al- is 'a', else 'i' ('u' when the 3rd letter has a ḍamma)";
    case "ikhfa": return "Hidden nūn: hold its nasal sound (2 counts)";
    case "stop": return "Stopped on a vowel (stop with a sukoon)";
    case "lam": return "Lām of Allāh: heavy after a / u, light after i";
    case "makhraj": return `Makhraj: ${word.makhraj?.letter ?? "a letter"} sounded like ${word.makhraj?.like ?? "a similar letter"}`;
    case "shaddah": return "Shaddah not held: press on the doubled letter";
    case "ra": return "Rā heavy / light: heavy with a / u (or after them), light with i (or after it)";
    case "harakah": return "Harakah wrong";
    case "length": return "Vowel length wrong";
    case "letter": return "Letter made heavy/light (not Hafs)";
    case "imalah": return "Imalah (not in Hafs)";
    case "tashil": return "Tas-hil (not in Hafs)";
    default: return word.status === "skipped" ? "The app didn't hear this word" : "The app heard a different word";
  }
}

/** One plain line for a gold polish tip; never leaves a dangling "leaned toward ·". */
export function teacherPolishText(tip: { letter: string; like: string }): string {
  if (tip.letter === "ِ") return "Kasra not fully clear";
  if (tip.letter === "ُ") return "Lips not fully rounded on the ḍamma";
  return `${tip.letter} leaned slightly toward ${tip.like.trim() || "a similar letter"}`;
}

/** Every red, blue and gold word of one take, in reading order. */
export function teacherMarkedWords(result: CheckResult, disputes: TeacherDispute[]): TeacherMarkedWord[] {
  const disputed = new Map(disputes.map((dispute) => [dispute.word_key, dispute]));
  const tips = new Map<string, { letter: string; like: string }>();
  for (const tip of result.polish ?? []) for (const key of tip.keys) tips.set(key, { letter: tip.letter, like: tip.like });
  const rows: TeacherMarkedWord[] = [];
  for (const word of result.words) {
    if (word.status === "pending" || word.status === "in_progress") continue;
    const dispute = disputed.get(word.key);
    const tip = tips.get(word.key);
    const colour: TeacherMarkColour | null = word.status === "unsure" ? "blue"
      : word.status === "wrong" || word.status === "skipped" ? "red"
        : tip ? "gold"
          : dispute ? (dispute.mark === "unsure" ? "blue" : dispute.mark === "gold" ? "gold" : "red") : null;
    if (!colour) continue;
    const appStatus: TeacherLabel["app_status"] = tip && word.status === "correct" ? "gold" : word.status;
    rows.push({
      key: word.key,
      text: word.text,
      ayah: word.key.split(":").slice(0, 2).join(":"),
      colour,
      why: colour === "blue" ? "The app wasn't sure what was said here." : colour === "gold" ? teacherPolishText(tip ?? { letter: "", like: "" }) : teacherIssueText(word),
      appStatus,
      appIssue: word.issue ?? dispute?.issue ?? null,
      ...(dispute ? { dispute } : {}),
    });
  }
  return rows;
}

/** "Al-Fātiḥah 1–7" for one take's picker row. */
export function teacherTakeRange(session: Pick<TeacherSession, "passages" | "surah" | "first_ayah" | "last_ayah">, names: Map<number, string>) {
  const passages = session.passages.length ? session.passages : session.surah && session.first_ayah && session.last_ayah ? [{ sura: session.surah, first: session.first_ayah, last: session.last_ayah }] : [];
  return passages.map((passage) => `${names.get(passage.sura) ?? `Surah ${passage.sura}`} ${passage.first}${passage.last === passage.first ? "" : `–${passage.last}`}`).join(" · ") || "Passage unavailable";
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
