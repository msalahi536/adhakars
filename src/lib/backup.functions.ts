/** Account backup: one JSON snapshot of the signed-in user's progress, stored with the service role for that
 *  user only (their bearer token is verified by requireSupabaseAuth). Table: hifz_backups (user_id, state, updated_at). */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MAX_BYTES = 1_500_000;
const Snapshot = z.object({ v: z.literal(1), at: z.number(), data: z.record(z.string().max(200), z.string()) });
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
