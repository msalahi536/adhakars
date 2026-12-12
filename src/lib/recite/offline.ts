// Offline mushaf: every page the reader fetches from Quran.com (text, layout and its page font)
import { QURAN_API } from "@/lib/qf-base";
// is kept on the device, so a page opened once opens again instantly and without internet.
// `downloadMushaf` fills the same store for all 604 pages at once.
// Nothing is bundled in the app: this is a device cache of the same public API responses.

const API = QURAN_API;
export const MUSHAF_PAGES = 604;
/** Bump when the stored shape changes; old entries are then ignored and refetched. */
const V = "v1";
/** Page text entries: v2 added `text_qpc_hafs` (the encoding the Uthmanic Hafs font is drawn for). */
const PAGE_V = "v2";
const FETCH_TIMEOUT_MS = 15000;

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
async function idbPut(key: string, value: unknown): Promise<void> {
  const d = await db();
  if (!d) { memory.set(key, value); return; }
  await new Promise<void>((resolve) => {
    try {
      const tx = d.transaction("kv", "readwrite");
      tx.objectStore("kv").put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => { memory.set(key, value); resolve(); };
      tx.onabort = () => { memory.set(key, value); resolve(); };
    } catch { memory.set(key, value); resolve(); }
  });
}
/** Tests only. */
export function resetOfflineMemory() { memory.clear(); inflight.clear(); }

async function fetchWithTimeout(url: string): Promise<Response> {
  const ctrl = typeof AbortController === "undefined" ? null : new AbortController();
  const timer = setTimeout(() => ctrl?.abort(), FETCH_TIMEOUT_MS);
  try { return await fetch(url, ctrl ? { signal: ctrl.signal } : undefined); }
  finally { clearTimeout(timer); }
}
/** One network try plus one retry after a short pause. */
async function fetchRetry(url: string): Promise<Response> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(url);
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

/** Quran.com JSON that never changes (text, layout, translations): device copy first, network once. */
export function cachedJson<T>(url: string): Promise<T> {
  const key = `json:${V}:${url}`;
  return once(key, async () => {
    const stored = await idbGet<T>(key);
    if (stored !== undefined) return stored;
    const data = await (await fetchRetry(url)).json() as T;
    await idbPut(key, data);
    return data;
  });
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

/** Every verse Quran.com lists for one mushaf page (all result pages joined). */
export function rawPage(page: number): Promise<RawVerse[]> {
  const key = `page:${PAGE_V}:${page}`;
  return once(key, async () => {
    const stored = await idbGet<RawVerse[]>(key);
    if (stored) return stored;
    const verses: RawVerse[] = [];
    let cursor: number | null = 1;
    while (cursor) {
      const res = await fetchRetry(`${API}/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_qpc_hafs,text_uthmani_tajweed,code_v2,line_number,page_number,audio_url&fields=page_number,juz_number,hizb_number&translations=20&language=en&per_page=50&page=${cursor}`);
      const data = await res.json() as { verses: RawVerse[]; pagination?: { next_page: number | null } };
      verses.push(...data.verses.map(trim));
      cursor = data.pagination?.next_page ?? null;
    }
    if (!verses.length) throw new Error("This page came back empty.");
    await idbPut(key, verses);
    return verses;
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

async function pageSaved(page: number): Promise<boolean> {
  const [text, font] = await Promise.all([idbGet<RawVerse[]>(`page:${PAGE_V}:${page}`), idbGet<ArrayBuffer>(`font:${V}:${page}`)]);
  return !!text?.length && !!font?.byteLength;
}

// ---- where verses are: built from saved pages, so "go to surah/juz/ayah" works offline ----
export type MushafIndex = { verses: Record<string, { page: number; hizb: number; words?: Record<number, number> }>; surah: Record<number, number>; juz: Record<number, number> };
const INDEX_KEY = `index:${V}`;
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

/** Page and hizb of an ayah: offline index first, then Quran.com (saved for next time). */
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

// ---- whole-mushaf download ----
export type OfflineProgress = { done: number; total: number; failed: number };
const DONE_KEY = `complete:${PAGE_V}`;
export async function mushafDownloaded(): Promise<boolean> { return !!(await idbGet<boolean>(DONE_KEY)); }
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
 * Saves all 604 pages (text + font) and the ayah index. Safe to call again: saved pages are skipped,
 * so it resumes where it stopped. Only one download runs at a time; a second call joins it.
 */
export function downloadMushaf(onProgress?: (p: OfflineProgress) => void, signal?: AbortSignal, concurrency = 4): Promise<OfflineProgress> {
  if (running) { if (onProgress) { const off = onDownloadProgress(onProgress); void running.finally(off); } return running; }
  const off = onProgress ? onDownloadProgress(onProgress) : () => undefined;
  running = (async () => {
    try { await navigator.storage?.persist?.(); } catch { /* best effort: ask the OS not to evict */ }
    const progress: OfflineProgress = { done: 0, total: MUSHAF_PAGES, failed: 0 };
    const queue = Array.from({ length: MUSHAF_PAGES }, (_, i) => i + 1);
    const failed: number[] = [];
    const worker = async () => {
      for (let page = queue.shift(); page !== undefined; page = queue.shift()) {
        if (signal?.aborted) return;
        try { await Promise.all([rawPage(page), pageFontData(page)]); }
        catch { failed.push(page); progress.failed++; }
        progress.done++;
        report({ ...progress });
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    if (signal?.aborted || failed.length) return progress;
    const pages: RawVerse[][] = [];
    for (let p = 1; p <= MUSHAF_PAGES; p++) pages.push(await rawPage(p));
    indexMemo = buildIndex(pages);
    await idbPut(INDEX_KEY, indexMemo);
    await idbPut(DONE_KEY, true);
    return progress;
  })().finally(() => { running = null; latest = null; off(); });
  return running;
}
export function mushafDownloading(): boolean { return running !== null; }

let autoStarted = false;
/**
 * Default behaviour, no button: shortly after the reader opens, quietly save the rest of the mushaf
 * (2 pages at a time so reading stays fast). Skipped on Data Saver; unfinished pages resume next time.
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
