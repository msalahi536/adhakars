/** Mistake history: every word the reader got wrong or skipped in a checked recitation, kept on
 *  the device until it is recited correctly. Pure functions over a plain state object, plus a
 *  localStorage wrapper and a subscription so screens update live. The state shape is explicit
 *  (versioned, keyed by word) so it can later sync to an account without a migration. */
import type { CheckResult, WordResult } from "@/lib/hifz-ai";

/** "added": something extra was said before this word */
export type MistakeKind = "wrong" | "skipped" | "added";

export interface MistakeEntry {
  /** "sura:aya:word" */
  key: string;
  /** "sura:aya" */
  verse: string;
  sura: number;
  text: string;
  kind: MistakeKind;
  /** the engine's reason (harakah, madd, makhraj, ...) when it gave one */
  issue?: WordResult["issue"];
  makhraj?: WordResult["makhraj"];
  /** times this word has been missed */
  count: number;
  firstAt: number;
  lastAt: number;
}

export interface MistakeLog {
  version: 1;
  words: Record<string, MistakeEntry>;
}

export const MISTAKE_LOG_KEY = "husn:mistakes:v1";
/** The oldest entries go first past this, so the log never grows without bound. */
export const MAX_MISTAKES = 500;

export const emptyLog = (): MistakeLog => ({ version: 1, words: {} });

const verseOf = (key: string) => key.split(":").slice(0, 2).join(":");

/** Fold one finished recitation into the log: misses are added (or counted again), and a word
 *  recited correctly leaves the log. Words the engine never judged (pending, in progress, unsure)
 *  change nothing. Returns a new log; the input is not modified. */
export function applyRecitation(log: MistakeLog, result: Pick<CheckResult, "words"> & { extras?: CheckResult["extras"] }, now = Date.now()): MistakeLog {
  const words = { ...log.words };
  for (const w of result.words) {
    if (w.status === "correct") { delete words[w.key]; continue; }
    if (w.status !== "wrong" && w.status !== "skipped") continue;
    const prev = words[w.key];
    words[w.key] = {
      key: w.key, verse: verseOf(w.key), sura: Number(w.key.split(":")[0]),
      text: w.text, kind: w.status,
      ...(w.issue ? { issue: w.issue } : {}), ...(w.makhraj ? { makhraj: w.makhraj } : {}),
      count: (prev?.count ?? 0) + 1, firstAt: prev?.firstAt ?? now, lastAt: now,
    };
  }
  // a word added before an otherwise-right word is still a mistake at that word
  for (const e of result.extras ?? []) {
    if (e.kind !== "extra") continue;
    const prev = words[e.atKey];
    if (prev && prev.lastAt === now) continue; // already counted in this recitation
    const w = result.words.find(x => x.key === e.atKey);
    words[e.atKey] = {
      key: e.atKey, verse: verseOf(e.atKey), sura: Number(e.atKey.split(":")[0]), text: w?.text ?? e.atKey, kind: "added",
      count: (prev?.count ?? 0) + 1, firstAt: prev?.firstAt ?? now, lastAt: now,
    };
  }
  const keys = Object.keys(words);
  if (keys.length > MAX_MISTAKES) {
    keys.sort((a, b) => words[a]!.lastAt - words[b]!.lastAt).slice(0, keys.length - MAX_MISTAKES).forEach(k => delete words[k]);
  }
  return { version: 1, words };
}

export function removeMistakes(log: MistakeLog, keys: Iterable<string>): MistakeLog {
  const words = { ...log.words };
  for (const k of keys) delete words[k];
  return { version: 1, words };
}

const wordOrder = (k: string) => k.split(":").map(Number);
const byPosition = (a: string, b: string) => {
  const x = wordOrder(a), y = wordOrder(b);
  return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!;
};

export interface MistakeGroup { sura: number; entries: MistakeEntry[]; verses: string[] }

/** Mistakes grouped by surah in mushaf order, words in reading order; `verses` lists the ayat to
 *  practise for that surah. */
export function groupMistakes(log: MistakeLog): MistakeGroup[] {
  const groups = new Map<number, MistakeEntry[]>();
  for (const key of Object.keys(log.words).sort(byPosition)) {
    const e = log.words[key]!;
    groups.set(e.sura, [...(groups.get(e.sura) ?? []), e]);
  }
  return [...groups].sort((a, b) => a[0] - b[0]).map(([sura, entries]) => ({ sura, entries, verses: [...new Set(entries.map(e => e.verse))] }));
}

export const mistakeTotal = (log: MistakeLog) => Object.keys(log.words).length;

// ---- device storage ----

function parse(raw: string | null): MistakeLog {
  if (!raw) return emptyLog();
  try {
    const v = JSON.parse(raw) as MistakeLog;
    return v && v.version === 1 && v.words && typeof v.words === "object" ? v : emptyLog();
  } catch { return emptyLog(); }
}

let cache: MistakeLog | null = null;
const listeners = new Set<() => void>();

export function loadMistakes(): MistakeLog {
  if (cache) return cache;
  try { cache = parse(localStorage.getItem(MISTAKE_LOG_KEY)); } catch { cache = emptyLog(); }
  return cache;
}

function save(next: MistakeLog) {
  cache = next;
  try { localStorage.setItem(MISTAKE_LOG_KEY, JSON.stringify(next)); } catch { /* full or blocked: keep it in memory */ }
  listeners.forEach(l => l());
}

export function recordRecitation(result: Pick<CheckResult, "words"> & { extras?: CheckResult["extras"] }) { save(applyRecitation(loadMistakes(), result)); }
export function dismissMistakes(keys: Iterable<string>) { save(removeMistakes(loadMistakes(), keys)); }
export function clearMistakes() { save(emptyLog()); }

/** For useSyncExternalStore: `useSyncExternalStore(subscribeMistakes, loadMistakes, emptyLogSnapshot)`. */
export function subscribeMistakes(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === MISTAKE_LOG_KEY) { cache = parse(e.newValue); listener(); } };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); if (typeof window !== "undefined") window.removeEventListener("storage", onStorage); };
}
const EMPTY = emptyLog();
export const emptyLogSnapshot = () => EMPTY;
/** test helper */
export function resetMistakeCache() { cache = null; }
