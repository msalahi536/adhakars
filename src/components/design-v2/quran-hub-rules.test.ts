import { expect, test } from "bun:test";
import { hubMatches, hubTab, validHubLocations, versesLeft, playerProgress, dismissDown } from "./quran-hub-rules";
import type { Chapter } from "@/lib/quran";
const chapter: Chapter = { id: 67, name_simple: "Al-Mulk", name_arabic: "المُلْك", verses_count: 30, revelation_place: "makkah", bismillah_pre: true, translated_name: { name: "The Sovereignty" } };
test("surah search ignores Al prefixes, hyphens, apostrophes and Arabic vowels", () => {
  for (const q of ["Mulk", "al mulk", "Al-Mulk", "m'ulk", "الملك", "67"]) expect(hubMatches(chapter,q,"all",[])).toBe(true);
  expect(hubMatches(chapter,"68","all",[])).toBe(false);
});
test("juz search uses actual verse mappings and respects the revelation filter", () => {
  const juzs = [{number:29,surah:67,ayah:1,surahs:[67,68]}];
  expect(hubMatches(chapter,"juz 29","makki",juzs)).toBe(true);
  expect(hubMatches(chapter,"juz 30","all",juzs)).toBe(false);
  expect(hubMatches(chapter,"","madani",juzs)).toBe(false);
});
test("bookmarks accept only valid reader destinations", () => {
  const good = {s:67,v:12,page:562,name:"Al-Mulk"};
  expect(validHubLocations([good,{...good,page:605},{...good,s:0},null])).toEqual([good]);
  expect(validHubLocations({})).toEqual([]);
  expect(hubTab("pages")).toBe("Pages");
  expect(hubTab("unknown")).toBe("Surah");
});
test("remaining verses and playback progress have safe bounds", () => {
  expect(versesLeft(30,12)).toBe(18);
  expect(versesLeft(30,30)).toBe(0);
  expect(versesLeft(null,12)).toBeNull();
  expect(playerProgress(25,100)).toBe(25);
  expect(playerProgress(0,0)).toBe(0);
  expect(playerProgress(200,100)).toBe(100);
});
test("only a deliberate downward swipe dismisses the sheet or player", () => {
  expect(dismissDown(5,60)).toBe(true);
  expect(dismissDown(60,50)).toBe(false);
  expect(dismissDown(0,20)).toBe(false);
  expect(dismissDown(0,-60)).toBe(false);
});