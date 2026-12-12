import { expect, test } from "bun:test";
import { cleanHadithHtml, mapAyahHadith, sunnahLink } from "./ayah-hadith";

test("hadith text keeps simple formatting and drops everything else", () => {
  expect(cleanHadithHtml('<p class="x">Narrated <b>Abu Hurairah</b>:<a href="y">link</a><script>z()</script></p>')).toBe("<p>Narrated <b>Abu Hurairah</b>:link</p>");
});

test("hadith for an ayah are mapped with collection, number, text and grade", () => {
  const page = mapAyahHadith({ has_more: true, hadiths: [
    { urn: 10, collection: "bukhari", name: "Sahih al-Bukhari", hadithNumber: "4712", hadith: [
      { lang: "en", chapterTitle: "Tafsir", body: "<p>Text</p>", grades: [{ grade: "Sahih", graded_by: null }] },
      { lang: "ar", body: "<p>نص</p>", grades: [] },
    ] },
    { urn: 11, collection: "x", hadithNumber: 1, hadith: [] },
  ] });
  expect(page.hasMore).toBe(true);
  expect(page.items).toHaveLength(1);
  expect(page.items[0]).toMatchObject({ name: "Sahih al-Bukhari", number: "4712", english: { body: "<p>Text</p>", chapter: "Tafsir", grades: ["Sahih"] }, arabic: { body: "<p>نص</p>" } });
  expect(sunnahLink(page.items[0])).toBe("https://sunnah.com/bukhari:4712");
});
