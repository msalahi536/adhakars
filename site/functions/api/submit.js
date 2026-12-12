// Cloudflare Pages Function: POST /api/submit. Saves a website form (contact, creator, sponsor, talib) to the
// Supabase table `site_submissions` with the service key, which stays on the server.
// Needs two environment variables in Cloudflare Pages: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
const KINDS = new Set(["contact", "creator", "sponsor", "talib"]);
const LIMITS = { name: 120, email: 200, message: 4000, topic: 120, handle: 200, audience: 60, plan: 80, status: 80 };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export async function onRequestPost({ request, env }) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "not configured" }, 503);
  if ((request.headers.get("content-length") ?? "0") > 20000) return json({ error: "too large" }, 413);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  if (body.website) return json({ ok: true }); // honeypot: bots fill the hidden field
  if (!KINDS.has(body.kind)) return json({ error: "bad kind" }, 400);
  const clean = {};
  for (const [k, max] of Object.entries(LIMITS)) if (typeof body[k] === "string" && body[k].trim()) clean[k] = body[k].trim().slice(0, max);
  if (!clean.name || !clean.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) return json({ error: "missing fields" }, 400);
  const { name, email, ...rest } = clean;
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/site_submissions`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ kind: body.kind, name, email, details: rest, country: request.cf?.country ?? null }),
  });
  if (!res.ok) return json({ error: "store failed" }, 502);
  return json({ ok: true });
}
export const onRequest = () => json({ error: "method not allowed" }, 405);
