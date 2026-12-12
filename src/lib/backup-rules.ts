/** Pure rules for the account backup (see ./backup): which device keys are progress, snapshots, and restore merging. */
import type { BackupSnapshot } from "./backup.functions";
import { classCodesOf } from "./classes";

const EXACT = new Set([
  "lifetimeDhikr", "hifz_state_v1", "hifzReminders", "hifz_celebrated_v1", "arabic_state_v2", "quran-recitation:v1",
  "husn:mistakes:v1", "husn:name", "husn:language", "recitation_prefs_v1", "home:tajweed-days",
  "quran-v2:bookmarks", "quran-v2:preferences", "quran-v2:recent", "adhkar:quran", "adhkar:quran:last", "adhkar:quran:favorite-reciters",
  "adhkar:commitment", "adhkar:longest", "adhkar:home-goals", "adhkar:display", "adhkar:tasbih", "adhkar:hadith:saved",
  "adhkar:hajj:v1", "adhkar:ruqyah:checklist", "adhkar:adhan-prefs", "adhkar:adhan-reciter", "adhkar:notifications",
  "tafsir:book", "hifz_tafsir_book", "design_v2:mushaf-style", "design_v2:mushaf-theme", "husn:milestones-seen:v1", "husn:ayah-marks:v1", "husn:class:v1", "husn:teaching:v1",
]);
/** Daily adhkar counts (`adhkar:<kind>:<date>`) and personal tafsir notes. */
const PREFIX = [/^adhkar:(morning|evening|sleep|wake|salah_[a-z]+):\d{4}-\d{2}-\d{2}$/, /^tafsir:note:/];
export function isBackedUpKey(key: string): boolean {
  return EXACT.has(key) || PREFIX.some((r) => r.test(key));
}

export type Store = Pick<Storage, "length" | "key" | "getItem" | "setItem">;
export function collect(store: Store, now = Date.now()): BackupSnapshot & { classes?: string[] } {
  const data: Record<string, string> = {};
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k || !isBackedUpKey(k)) continue;
    const v = store.getItem(k);
    if (v !== null) data[k] = v;
  }
  const classes = classCodesOf(data);
  return classes.length ? { v: 1, at: now, data, classes } : { v: 1, at: now, data };
}

const parse = <T,>(raw: string | null | undefined): T | null => { try { return raw ? JSON.parse(raw) as T : null; } catch { return null; } };
const lifetimeTotal = (raw?: string | null) => Number(parse<{ total?: number }>(raw)?.total ?? 0) || 0;
const hifzPages = (raw?: string | null) => Object.keys(parse<{ pages?: Record<string, unknown> }>(raw)?.pages ?? {}).length;
/**
 * What to write on this device when restoring: every backed-up key the device lacks; and for totals that only
 * grow (lifetime dhikr, memorized pages) the backup's copy when it is further along. Otherwise the device wins.
 */
export function restorePlan(local: Store, remote: BackupSnapshot): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(remote.data)) {
    if (!isBackedUpKey(k)) continue;
    const mine = local.getItem(k);
    if (mine === null) out[k] = v;
    else if (k === "lifetimeDhikr" && lifetimeTotal(v) > lifetimeTotal(mine)) out[k] = v;
    else if (k === "hifz_state_v1" && hifzPages(v) > hifzPages(mine)) out[k] = v;
  }
  return out;
}

