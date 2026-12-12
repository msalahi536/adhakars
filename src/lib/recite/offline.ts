// Offline mushaf, built the way Quran Foundation's terms allow:
// - The full mushaf comes through QF Content Sync (`syncMushaf`): four snapshots (verses and words,
//   the QCF V2 page layout, the KFGQPC Hafs text, Sahih International) are joined into 604 pages on the
//   device. Synced content may stay offline, but must be re-synced at least every 7 days when online.
// - Anything else from the API (a page before the sync finishes, chapter lists, lookups, word meanings)
//   is an ordinary cache: kept at most 7 days, then refreshed when online (an old copy is only used
//   while there is no connection).
// - Synced pages also fix ayat the API lists under the wrong page (e.g. 5:77 sits on page 120 but was
//   listed with page 121, so it never showed). Membership now follows QF's own mushaf page ranges.
// - Page fonts are font files (allowed to be cached) and are kept.
import { QURAN_API } from "@/lib/qf-base";

const API = QURAN_API;
export const MUSHAF_PAGES = 604;
/** Bump when the stored shape changes; old entries are then ignored and refetched. */
const V = "v1";
/** Cached API entries ("w" = week): every value is wrapped with the time it was saved. */
const CACHE_V = "w1";
const FETCH_TIMEOUT_MS = 15000;
const SNAPSHOT_TIMEOUT_MS = 120000;
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type RawWord = {
  position: number; page_number: number; line_number: number; text_uthmani: string; text_qpc_hafs?: string; text_uthmani_tajweed?: string;
  code_v2: string; char_type_name: string; audio_url?: string; translation?: { text: string }; transliteration?: { text: string };
};
export type RawVerse = { verse_key: string; verse_number: number; juz_number: number; hizb_number?: number; translations?: { text: string }[]; words: RawWord[] };

// ---- tiny key-value store: IndexedDB when the WebView has it, memory otherwise ----
const memory = new Map<string, unknown>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const open = indexedDB.open("quran-offline", 1);
      open.onupgradeneeded = () => { open.result.createObjectStore("kv"); };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => resolve(null);
      open.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}
async function idbGet<T>(key: string): Promise<T | undefined> {
  if (memory.has(key)) return memory.get(key) as T;
  const d = await db();
  if (!d) return undefined;
  return new Promise((resolve) => {
    try {
      const req = d.transaction("kv", "readonly").objectStore("kv").get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
}
async function idbPutMany(entries: [string, unknown][]): Promise<void> {
  const d = await db();
  if (!d) { for (const [k, v] of entries) memory.set(k, v); return; }
  await new Promise<void>((resolve) => {
    const fallback = () => { for (const [k, v] of entries) memory.set(k, v); resolve(); };
    try {
      const tx = d.transaction("kv", "readwrite");
      const store = tx.objectStore("kv");
      for (const [k, v] of entries) store.put(v, k);
      tx.oncomplete = () => resolve();
      tx.onerror = fallback;
      tx.onabort = fallback;
    } catch { fallback(); }
  });
}
const idbPut = (key: string, value: unknown) => idbPutMany([[key, value]]);
/** Deletes every key that starts with one of the prefixes (old API copies). */
async function idbDeletePrefixes(prefixes: string[]): Promise<void> {
  for (const k of [...memory.keys()]) if (prefixes.some((p) => k.startsWith(p))) memory.delete(k);
  const d = await db();
  if (!d) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = d.transaction("kv", "readwrite");
      const store = tx.objectStore("kv");
      const req = store.openKeyCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        if (prefixes.some((p) => String(c.key).startsWith(p))) store.delete(c.key);
        c.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}
/** Tests only. */
export function resetOfflineMemory() { memory.clear(); inflight.clear(); indexMemo = null; syncRunning = null; }

async function fetchWithTimeout(url: string, ms = FETCH_TIMEOUT_MS): Promise<Response> {
  const ctrl = typeof AbortController === "undefined" ? null : new AbortController();
  const timer = setTimeout(() => ctrl?.abort(), ms);
  try { return await fetch(url, ctrl ? { signal: ctrl.signal } : undefined); }
  finally { clearTimeout(timer); }
}
/** One network try plus one retry after a short pause. */
async function fetchRetry(url: string, ms = FETCH_TIMEOUT_MS): Promise<Response> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(url, ms);
      if (res.ok) return res;
      last = new Error(`HTTP ${res.status}`);
      if (res.status !== 429 && res.status < 500) break;
    } catch (e) { last = e; }
    await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
  }
  throw last instanceof Error ? last : new Error("Network request failed");
}

const inflight = new Map<string, Promise<unknown>>();
function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  const hit = inflight.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const p = run().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

type Stamped<T> = { at: number; data: T };
/**
 * Ordinary API cache, at most a week old: a fresh copy is used as is; an older one is refreshed,
 * and only used again if the device is offline.
 */
async function weekCached<T>(key: string, load: () => Promise<T>): Promise<T> {
  return once(key, async () => {
    const stored = await idbGet<Stamped<T>>(key);
    if (stored && Date.now() - stored.at < WEEK_MS) return stored.data;
    try {
      const data = await load();
      await idbPut(key, { at: Date.now(), data } satisfies Stamped<T>);
      return data;
    } catch (e) {
      if (stored) return stored.data;
      throw e;
    }
  });
}

/** Quran API JSON (text, layout, translations): a device copy refreshed at least weekly. */
export function cachedJson<T>(url: string): Promise<T> {
  return weekCached(`json:${CACHE_V}:${url}`, async () => (await fetchRetry(url)).json() as Promise<T>);
}

function trim(v: RawVerse): RawVerse {
  return {
    verse_key: v.verse_key, verse_number: v.verse_number, juz_number: v.juz_number, hizb_number: v.hizb_number,
    translations: v.translations?.slice(0, 1).map((t) => ({ text: t.text })),
    words: v.words.map((w) => ({
      position: w.position, page_number: w.page_number, line_number: w.line_number, text_uthmani: w.text_uthmani, text_qpc_hafs: w.text_qpc_hafs,
      text_uthmani_tajweed: w.text_uthmani_tajweed, code_v2: w.code_v2, char_type_name: w.char_type_name, audio_url: w.audio_url,
      translation: w.translation ? { text: w.translation.text } : undefined, transliteration: w.transliteration ? { text: w.transliteration.text } : undefined,
    })),
  };
}

async function apiPage(page: number): Promise<RawVerse[]> {
  const verses: RawVerse[] = [];
  let cursor: number | null = 1;
  while (cursor) {
    const res = await fetchRetry(`${API}/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_qpc_hafs,text_uthmani_tajweed,code_v2,line_number,page_number,audio_url&fields=page_number,juz_number,hizb_number&translations=20&language=en&per_page=50&page=${cursor}`);
    const data = await res.json() as { verses: RawVerse[]; pagination?: { next_page: number | null } };
    verses.push(...data.verses.map(trim));
    cursor = data.pagination?.next_page ?? null;
  }
  if (!verses.length) throw new Error("This page came back empty.");
  return verses;
}

const syncPageKey = (page: number) => `sync:page:${page}`;
/** Every verse on one mushaf page: the synced copy, or the API (kept a week) until the sync is done. */
export function rawPage(page: number): Promise<RawVerse[]> {
  return once(`page:${page}`, async () => {
    const synced = await idbGet<RawVerse[]>(syncPageKey(page));
    if (synced?.length) return synced;
    return weekCached(`page:${CACHE_V}:${page}`, () => apiPage(page));
  });
}

/** Word-by-word meaning, transliteration and word audio path for a page (not part of Content Sync, so cached a week). */
export type WordMeanings = Record<string, { t: string; tr: string; a?: string; /** IndoPak Nastaleeq text */ ip?: string }>;
export function pageWordMeanings(page: number): Promise<WordMeanings> {
  // "m2": entries also carry the IndoPak text (ayah ends too, for their numbers)
  return weekCached(`meanings:m2:${page}`, async () => {
    const out: WordMeanings = {};
    let cursor: number | null = 1;
    while (cursor) {
      const res = await fetchRetry(`${API}/verses/by_page/${page}?words=true&word_fields=position,audio_url,text_indopak_nastaleeq&fields=verse_key&language=en&per_page=50&page=${cursor}`);
      const data = await res.json() as { verses: { verse_key: string; words: { position: number; char_type_name: string; audio_url?: string | null; text_indopak_nastaleeq?: string; translation?: { text: string }; transliteration?: { text: string } }[] }[]; pagination?: { next_page: number | null } };
      for (const v of data.verses) for (const w of v.words) {
        const ip = w.text_indopak_nastaleeq || undefined;
        if (w.char_type_name === "word") out[`${v.verse_key}:${w.position}`] = { t: w.translation?.text ?? "", tr: w.transliteration?.text ?? "", a: w.audio_url ?? undefined, ip };
        else if (w.char_type_name === "end" && ip) out[`${v.verse_key}:${w.position}`] = { t: "", tr: "", ip };
      }
      cursor = data.pagination?.next_page ?? null;
    }
    return out;
  });
}

export const pageFontUrl = (page: number) => `https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p${page}.woff2`;
/** The page's QPC V2 font file, from the device when it has been saved before. */
export function pageFontData(page: number): Promise<ArrayBuffer> {
  const key = `font:${V}:${page}`;
  return once(key, async () => {
    const stored = await idbGet<ArrayBuffer>(key);
    if (stored && stored.byteLength > 0) return stored;
    const data = await (await fetchRetry(pageFontUrl(page))).arrayBuffer();
    if (!data.byteLength) throw new Error("Empty font file");
    await idbPut(key, data);
    return data;
  });
}

// ---- where verses are: built from synced pages, so "go to surah/juz/ayah" works offline ----
export type MushafIndex = { verses: Record<string, { page: number; hizb: number; words?: Record<number, number> }>; surah: Record<number, number>; juz: Record<number, number> };
const INDEX_KEY = "sync:index";
let indexMemo: MushafIndex | null = null;
export async function mushafIndex(): Promise<MushafIndex | null> {
  if (indexMemo) return indexMemo;
  indexMemo = (await idbGet<MushafIndex>(INDEX_KEY)) ?? null;
  return indexMemo;
}
export function buildIndex(pages: RawVerse[][]): MushafIndex {
  const index: MushafIndex = { verses: {}, surah: {}, juz: {} };
  for (const verses of pages) for (const v of verses) {
    const first = v.words[0]?.page_number;
    if (!first || index.verses[v.verse_key]) continue;
    const entry: MushafIndex["verses"][string] = { page: first, hizb: v.hizb_number ?? 0 };
    if (v.words.some((w) => w.page_number !== first)) entry.words = Object.fromEntries(v.words.map((w) => [w.position, w.page_number]));
    index.verses[v.verse_key] = entry;
    const chapter = Number(v.verse_key.split(":")[0]);
    if (v.verse_number === 1) index.surah[chapter] = first;
    if (!index.juz[v.juz_number] || first < index.juz[v.juz_number]) index.juz[v.juz_number] = first;
  }
  return index;
}

/** Page and hizb of an ayah: offline index first, then the API (kept a week). */
export async function verseLocation(key: string): Promise<{ page: number; hizb: number }> {
  const hit = (await mushafIndex())?.verses[key];
  if (hit) return { page: hit.page, hizb: hit.hizb };
  const data = await cachedJson<{ verse: { page_number: number; hizb_number: number } }>(`${API}/verses/by_key/${key}?fields=page_number,hizb_number`);
  return { page: data.verse.page_number, hizb: data.verse.hizb_number };
}
/** Page a given word of an ayah sits on (long ayat can cross a page). */
export async function wordLocation(key: string, word: number): Promise<number> {
  const hit = (await mushafIndex())?.verses[key];
  if (hit) return hit.words?.[word] ?? hit.page;
  const d = await cachedJson<{ verse: { page_number: number; words: { position: number; page_number: number }[] } }>(`${API}/verses/by_key/${key}?words=true&word_fields=page_number&fields=page_number`);
  return d.verse.words.find((w) => w.position === word)?.page_number ?? d.verse.page_number;
}
export async function destinationFromIndex(kind: "surah" | "juz", id: number): Promise<number | null> {
  const index = await mushafIndex();
  return (kind === "surah" ? index?.surah[id] : index?.juz[id]) ?? null;
}

// ---- Content Sync ----
/** The four synced resources the reader is built from. */
export const SYNC_RESOURCES = ["quran_core:1", "mushafs:1", "mushafs:5", "translations:20"] as const;
type SyncResource = (typeof SYNC_RESOURCES)[number];
type SyncState = { at: number; tokens: Partial<Record<SyncResource, string>> };
const STATE_KEY = "sync:state";
type Mutation = { type: string; snapshot_url?: string | null; unavailable_reason?: string | null };
type SyncResponse = { sync: { next_sync_token?: string | null; has_more?: boolean; next_page_url?: string | null; mutations: Mutation[] } };

/** Words the QCF V2 layout puts on the next line where the API (and the page fonts) keep them on the line before. */
const LINE_FIX: Record<string, number> = { "2:181:5": 14, "8:6:10": 11, "13:37:8": 7, "29:33:11": 5, "36:52:10": 12 };
/** Uthmani text split into words; a pause mark (ۖ ۗ ۚ ...) stands alone in the verse text and stays with the word before it, as in the API. */
export function uthmaniWords(text: string): string[] {
  const out: string[] = [];
  for (const t of text.trim().split(/\s+/)) {
    if (/^[ۖ-ۭ]+$/.test(t) && out.length) out[out.length - 1] += ` ${t}`;
    else out.push(t);
  }
  return out;
}

type CoreVerse = { id: number; verse_key: string; verse_number: number; juz_number: number; hizb_number: number; text_uthmani: string; words_count: number };
type CoreWord = { id: number; verse_id: number; position: number; verse_key: string; char_type_name: string; text_uthmani_tajweed?: string };
type MushafWord = { word_id: number; verse_id: number; text: string; char_type_name: string; page_number: number; line_number: number };
type MushafPage = { page_number: number; first_verse_id: number; last_verse_id: number };
type Snapshot = { records: ({ record_type?: string } & Record<string, unknown>)[] };

/** Joins the four snapshots into the reader's page shape. Pure, so it can be tested. */
export function assemblePages(parts: { core: Snapshot; layout: Snapshot; hafs: Snapshot; translation: Snapshot }): RawVerse[][] {
  const verses = new Map<number, CoreVerse>();
  const words = new Map<number, CoreWord>();
  for (const r of parts.core.records) {
    if (r.record_type === "verse") verses.set(r.id as number, r as unknown as CoreVerse);
    else if (r.record_type === "word") words.set(r.id as number, r as unknown as CoreWord);
  }
  const layout = new Map<number, MushafWord>();
  const pages: MushafPage[] = [];
  for (const r of parts.layout.records) {
    if (r.record_type === "mushaf_word") layout.set(r.word_id as number, r as unknown as MushafWord);
    else if (r.record_type === "mushaf_page") pages.push(r as unknown as MushafPage);
  }
  const hafs = new Map<number, string>();
  for (const r of parts.hafs.records) if (r.record_type === "mushaf_word") hafs.set(r.word_id as number, r.text as string);
  const translation = new Map<string, string>();
  for (const r of parts.translation.records) if (typeof r.verse_key === "string" && typeof r.text === "string") translation.set(r.verse_key, r.text);

  const byVerse = new Map<number, CoreWord[]>();
  for (const w of words.values()) {
    const list = byVerse.get(w.verse_id);
    if (list) list.push(w); else byVerse.set(w.verse_id, [w]);
  }
  const built = new Map<number, RawVerse>();
  const verseFor = (id: number): RawVerse | null => {
    const hit = built.get(id);
    if (hit) return hit;
    const v = verses.get(id);
    const list = byVerse.get(id);
    if (!v || !list) return null;
    list.sort((a, b) => a.position - b.position);
    const split = uthmaniWords(v.text_uthmani);
    const splitOk = split.length === v.words_count;
    let wordIndex = 0;
    const raw: RawVerse = {
      verse_key: v.verse_key, verse_number: v.verse_number, juz_number: v.juz_number, hizb_number: v.hizb_number,
      translations: translation.has(v.verse_key) ? [{ text: translation.get(v.verse_key)! }] : [],
      words: list.map((w) => {
        const place = layout.get(w.id);
        const qpc = hafs.get(w.id);
        const isWord = w.char_type_name === "word";
        const uthmani = isWord ? (splitOk ? split[wordIndex++] : qpc ?? "") : (qpc ?? "");
        return {
          position: w.position, page_number: place?.page_number ?? 0,
          line_number: LINE_FIX[`${v.verse_key}:${w.position}`] ?? place?.line_number ?? 0,
          text_uthmani: uthmani, text_qpc_hafs: qpc, text_uthmani_tajweed: w.text_uthmani_tajweed,
          code_v2: place?.text ?? "", char_type_name: w.char_type_name,
        };
      }),
    };
    built.set(id, raw);
    return raw;
  };
  const out: RawVerse[][] = Array.from({ length: MUSHAF_PAGES }, () => []);
  for (const p of pages) {
    if (p.page_number < 1 || p.page_number > MUSHAF_PAGES) continue;
    for (let id = p.first_verse_id; id <= p.last_verse_id; id++) {
      const v = verseFor(id);
      if (v) out[p.page_number - 1].push(v);
    }
  }
  return out;
}

const syncUrl = (query: string) => `${API}/resources/sync?${query}`;
const snapshotUrl = (path: string) => `${API}/${path.replace(/^\/?api\/v4\//, "").replace(/^\//, "")}`;

/** Bootstrap one resource: its sync token and its full snapshot. */
async function bootstrap(resource: SyncResource): Promise<{ token: string; snapshot: Snapshot }> {
  const s = await (await fetchRetry(syncUrl(`bootstrap=true&resources=${resource}`))).json() as SyncResponse;
  const m = s.sync.mutations.find((x) => x.snapshot_url);
  if (!m?.snapshot_url || !s.sync.next_sync_token) throw new Error(`Sync for ${resource} is unavailable${m?.unavailable_reason ? `: ${m.unavailable_reason}` : ""}`);
  const snapshot = await (await fetchRetry(snapshotUrl(m.snapshot_url), SNAPSHOT_TIMEOUT_MS)).json() as Snapshot;
  return { token: s.sync.next_sync_token, snapshot };
}

/** Asks whether a synced resource changed since its token. Returns the next token, or null if it changed. */
async function unchangedSince(token: string): Promise<string | null> {
  const s = await (await fetchRetry(syncUrl(`sync_token=${encodeURIComponent(token)}`))).json() as SyncResponse;
  if (s.sync.mutations.length || s.sync.has_more) return null;
  return s.sync.next_sync_token ?? token;
}

export async function syncState(): Promise<SyncState | null> { return (await idbGet<SyncState>(STATE_KEY)) ?? null; }
/** True when the synced mushaf is on the device and was checked within the last week. */
export async function syncFresh(): Promise<boolean> {
  const s = await syncState();
  return !!s && Date.now() - s.at < WEEK_MS;
}

let syncRunning: Promise<boolean> | null = null;
/**
 * Keeps the official synced mushaf on the device: the first time, downloads the four snapshots and
 * builds every page; after that, checks for changes at most once a week (re-downloading only if
 * something changed). Old copies made from regular API responses are removed. Returns true on success.
 */
export function syncMushaf(force = false): Promise<boolean> {
  if (syncRunning) return syncRunning;
  syncRunning = (async () => {
    const state = await syncState();
    if (!force && state && Date.now() - state.at < WEEK_MS) return true;
    if (state && SYNC_RESOURCES.every((r) => state.tokens[r])) {
      try {
        const next: SyncState["tokens"] = {};
        let changed = false;
        for (const r of SYNC_RESOURCES) {
          const t = await unchangedSince(state.tokens[r]!);
          if (!t) { changed = true; break; }
          next[r] = t;
        }
        if (!changed) { await idbPut(STATE_KEY, { at: Date.now(), tokens: next } satisfies SyncState); return true; }
      } catch { return false; }
    }
    // Full build. One snapshot is parsed at a time to keep memory low on phones.
    const tokens: SyncState["tokens"] = {};
    const take = async (r: SyncResource) => { const b = await bootstrap(r); tokens[r] = b.token; return b.snapshot; };
    const core = await take("quran_core:1");
    const layout = await take("mushafs:1");
    const hafs = await take("mushafs:5");
    const translation = await take("translations:20");
    const pages = assemblePages({ core, layout, hafs, translation });
    if (pages.some((p) => !p.length)) throw new Error("The synced mushaf is incomplete.");
    for (let i = 0; i < pages.length; i += 50) await idbPutMany(pages.slice(i, i + 50).map((p, j) => [syncPageKey(i + j + 1), p]));
    indexMemo = buildIndex(pages);
    await idbPut(INDEX_KEY, indexMemo);
    await idbPut(STATE_KEY, { at: Date.now(), tokens } satisfies SyncState);
    // Copies kept from regular API responses are not allowed to stay offline: remove them.
    await idbDeletePrefixes(["page:v2:", `page:${CACHE_V}:`, "json:v1:", "index:v1", "complete:v"]);
    return true;
  })().catch(() => false).finally(() => { syncRunning = null; });
  return syncRunning;
}

// ---- whole-mushaf download: synced text plus every page font ----
export type OfflineProgress = { done: number; total: number; failed: number };
const FONTS_DONE_KEY = `fonts-complete:${V}`;
/** The mushaf works offline: synced within the week and every page font saved. */
export async function mushafDownloaded(): Promise<boolean> {
  return (await syncFresh()) && !!(await idbGet<boolean>(FONTS_DONE_KEY));
}
async function pageSaved(page: number): Promise<boolean> {
  const [text, font] = await Promise.all([idbGet<RawVerse[]>(syncPageKey(page)), idbGet<ArrayBuffer>(`font:${V}:${page}`)]);
  return !!text?.length && !!font?.byteLength;
}
export async function savedPageCount(): Promise<number> {
  let n = 0;
  for (let p = 1; p <= MUSHAF_PAGES; p++) if (await pageSaved(p)) n++;
  return n;
}

let running: Promise<OfflineProgress> | null = null;
let latest: OfflineProgress | null = null;
const listeners = new Set<(p: OfflineProgress) => void>();
/** Follow a download that is already running (e.g. after reopening the settings sheet). */
export function onDownloadProgress(listener: (p: OfflineProgress) => void): () => void {
  listeners.add(listener);
  if (running && latest) listener(latest);
  return () => { listeners.delete(listener); };
}
const report = (p: OfflineProgress) => { latest = p; for (const l of listeners) l(p); };
/**
 * Syncs the mushaf text (Content Sync) and saves all 604 page fonts. Safe to call again: saved fonts
 * are skipped, so it resumes where it stopped. Only one download runs at a time; a second call joins it.
 * Progress counts the sync as the first step, then one step per font.
 */
export function downloadMushaf(onProgress?: (p: OfflineProgress) => void, signal?: AbortSignal, concurrency = 4): Promise<OfflineProgress> {
  if (running) { if (onProgress) { const off = onDownloadProgress(onProgress); void running.finally(off); } return running; }
  const off = onProgress ? onDownloadProgress(onProgress) : () => undefined;
  running = (async () => {
    try { await navigator.storage?.persist?.(); } catch { /* best effort: ask the OS not to evict */ }
    const progress: OfflineProgress = { done: 0, total: MUSHAF_PAGES + 1, failed: 0 };
    if (!(await syncMushaf())) progress.failed++;
    progress.done++;
    report({ ...progress });
    const queue = Array.from({ length: MUSHAF_PAGES }, (_, i) => i + 1);
    let fontsFailed = 0;
    const worker = async () => {
      for (let page = queue.shift(); page !== undefined; page = queue.shift()) {
        if (signal?.aborted) return;
        try { await pageFontData(page); }
        catch { fontsFailed++; progress.failed++; }
        progress.done++;
        report({ ...progress });
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    if (!signal?.aborted && !fontsFailed) await idbPut(FONTS_DONE_KEY, true);
    return progress;
  })().finally(() => { running = null; latest = null; off(); });
  return running;
}
export function mushafDownloading(): boolean { return running !== null; }

let autoStarted = false;
/**
 * Default behaviour, no button: shortly after the reader opens, quietly sync the mushaf (weekly) and save
 * the page fonts (2 at a time so reading stays fast). Skipped on Data Saver; unfinished work resumes next time.
 */
export function autoSaveMushaf(delayMs = 4000): void {
  if (autoStarted) return;
  autoStarted = true;
  setTimeout(() => {
    void (async () => {
      try {
        const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
        if (conn?.saveData || await mushafDownloaded()) return;
        await downloadMushaf(undefined, undefined, 2);
      } catch { /* best effort; next app open tries again */ }
    })();
  }, delayMs);
}
