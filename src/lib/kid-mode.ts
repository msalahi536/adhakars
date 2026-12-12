/** Kid mode: the app stays on the Quran (and Hifz / Arabic) until a parent enters the PIN. Device only; the PIN
 *  is stored as a SHA-256 hash, never as typed. */
export type KidMode = { on: boolean; pin: string; home: KidHome };
export type KidHome = "/app/quran" | "/app/hifz" | "/app/arabic";
export const KID_KEY = "husn:kid-mode:v1";
export const KID_EVENT = "husn:kid-mode";
export const KID_HOMES: { to: KidHome; label: string }[] = [
  { to: "/app/quran", label: "Quran" }, { to: "/app/hifz", label: "Hifz" }, { to: "/app/arabic", label: "Arabic" },
];

/** Pages a child can reach while kid mode is on: the chosen area and the reader. */
export function kidAllowed(path: string, home: KidHome): boolean {
  const p = path.replace(/\/+$/, "") || "/";
  return p === home || p.startsWith(`${home}/`) || p === "/app/quran" || p.startsWith("/app/quran/");
}
export const validPin = (pin: string) => /^\d{4}$/.test(pin);

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`husn-kid:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export function readKidMode(): KidMode | null {
  try { const v = JSON.parse(localStorage.getItem(KID_KEY) || "null"); return v?.on ? v as KidMode : null; } catch { return null; }
}
export async function startKidMode(pin: string, home: KidHome): Promise<void> {
  localStorage.setItem(KID_KEY, JSON.stringify({ on: true, pin: await hashPin(pin), home } satisfies KidMode));
  window.dispatchEvent(new Event(KID_EVENT));
}
/** True when the PIN matched and kid mode is now off. */
export async function exitKidMode(pin: string): Promise<boolean> {
  const mode = readKidMode();
  if (!mode) return true;
  if (await hashPin(pin) !== mode.pin) return false;
  localStorage.removeItem(KID_KEY);
  window.dispatchEvent(new Event(KID_EVENT));
  return true;
}
