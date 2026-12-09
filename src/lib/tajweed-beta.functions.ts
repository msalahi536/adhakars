import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const identity = {
  testerId: z.string().uuid(),
  credential: z.string().min(40).max(200),
};
const passage = z.object({ sura: z.number().int().min(1).max(114), first: z.number().int().min(1).max(286), last: z.number().int().min(1).max(286) })
  .refine((value) => value.last >= value.first, "Invalid ayah range");
const sessionStart = z.object({
  sessionId: z.string().uuid(),
  sittingId: z.string().uuid(),
  startedAt: z.string().datetime(),
  passages: z.array(passage).min(1).max(604),
});
const counts = z.object({
  duration: z.number().int().min(0).max(86400),
  red: z.number().int().min(0).max(10000),
  grey: z.number().int().min(0).max(10000),
  gold: z.number().int().min(0).max(10000),
});

function range(passages: z.infer<typeof passage>[]) {
  return { surah: passages[0]?.sura ?? null, first_ayah: passages[0]?.first ?? null, last_ayah: passages[passages.length - 1]?.last ?? null };
}

export const registerTajweedTester = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    name: z.string().trim().min(1).max(100),
    teacher: z.string().trim().max(100).optional(),
    under18: z.boolean(),
    consent: z.literal(true),
    guardianConsent: z.literal(true).optional(),
  }).refine((data) => !data.under18 || data.guardianConsent === true, "A parent or guardian must agree."))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { hashTajweedCredential } = await import("./tajweed-beta.server");
    const credential = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    const consentedAt = new Date().toISOString();
    const id = crypto.randomUUID();
    const { error } = await db.from("beta_testers").insert({
      id,
      name: data.name,
      teacher: data.teacher || null,
      under_18: data.under18,
      consented_at: consentedAt,
      credential_hash: await hashTajweedCredential(credential),
    });
    if (error) throw new Error("Couldn’t start your beta profile. Please try again.");
    return { id, credential, name: data.name, teacher: data.teacher || null, under18: data.under18, consentedAt };
  });

export const startTajweedSession = createServerFn({ method: "POST" })
  .inputValidator(z.object({ ...identity, session: sessionStart }))
  .handler(async ({ data }) => {
    const { requireTajweedTester, tajweedStoragePath } = await import("./tajweed-beta.server");
    const tester = await requireTajweedTester(data.testerId, data.credential);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const session = data.session;
    const { error } = await db.from("beta_sessions").insert({
      id: session.sessionId,
      tester_id: tester.id,
      tester_name: tester.name,
      teacher: tester.teacher,
      sitting_id: session.sittingId,
      created_at: session.startedAt,
      ...range(session.passages),
      passages: session.passages,
      storage_path: tajweedStoragePath(tester.id, session.startedAt, session.sessionId),
    });
    if (error && error.code !== "23505") throw new Error("This take couldn’t be prepared for saving.");
    if (error?.code === "23505") {
      const { data: own } = await db.from("beta_sessions").select("id").eq("id", session.sessionId).eq("tester_id", tester.id).maybeSingle();
      if (!own) throw new Error("This take belongs to a different tester.");
    }
    return { ok: true };
  });

export const renameTajweedTester = createServerFn({ method: "POST" })
  .inputValidator(z.object({ ...identity, name: z.string().trim().min(1).max(100) }))
  .handler(async ({ data }) => {
    const { requireTajweedTester } = await import("./tajweed-beta.server");
    const tester = await requireTajweedTester(data.testerId, data.credential);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db.from("beta_testers").update({ name: data.name, updated_at: new Date().toISOString() }).eq("id", tester.id);
    if (error) throw new Error("Couldn’t update your name. Please retry.");
    return { ok: true, name: data.name };
  });

export const disputeTajweedWord = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    ...identity,
    dispute: z.object({
      sessionId: z.string().uuid(),
      wordKey: z.string().regex(/^\d{1,3}:\d{1,3}:\d{1,4}$/),
      wordText: z.string().trim().min(1).max(300),
      mark: z.enum(["wrong", "skipped", "unsure", "gold"]),
      issue: z.string().max(200).nullable(),
    }),
  }))
  .handler(async ({ data }) => {
    const { requireTajweedTester } = await import("./tajweed-beta.server");
    const tester = await requireTajweedTester(data.testerId, data.credential);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: ownSession } = await db.from("beta_sessions").select("id").eq("id", data.dispute.sessionId).eq("tester_id", tester.id).maybeSingle();
    if (!ownSession) throw new Error("This take isn’t ready yet. Please try again in a moment.");
    const row = data.dispute;
    const { error } = await db.from("beta_disputes").upsert({
      session_id: row.sessionId,
      tester_id: tester.id,
      word_key: row.wordKey,
      word_text: row.wordText,
      mark: row.mark,
      issue: row.issue,
    }, { onConflict: "session_id,word_key,mark" });
    if (error) throw new Error("Couldn’t send this to your teacher. Please retry.");
    return { ok: true };
  });

export const readTajweedFeedback = createServerFn({ method: "POST" })
  .inputValidator(z.object(identity))
  .handler(async ({ data }) => {
    const { requireTajweedTester } = await import("./tajweed-beta.server");
    const tester = await requireTajweedTester(data.testerId, data.credential);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: sessions, error } = await db.from("beta_sessions")
      .select("id,sitting_id,created_at,reviewed_at,teacher_notes,teacher_labels,surah,first_ayah,last_ayah")
      .eq("tester_id", tester.id)
      .eq("reviewed", true)
      .not("uploaded_at", "is", null)
      .order("reviewed_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Teacher notes couldn’t be loaded. Please retry.");
    return { sessions };
  });
