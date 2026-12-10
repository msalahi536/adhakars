import { afterEach, expect, test } from "bun:test";
import { buildIndex, cachedJson, downloadMushaf, mushafDownloaded, pageFontData, rawPage, resetOfflineMemory, verseLocation, type RawVerse } from "./offline";

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; resetOfflineMemory(); });
const verse = (key: string, page: number, juz = 1): RawVerse => ({ verse_key: key, verse_number: Number(key.split(":")[1]), juz_number: juz, hizb_number: juz * 2 - 1, words: [{ position: 1, page_number: page, line_number: 1, text_uthmani: "x", code_v2: "a", char_type_name: "word" }] });

test("a page opened once opens again without internet", async () => {
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response(JSON.stringify({ verses: [verse("1:1", 1)], pagination: { next_page: null } })); }) as typeof fetch;
  expect((await rawPage(1))[0].verse_key).toBe("1:1");
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  expect((await rawPage(1))[0].verse_key).toBe("1:1");
  expect(calls).toBe(1);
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
  globalThis.fetch = (async () => new Response(JSON.stringify({ ok: 1 }))) as typeof fetch;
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

test("downloading the whole mushaf saves every page and then answers ayah lookups offline", async () => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith(".woff2")) return new Response(new Uint8Array([1]));
    const page = Number(url.match(/by_page\/(\d+)/)?.[1]);
    return new Response(JSON.stringify({ verses: [verse(`${page}:1`, page)], pagination: { next_page: null } }));
  }) as typeof fetch;
  let last = 0;
  const result = await downloadMushaf((p) => { last = p.done; }, undefined, 8);
  expect(result.failed).toBe(0);
  expect(last).toBe(604);
  expect(await mushafDownloaded()).toBe(true);
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  expect(await verseLocation("300:1")).toEqual({ page: 300, hizb: 1 });
});
