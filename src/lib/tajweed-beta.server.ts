import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function hashTajweedCredential(credential: string) {
  const bytes = new TextEncoder().encode(credential);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function requireTajweedTester(testerId: string, credential: string) {
  const credentialHash = await hashTajweedCredential(credential);
  const { data, error } = await supabaseAdmin
    .from("beta_testers")
    .select("id,name,teacher")
    .eq("id", testerId)
    .eq("credential_hash", credentialHash)
    .maybeSingle();
  if (error) throw new Error("Beta access could not be checked. Please retry.");
  if (!data) throw new Error("This beta profile is no longer available on this device.");
  return data;
}

export function tajweedStoragePath(testerId: string, startedAt: string, sessionId: string) {
  return `${testerId}/${startedAt.slice(0, 10)}/${sessionId}.zip`;
}
