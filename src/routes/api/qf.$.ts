/**
 * Private passthrough to the Quran Foundation Content API (apis.quran.foundation/content/api/v4).
 * Quran Foundation requires an OAuth2 client-credentials token plus x-auth-token / x-client-id headers, and the
 * client secret must stay on a backend, so the app calls /api/qf/<same v4 path> and this adds the credentials.
 * Their Developer Terms allow serving content from our own backend inside the app; it is same-origin only (no
 * CORS), so it is not offered to others. Without credentials, or if Quran Foundation fails, it falls back to the
 * legacy api.quran.com v4 (deprecated Dec 1 2026, same paths and shapes) so the app keeps working.
 */
import { createFileRoute } from "@tanstack/react-router";

const QF = "https://apis.quran.foundation/content/api/v4";
const TOKEN_URL = "https://oauth2.quran.foundation/oauth2/token";
const LEGACY = "https://api.quran.com/api/v4";
// only Qur'an content routes the app uses
const ALLOWED = /^(verses|chapters|juzs|tafsirs|resources|quran|recitations|chapter_recitations|pages|search|hadith_references|hadiths)(\/|$)/;

const SCOPES = "content.quran.read content.audio.read content.translations.read content.tafsirs.read content.sync.read content.metadata.read";
/** Hadith for an ayah (sunnah.com through QF). Asked for first; if the console ever drops it, the rest still works. */
const SCOPES_HADITH = `${SCOPES} content.hadith.read`;
let token: { value: string; until: number } | null = null;
/** Why the last request fell back (shown in X-Qf-Reason; never contains credentials). */
let reason = "";
let tokenPending: Promise<string | null> | null = null;

async function getToken(): Promise<string | null> {
  const id = process.env.QF_CLIENT_ID, secret = process.env.QF_CLIENT_SECRET;
  if (!id || !secret) { reason = `missing ${!id ? "QF_CLIENT_ID" : "QF_CLIENT_SECRET"}`; return null; }
  if (token && Date.now() < token.until) return token.value;
  tokenPending ??= (async () => {
    try {
      const ask = (scope?: string) => fetch(TOKEN_URL, {
        method: "POST",
        headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "Husn/1.0" },
        body: `grant_type=client_credentials${scope ? `&scope=${encodeURIComponent(scope)}` : ""}`,
      });
      // the production permissions granted to the Husn app in the developer console (Dec 2026); a token
      // without a scope comes back with none, so they are listed
      let res = await ask(SCOPES_HADITH);
      if (!res.ok) res = await ask(SCOPES);
      if (!res.ok) res = await ask("content.quran.read");
      if (!res.ok) { const body = (await res.text()).slice(0, 120).replace(/[^\w .:,_-]/g, ""); reason = `token ${res.status} ${body}`; console.error("qf token", res.status, body); return null; }
      const j = (await res.json()) as { access_token: string; expires_in?: number };
      token = { value: j.access_token, until: Date.now() + Math.max(60, (j.expires_in ?? 3600) - 120) * 1000 };
      return token.value;
    } catch (e) { reason = `token error ${String(e).slice(0, 80)}`; console.error("qf token", e); return null; }
    finally { tokenPending = null; }
  })();
  return tokenPending;
}

async function forward(path: string, search: string): Promise<Response> {
  const t = await getToken();
  if (t) {
    try {
      const res = await fetch(`${QF}/${path}${search}`, { headers: { "x-auth-token": t, "x-client-id": process.env.QF_CLIENT_ID!, "User-Agent": "Husn/1.0", Accept: "application/json" } });
      // 401 = expired token, 403 = a token issued without the needed scopes: get a fresh one next time
      if (res.status === 401 || res.status === 403) token = null;
      if (res.ok || res.status === 404) return new Response(res.body, { status: res.status, headers: { "Content-Type": res.headers.get("Content-Type") ?? "application/json", "Cache-Control": res.ok ? "public, max-age=86400" : "no-store", "X-Qf-Source": "quran-foundation" } });
      reason = `content ${res.status} ${(await res.text()).slice(0, 80).replace(/[^\w .:,_-]/g, "")}`; console.error("qf content", res.status, path);
    } catch (e) { reason = `content error ${String(e).slice(0, 80)}`; console.error("qf content", e); }
  }
  const res = await fetch(`${LEGACY}/${path}${search}`, { headers: { Accept: "application/json" } });
  return new Response(res.body, { status: res.status, headers: { "Content-Type": res.headers.get("Content-Type") ?? "application/json", "Cache-Control": res.ok ? "public, max-age=86400" : "no-store", "X-Qf-Source": "legacy", "X-Qf-Reason": reason || "unknown", "X-Qf-Build": "scopes-3" } });
}

export const Route = createFileRoute("/api/qf/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const path = url.pathname.replace(/^\/api\/qf\/?/, "");
        if (!ALLOWED.test(path) || path.includes("..")) return Response.json({ error: "not found" }, { status: 404 });
        try { return await forward(path, url.search); }
        catch (e) { console.error("qf", e); return Response.json({ error: "unavailable" }, { status: 502 }); }
      },
    },
  },
});
