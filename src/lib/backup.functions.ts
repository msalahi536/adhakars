/** Account backup: one JSON snapshot of the signed-in user's progress, stored with the service role for that
 *  user only (their bearer token is verified by requireSupabaseAuth). Table: hifz_backups (user_id, state, updated_at). */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MAX_BYTES = 1_500_000;
const Snapshot = z.object({ v: z.literal(1), at: z.number(), data: z.record(z.string().max(200), z.string()), classes: z.array(z.string().regex(/^[A-HJ-NP-Z2-9]{6}$/)).max(10).optional() });
export type BackupSnapshot = z.infer<typeof Snapshot>;

export const saveBackup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    const snap = Snapshot.parse(input);
    if (JSON.stringify(snap).length > MAX_BYTES) throw new Error("Backup is too large.");
    return snap;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("hifz_backups")
      .upsert({ user_id: context.userId, state: data, updated_at: new Date(data.at).toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error("Could not save the backup.");
    return { ok: true, at: data.at };
  });

export const loadBackup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BackupSnapshot | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("hifz_backups").select("state").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Could not load the backup.");
    const parsed = Snapshot.safeParse(data?.state);
    return parsed.success ? parsed.data : null;
  });

/** A teacher's roster: progress summaries of signed-in students whose backup joined this class code. Only the
 *  owner of the class (it is in their own backup's teaching list) can read it. */
export const classRoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ code: z.string().regex(/^[A-HJ-NP-Z2-9]{6}$/) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { studentSummary, TEACHING_KEY } = await import("./classes");
    const own = await supabaseAdmin.from("hifz_backups").select("state").eq("user_id", context.userId).maybeSingle();
    const mine = Snapshot.safeParse(own.data?.state);
    let teaching: { code?: string }[] = [];
    try { teaching = mine.success ? JSON.parse(mine.data.data[TEACHING_KEY] || "[]") : []; } catch { teaching = []; }
    if (!teaching.some(t => t.code === data.code)) throw new Error("This isn't one of your classes. Back up from the device you made it on, then try again.");
    const { data: rows, error } = await supabaseAdmin.from("hifz_backups").select("state,updated_at").contains("state", { classes: [data.code] }).limit(200);
    if (error) throw new Error("Could not load the class.");
    return (rows ?? []).flatMap(r => { const p = Snapshot.safeParse(r.state); return p.success ? [studentSummary(p.data.data, data.code, Date.parse(r.updated_at) || p.data.at)] : []; })
      .sort((a, b) => a.name.localeCompare(b.name));
  });
