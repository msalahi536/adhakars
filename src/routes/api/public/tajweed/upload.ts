import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const metadataSchema = z.object({
  sessionId: z.string().uuid(),
  sittingId: z.string().uuid(),
  startedAt: z.string().datetime(),
  passages: z.array(z.object({ sura: z.number().int().min(1).max(114), first: z.number().int().min(1).max(286), last: z.number().int().min(1).max(286) }).refine((p) => p.last >= p.first)).min(1).max(604),
  duration: z.number().int().min(0).max(86400),
  red: z.number().int().min(0).max(10000),
  grey: z.number().int().min(0).max(10000),
  gold: z.number().int().min(0).max(10000),
});

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export const Route = createFileRoute("/api/public/tajweed/upload")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const testerId = z.string().uuid().parse(request.headers.get("X-Tajweed-Tester"));
          const credential = z.string().min(40).max(200).parse(request.headers.get("Authorization")?.replace(/^Bearer /, ""));
          const form = await request.formData();
          const metadata = metadataSchema.parse(JSON.parse(String(form.get("metadata") ?? "")));
          const file = form.get("file");
          if (!(file instanceof Blob) || file.size < 1 || file.size > 100 * 1024 * 1024) return json({ ok: false }, 400);
          const { requireTajweedTester, tajweedStoragePath } = await import("@/lib/tajweed-beta.server");
          const tester = await requireTajweedTester(testerId, credential);
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          const { data: existing, error: lookupError } = await db.from("beta_sessions").select("tester_id,uploaded_at").eq("id", metadata.sessionId).maybeSingle();
          if (lookupError) return json({ ok: false }, 500);
          if (existing && existing.tester_id !== tester.id) return json({ ok: false }, 403);
          const path = tajweedStoragePath(tester.id, metadata.startedAt, metadata.sessionId);
          const { error: uploadError } = await db.storage.from("beta-recordings").upload(path, file, { contentType: "application/zip", upsert: true });
          if (uploadError) return json({ ok: false }, 500);
          const first = metadata.passages[0]!;
          const last = metadata.passages[metadata.passages.length - 1]!;
          const { error: sessionError } = await db.from("beta_sessions").upsert({
            id: metadata.sessionId,
            tester_id: tester.id,
            tester_name: tester.name,
            teacher: tester.teacher,
            sitting_id: metadata.sittingId,
            created_at: metadata.startedAt,
            surah: first.sura,
            first_ayah: first.first,
            last_ayah: last.last,
            passages: metadata.passages,
            duration: metadata.duration,
            red_count: metadata.red,
            grey_count: metadata.grey,
            gold_count: metadata.gold,
            storage_path: path,
            uploaded_at: new Date().toISOString(),
          }, { onConflict: "id" });
          if (sessionError) {
            if (!existing?.uploaded_at) await db.storage.from("beta-recordings").remove([path]);
            return json({ ok: false }, 500);
          }
          return json({ ok: true });
        } catch {
          return json({ ok: false }, 400);
        }
      },
    },
  },
});
