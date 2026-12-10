import { beforeEach, expect, test } from "bun:test";
import type { CheckResult, WordResult } from "@/lib/hifz-ai";
import { noteTajweedResult, ruleChances, ruleOfIssue, startTajweedSession, tajweedToday } from "./tajweed-day";

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
beforeEach(() => { store.clear(); startTajweedSession(); });
const day = new Date(2027, 1, 10, 12);
const word = (key: string, text: string, status: WordResult["status"], issue?: WordResult["issue"]): WordResult => ({ key, text, expected: "", heard: "", status, issue });
const result = (words: WordResult[]): CheckResult => ({ words, extras: [], reachedIndex: words.length - 1, startIndex: 0, startKey: words[0].key });

test("nothing recited today: no score yet", () => {
  expect(tajweedToday(day).accuracy).toBeNull();
});

test("only judged words count, each once, and unsure words are left out", () => {
  const words = [word("1:2:1", "ٱلْحَمْدُ", "correct"), word("1:2:2", "لِلَّهِ", "wrong", "lam"), word("1:2:3", "رَبِّ", "unsure"), word("1:2:4", "ٱلْعَٰلَمِينَ", "in_progress")];
  noteTajweedResult(result(words), day);
  noteTajweedResult(result(words), day); // the same live result again
  const s = tajweedToday(day);
  expect(s.words).toBe(2);
  expect(s.accuracy).toBe(50);
  expect(s.verses).toBe(1);
});

test("a new recitation session counts the same ayah again", () => {
  const words = [word("112:1:1", "قُلْ", "correct")];
  noteTajweedResult(result(words), day);
  startTajweedSession();
  noteTajweedResult(result(words), day);
  expect(tajweedToday(day).words).toBe(2);
});

test("rule families: chances come from the text, mistakes from the checker's issue", () => {
  expect(ruleChances("يَلِدْ", false)).toContain("qalqalah");
  expect(ruleChances("ٱلْفَلَقِ", true)).toContain("qalqalah");
  expect(ruleChances("قُلْ", false)).not.toContain("qalqalah");
  expect(ruleChances("ٱلضَّآلِّينَ", true)).toContain("madd");
  expect(ruleChances("ٱلضَّآلِّينَ", true)).toContain("waqf");
  expect(ruleChances("إِنَّ", false)).toContain("ghunnah");
  expect(ruleOfIssue("ikhfa", "")).toBe("ghunnah");
  expect(ruleOfIssue("arid", "")).toBe("madd");
  expect(ruleOfIssue("harakah", "")).toBeNull();
});

test("a rule shows a score only after enough chances", () => {
  const words = Array.from({ length: 6 }, (_, i) => word(`112:3:${i + 1}`, "يَلِدْ", i === 0 ? "wrong" : "correct", i === 0 ? "qalqalah" : undefined));
  noteTajweedResult(result(words), day);
  const s = tajweedToday(day);
  expect(s.rules.qalqalah).toBe(83);
  expect(s.rules.ghunnah).toBeNull();
});
