import { afterEach, expect, setSystemTime, test } from "bun:test";
import { assemblePages, buildIndex, cachedJson, downloadMushaf, mushafDownloaded, pageFontData, rawPage, resetOfflineMemory, syncMushaf, uthmaniWords, verseLocation, WEEK_MS, type RawVerse } from "./offline";

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; resetOfflineMemory(); setSystemTime(); });
const verse = (key: string, page: number, juz = 1): RawVerse => ({ verse_key: key, verse_number: Number(key.split(":")[1]), juz_number: juz, hizb_number: juz * 2 - 1, words: [{ position: 1, page_number: page, line_number: 1, text_uthmani: "x", code_v2: "a", char_type_name: "word" }] });
const json = (x: unknown) => new Response(JSON.stringify(x));

test("a page opened once opens again without internet", async () => {
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return json({ verses: [verse("1:1", 1)], pagination: { next_page: null } }); }) as typeof fetch;
  expect((await rawPage(1))[0].verse_key).toBe("1:1");
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  expect((await rawPage(1))[0].verse_key).toBe("1:1");
  expect(calls).toBe(1);
});

test("an API copy older than a week is fetched again when online", async () => {
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return json({ n: calls }); }) as typeof fetch;
  expect(await cachedJson<{ n: number }>("https://example.test/w")).toEqual({ n: 1 });
  expect(await cachedJson<{ n: number }>("https://example.test/w")).toEqual({ n: 1 });
  setSystemTime(new Date(Date.now() + WEEK_MS + 1000));
  expect(await cachedJson<{ n: number }>("https://example.test/w")).toEqual({ n: 2 });
});

test("an old copy is only used again while offline", async () => {
  globalThis.fetch = (async () => json({ n: 1 })) as typeof fetch;
  await cachedJson("https://example.test/o");
  setSystemTime(new Date(Date.now() + WEEK_MS + 1000));
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  expect(await cachedJson<{ n: number }>("https://example.test/o")).toEqual({ n: 1 });
});

test("two screens asking for the same page share one download", async () => {
  let calls = 0;
  globalThis.fetch = (async () => { calls++; await new Promise((r) => setTimeout(r, 5)); return new Response(new Uint8Array([1, 2, 3])); }) as typeof fetch;
  const [a, b] = await Promise.all([pageFontData(7), pageFontData(7)]);
  expect(a.byteLength).toBe(3); expect(b.byteLength).toBe(3);
  expect(calls).toBe(1);
});

test("a failed request is not saved, so the next try goes to the network again", async () => {
  globalThis.fetch = (async () => new Response("no", { status: 404 })) as typeof fetch;
  await expect(cachedJson("https://example.test/a")).rejects.toThrow();
  globalThis.fetch = (async () => json({ ok: 1 })) as typeof fetch;
  expect(await cachedJson<{ ok: number }>("https://example.test/a")).toEqual({ ok: 1 });
});

test("the index finds surah starts, juz starts and ayat that cross a page", () => {
  const long: RawVerse = { ...verse("2:282", 48, 3), words: [{ ...verse("x:1", 48).words[0], position: 1 }, { ...verse("x:1", 49).words[0], position: 2 }] };
  const index = buildIndex([[verse("1:1", 1)], [verse("2:1", 2)], [long]]);
  expect(index.surah[1]).toBe(1);
  expect(index.surah[2]).toBe(2);
  expect(index.juz[3]).toBe(48);
  expect(index.verses["2:282"].words?.[2]).toBe(49);
});

test("pause marks in the verse text are not counted as words", () => {
  const words = uthmaniWords("ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ");
  expect(words).toHaveLength(7);
  expect(words[3]).toBe("رَيْبَ ۛ");
});

// A one-verse-per-page mushaf in the Content Sync snapshot shapes.
function snapshots() {
  const core = { records: [] as Record<string, unknown>[] }, layout = { records: [] as Record<string, unknown>[] };
  const hafs = { records: [] as Record<string, unknown>[] }, translation = { records: [] as Record<string, unknown>[] };
  for (let p = 1; p <= 604; p++) {
    const key = `${p}:1`;
    core.records.push({ record_type: "verse", id: p, verse_key: key, verse_number: 1, juz_number: Math.ceil(p / 20), hizb_number: 1, text_uthmani: "بِسْمِ ۖ ٱللَّهِ", words_count: 2 });
    layout.records.push({ record_type: "mushaf_page", page_number: p, first_verse_id: p, last_verse_id: p });
    for (const [pos, type] of [[1, "word"], [2, "word"], [3, "end"]] as const) {
      const id = p * 10 + pos;
      core.records.push({ record_type: "word", id, verse_id: p, position: pos, verse_key: key, char_type_name: type, text_uthmani_tajweed: "t" });
      layout.records.push({ record_type: "mushaf_word", word_id: id, verse_id: p, text: "ﱁ ﱂ", char_type_name: type, page_number: p, line_number: 3 });
      hafs.records.push({ record_type: "mushaf_word", word_id: id, text: `q${pos}` });
    }
    translation.records.push({ verse_key: key, text: `t${p}` });
  }
  return { core, layout, hafs, translation };
}

test("the synced snapshots join into reader pages", () => {
  const pages = assemblePages(snapshots());
  expect(pages).toHaveLength(604);
  const v = pages[1][0];
  expect(v.verse_key).toBe("2:1");
  expect(v.translations?.[0].text).toBe("t2");
  expect(v.words.map((w) => w.text_uthmani)).toEqual(["بِسْمِ ۖ", "ٱللَّهِ", "q3"]);
  expect(v.words[0]).toMatchObject({ page_number: 2, line_number: 3, code_v2: "ﱁ ﱂ", text_qpc_hafs: "q1" });
});

function syncServer() {
  const snaps = snapshots();
  const byPath: Record<string, unknown> = { "quran_core/1": snaps.core, "mushafs/1": snaps.layout, "mushafs/5": snaps.hafs, "translations/20": snaps.translation };
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith(".woff2")) return new Response(new Uint8Array([1]));
    const boot = url.match(/bootstrap=true&resources=(\w+):(\d+)/);
    if (boot) return json({ sync: { next_sync_token: `tok-${boot[1]}`, has_more: false, mutations: [{ type: "RESOURCE_CREATE", snapshot_url: `/api/v4/resources/snapshots/${boot[1]}/${boot[2]}` }] } });
    if (url.includes("sync_token=")) return json({ sync: { next_sync_token: "tok-next", has_more: false, mutations: [] } });
    const snap = url.match(/resources\/snapshots\/(\w+\/\d+)/);
    if (snap) return json(byPath[snap[1]]);
    throw new Error(`unexpected ${url}`);
  }) as typeof fetch;
  return calls;
}

test("downloading syncs the mushaf, saves every font and then works offline", async () => {
  syncServer();
  let last = 0;
  const result = await downloadMushaf((p) => { last = p.done; }, undefined, 8);
  expect(result.failed).toBe(0);
  expect(last).toBe(605);
  expect(await mushafDownloaded()).toBe(true);
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  expect(await verseLocation("300:1")).toEqual({ page: 300, hizb: 1 });
  expect((await rawPage(300))[0].verse_key).toBe("300:1");
});

test("the synced mushaf is checked again after a week, without re-downloading when nothing changed", async () => {
  const calls = syncServer();
  expect(await syncMushaf()).toBe(true);
  const first = calls.length;
  expect(await syncMushaf()).toBe(true);
  expect(calls.length).toBe(first);
  setSystemTime(new Date(Date.now() + WEEK_MS + 1000));
  expect(await mushafDownloaded()).toBe(false);
  expect(await syncMushaf()).toBe(true);
  const later = calls.slice(first);
  expect(later.every((u) => u.includes("sync_token="))).toBe(true);
  expect(later).toHaveLength(4);
});
