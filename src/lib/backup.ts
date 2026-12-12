/**
 * Account backup sync. When the user is signed in, their progress (an allowlist of device keys) is saved to
 * their account; the first time an account is used on a device, anything missing on the device is restored
 * from the backup. After that the device is the source: it pushes on open and when the app goes to the
 * background. Period tracker data, fasting logs, Zakat figures, location and photos are never included.
 */
import { supabase } from "@/integrations/supabase/client";

import { collect, restorePlan } from "./backup-rules";

const DEVICE_KEY = "husn:backup:device";
const LAST_KEY = "husn:backup:last";
export function lastBackupAt(): number | null {
  try { const n = Number(localStorage.getItem(LAST_KEY)); return n > 0 ? n : null; } catch { return null; }
}

let running: Promise<boolean> | null = null;
/** Restore once per account per device, then push. Returns true when the backup is up to date. */
export function syncBackup(): Promise<boolean> {
  if (running) return running;
  running = (async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return false;
    const { loadBackup, saveBackup } = await import("./backup.functions");
    if (localStorage.getItem(DEVICE_KEY) !== user.id) {
      const remote = await loadBackup();
      const plan = remote ? restorePlan(localStorage, remote) : {};
      for (const [k, v] of Object.entries(plan)) localStorage.setItem(k, v);
      localStorage.setItem(DEVICE_KEY, user.id);
      if (Object.keys(plan).length) {
        await saveBackup({ data: collect(localStorage) });
        localStorage.setItem(LAST_KEY, String(Date.now()));
        window.location.reload();
        return true;
      }
    }
    const snap = collect(localStorage);
    await saveBackup({ data: snap });
    localStorage.setItem(LAST_KEY, String(snap.at));
    window.dispatchEvent(new Event("husn:backup-update"));
    return true;
  })().catch(() => false).finally(() => { running = null; });
  return running;
}

let started = false;
/** Call once at app start: syncs on sign-in, on open and when the app goes to the background (at most every 2 min). */
export function startBackupSync(): () => void {
  if (started || typeof window === "undefined") return () => undefined;
  started = true;
  let lastRun = 0;
  const run = (force = false) => {
    if (!force && Date.now() - lastRun < 120_000) return;
    lastRun = Date.now();
    void syncBackup();
  };
  const { data: sub } = supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "INITIAL_SESSION") setTimeout(() => run(event === "SIGNED_IN"), 1500);
    if (event === "SIGNED_OUT") { try { localStorage.removeItem(DEVICE_KEY); localStorage.removeItem(LAST_KEY); } catch { /* ignore */ } }
  });
  const onHide = () => { if (document.visibilityState === "hidden") run(); };
  document.addEventListener("visibilitychange", onHide);
  return () => { started = false; sub.subscription.unsubscribe(); document.removeEventListener("visibilitychange", onHide); };
}
