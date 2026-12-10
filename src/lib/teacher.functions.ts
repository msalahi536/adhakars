import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  groupTeacherStudents,
  teacherLabelText,
  teacherReviewStats,
  type TeacherDispute,
  type TeacherLabel,
  type TeacherSession,
} from "./teacher";

type SessionRow = Database["public"]["Tables"]["beta_sessions"]["Row"];
type TesterRow = Pick<Database["public"]["Tables"]["beta_testers"]["Row"], "id" | "name" | "under_18">;

const token = z.string().min(20).max(500);
const rangeSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
const labelSchema = z.object({
  sessionId: z.string().uuid(),
  wordKey: z.string().regex(/^\d{1,3}:\d{1,3}:\d{1,4}$/),
  wordText: z.string().trim().min(1).max(300),
  appStatus: z.enum(["correct", "wrong", "skipped", "unsure", "gold", "extra"]),
  appIssue: z.string().max(200).nullable(),
  verdict: z.enum(["app_right", "app_wrong", "different", "missed"]),
  type: z.enum(["correct", "wrong-letter", "harakah", "madd", "ghunnah", "qalqalah", "tafkhim", "shaddah", "stop-start", "other"]).nullable(),
  note: z.string().trim().max(2000).optional(),
}).refine((label) => label.verdict === "app_right" || label.verdict === "app_wrong" || label.type !== null, "Choose a correction type");

function rangeBounds(range: z.infer<typeof rangeSchema>) {
  const start = new Date(`${range.from}T00:00:00.000Z`);
  const end = new Date(`${range.to}T00:00:00.000Z`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end || end.getTime() - start.getTime() > 366 * 86400000) throw new Error("Choose a valid date range");
  end.setUTCDate(end.getUTCDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

function passages(value: Json) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const passage = item as Record<string, Json>;
    return typeof passage.sura === "number" && typeof passage.first === "number" && typeof passage.last === "number"
      ? [{ sura: passage.sura, first: passage.first, last: passage.last }]
      : [];
  });
}

function sessionDto(row: SessionRow, testers: Map<string, TesterRow>): TeacherSession {
  const tester = testers.get(row.tester_id);
  return {
    id: row.id,
    sitting_id: row.sitting_id,
    tester_id: row.tester_id,
    tester_name: tester?.name ?? row.tester_name,
    under_18: tester?.under_18 ?? false,
    created_at: row.created_at,
    surah: row.surah,
    first_ayah: row.first_ayah,
    last_ayah: row.last_ayah,
    passages: passages(row.passages),
    duration: row.duration,
    red_count: row.red_count,
    grey_count: row.grey_count,
    gold_count: row.gold_count,
    reviewed: row.reviewed,
    reviewed_at: row.reviewed_at,
    teacher_notes: row.teacher_notes,
    storage_path: row.storage_path,
    uploaded_at: row.uploaded_at ?? row.created_at,
  };
}

async function testerMap(db: typeof import("@/integrations/supabase/client.server").supabaseAdmin) {
  const { data, error } = await db.from("beta_testers").select("id,name,under_18").order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error("Students couldn’t be loaded");
  return new Map((data ?? []).map((tester) => [tester.id, tester]));
}

async function labelsFor(db: typeof import("@/integrations/supabase/client.server").supabaseAdmin, sessionIds: string[]) {
  const labels: TeacherLabel[] = [];
  for (let start = 0; start < sessionIds.length; start += 100) {
    const { data, error } = await db.from("teacher_labels").select("*").in("session_id", sessionIds.slice(start, start + 100)).order("created_at", { ascending: true }).limit(10000);
    if (error) throw new Error("Teacher labels couldn’t be loaded");
    labels.push(...data as TeacherLabel[]);
  }
  return labels;
}

async function disputesFor(db: typeof import("@/integrations/supabase/client.server").supabaseAdmin, sessionIds: string[]) {
  const disputes: TeacherDispute[] = [];
  for (let start = 0; start < sessionIds.length; start += 100) {
    const { data, error } = await db.from("beta_disputes").select("*").in("session_id", sessionIds.slice(start, start + 100)).order("created_at", { ascending: true }).limit(10000);
    if (error) throw new Error("Student disputes couldn’t be loaded");
    disputes.push(...data as TeacherDispute[]);
  }
  return disputes;
}

async function signedSessions(db: typeof import("@/integrations/supabase/client.server").supabaseAdmin, sessions: TeacherSession[], expiresIn: number) {
  return Promise.all(sessions.map(async (session) => {
    const { data, error } = await db.storage.from("beta-recordings").createSignedUrl(session.storage_path, expiresIn);
    if (error || !data?.signedUrl) throw new Error("A private recording link couldn’t be created");
    return { ...session, signedUrl: data.signedUrl };
  }));
}

export const teacherLogin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const auth = await import("./teacher-auth.server");
    auth.assertTeacherRequestOrigin();
    const expected = process.env["TEACHER_PASSWORD"];
    if (!expected) throw new Error("Teacher sign-in is not configured");
    if (!auth.teacherPasswordMatches(data.password, expected)) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      throw new Error("Incorrect password");
    }
    return auth.createTeacherToken();
  });

export const listTeacherSessions = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ data: rows, error }, testers] = await Promise.all([
      db.from("beta_sessions").select("*").not("uploaded_at", "is", null).order("created_at", { ascending: false }).limit(1000),
      testerMap(db),
    ]);
    if (error) throw new Error("Recitations couldn’t be loaded");
    const sessions = (rows ?? []).map((row) => sessionDto(row, testers));
    const { data: disputeRows, error: disputeError } = await db.from("beta_disputes").select("session_id").order("created_at", { ascending: false }).limit(5000);
    if (disputeError) throw new Error("Dispute markers couldn’t be loaded");
    const ids = new Set(sessions.map((session) => session.id));
    return {
      sessions,
      students: groupTeacherStudents(sessions),
      disputeSessionIds: [...new Set((disputeRows ?? []).map((row) => row.session_id).filter((id) => ids.has(id)))],
    };
  });

export const getTeacherSitting = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, sittingId: z.string().uuid(), testerId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ data: rows, error }, testers] = await Promise.all([
      db.from("beta_sessions").select("*").eq("sitting_id", data.sittingId).eq("tester_id", data.testerId).not("uploaded_at", "is", null).order("created_at", { ascending: true }).limit(100),
      testerMap(db),
    ]);
    if (error) throw new Error("This sitting couldn’t be loaded");
    if (!rows?.length) throw new Error("This sitting has no uploaded recitations");
    const sessions = rows.map((row) => sessionDto(row, testers));
    const ids = sessions.map((session) => session.id);
    const [labels, disputes, signed] = await Promise.all([labelsFor(db, ids), disputesFor(db, ids), signedSessions(db, sessions, 600)]);
    return { sessions: signed, labels, disputes };
  });

export const saveTeacherLabel = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, label: labelSchema }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const input = data.label;
    const { data: own, error: lookupError } = await db.from("beta_sessions").select("id").eq("id", input.sessionId).not("uploaded_at", "is", null).maybeSingle();
    if (lookupError || !own) throw new Error("This recitation is no longer available");
    const { data: saved, error } = await db.from("teacher_labels").upsert({
      session_id: input.sessionId,
      word_key: input.wordKey,
      word_text: input.wordText,
      app_status: input.appStatus,
      app_issue: input.appIssue,
      teacher_verdict: input.verdict,
      teacher_type: input.verdict === "different" || input.verdict === "missed" ? input.type : null,
      note: input.note || null,
    }, { onConflict: "session_id,word_key" }).select("*").single();
    if (error) throw new Error("Label couldn’t be saved");
    const labels = await labelsFor(db, [input.sessionId]);
    const feedback = labels.map((label) => ({ word_key: label.word_key, word_text: label.word_text, label: teacherLabelText(label) }));
    const { error: feedbackError } = await db.from("beta_sessions").update({ teacher_labels: feedback }).eq("id", input.sessionId);
    return { label: saved as TeacherLabel, studentSyncPending: !!feedbackError };
  });

/** Writes the teacher's note for one take and shows it to the student on /tajweed. */
export const saveTeacherNote = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, sessionId: z.string().uuid(), note: z.string().trim().max(5000) }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db.from("beta_sessions").update({ teacher_notes: data.note || null }).eq("id", data.sessionId).not("uploaded_at", "is", null);
    if (error) throw new Error("Your note couldn’t be saved");
    return { ok: true };
  });

/** Marks one take reviewed and sends its saved word labels to the student. */
export const completeTeacherTake = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, sessionId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: own, error: lookupError } = await db.from("beta_sessions").select("id").eq("id", data.sessionId).not("uploaded_at", "is", null).maybeSingle();
    if (lookupError || !own) throw new Error("This recitation is no longer available");
    const labels = await labelsFor(db, [data.sessionId]);
    const { error: feedbackError } = await db.from("beta_sessions").update({
      teacher_labels: labels.map((label) => ({ word_key: label.word_key, word_text: label.word_text, label: teacherLabelText(label) })),
    }).eq("id", data.sessionId);
    if (feedbackError) throw new Error("Student feedback couldn’t be prepared. Please try Done again.");
    const reviewedAt = new Date().toISOString();
    const { error } = await db.from("beta_sessions").update({ reviewed: true, reviewed_at: reviewedAt }).eq("id", data.sessionId);
    if (error) throw new Error("This recitation couldn’t be marked done");
    return { ok: true, reviewedAt };
  });

/** Removes a word verdict the teacher tapped by mistake. */
export const deleteTeacherLabel = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, sessionId: z.string().uuid(), wordKey: z.string().regex(/^\d{1,3}:\d{1,3}:\d{1,4}$/) }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db.from("teacher_labels").delete().eq("session_id", data.sessionId).eq("word_key", data.wordKey);
    if (error) throw new Error("Verdict couldn’t be cleared");
    const labels = await labelsFor(db, [data.sessionId]);
    const { error: feedbackError } = await db.from("beta_sessions").update({
      teacher_labels: labels.map((label) => ({ word_key: label.word_key, word_text: label.word_text, label: teacherLabelText(label) })),
    }).eq("id", data.sessionId);
    return { ok: true, studentSyncPending: !!feedbackError };
  });

export const getTeacherStats = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, range: rangeSchema }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const bounds = rangeBounds(data.range);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: sessions, error } = await db.from("beta_sessions").select("id,reviewed").not("uploaded_at", "is", null).gte("created_at", bounds.from).lt("created_at", bounds.to).limit(1000);
    if (error) throw new Error("Review statistics couldn’t be loaded");
    const labels = await labelsFor(db, (sessions ?? []).map((session) => session.id));
    return teacherReviewStats(sessions ?? [], labels);
  });

export const getTeacherExport = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, range: rangeSchema }))
  .handler(async ({ data }) => {
    const { requireTeacher } = await import("./teacher-auth.server");
    requireTeacher(data.token);
    const bounds = rangeBounds(data.range);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ data: rows, error }, testers] = await Promise.all([
      db.from("beta_sessions").select("*").not("uploaded_at", "is", null).gte("created_at", bounds.from).lt("created_at", bounds.to).order("created_at", { ascending: true }).limit(200),
      testerMap(db),
    ]);
    if (error) throw new Error("Export sessions couldn’t be loaded");
    if (rows?.length === 200) throw new Error("This range has too many recitations for one browser export. Choose a shorter date range.");
    const sessions = (rows ?? []).map((row) => sessionDto(row, testers));
    const ids = sessions.map((session) => session.id);
    const [labels, disputes, signed] = await Promise.all([labelsFor(db, ids), disputesFor(db, ids), signedSessions(db, sessions, 3600)]);
    return { sessions: signed, labels, disputes };
  });
