// Today's tajweed score for the home screen: every word the live checker judges during a
// recitation is counted once (per session), split into five rule families for the fan chart.
// Device-only (localStorage), last 30 days kept.
import type { CheckResult, WordResult } from "@/lib/hifz-ai";

export type RuleFamily = "makhraj" | "ghunnah" | "qalqalah" | "madd" | "waqf";
export const RULE_FAMILIES: RuleFamily[] = ["madd", "ghunnah", "makhraj", "qalqalah", "waqf"];
export const RULE_LABELS: Record<RuleFamily, string> = { makhraj: "Makhraj", ghunnah: "Ghunnah", qalqalah: "Qalqalah", madd: "Madd", waqf: "Waqf" };
type Tally = { o: number; e: number }; // opportunities, errors
export type TajweedDay = { date: string; words: number; correct: number; verses: string[]; rules: Record<RuleFamily, Tally> };
export type TajweedSummary = {
  date: string;
  /** whole-number percent of judged words recited correctly, null before any recitation today */
  accuracy: number | null;
  verses: number;
  words: number;
  /** per rule family, null when there were too few chances to judge it today */
  rules: Record<RuleFamily, number | null>;
};

const KEY = "home:tajweed-days";
const MIN_CHANCES = 5;
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const empty = (date: string): TajweedDay => ({ date, words: 0, correct: 0, verses: [], rules: { makhraj: { o: 0, e: 0 }, ghunnah: { o: 0, e: 0 }, qalqalah: { o: 0, e: 0 }, madd: { o: 0, e: 0 }, waqf: { o: 0, e: 0 } } });

function load(): Record<string, TajweedDay> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, TajweedDay>; } catch { return {}; }
}
function save(days: Record<string, TajweedDay>) {
  const keep = Object.keys(days).sort().slice(-30);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep.map((k) => [k, days[k]])))); } catch { /* storage full or blocked: the score just isn't kept */ }
  for (const l of listeners) l();
}

// ---- which rule families a word gives a chance to get right (from its Uthmani text) ----
const SUKUN = "\u0652";
export function ruleChances(text: string, ayahEnd: boolean): RuleFamily[] {
  const out: RuleFamily[] = ["makhraj"];
  if (/[\u0646\u0645][\u064B-\u0650]?\u0651|\u0646\u0652|[\u064B-\u064D]|\u0646(?=\s|$)/.test(text)) out.push("ghunnah");
  if (new RegExp(`[\u0642\u0637\u0628\u062C\u062F]${SUKUN}`).test(text) || (ayahEnd && /[\u0642\u0637\u0628\u062C\u062F][\u064B-\u0652]*$/.test(text))) out.push("qalqalah");
  if (/\u0653|\u0622|\u0670|[\u064E\u0651]+\u0627|[\u064F\u0651]+\u0648(?![\u064B-\u0652])|[\u0650\u0651]+\u064A(?![\u064B-\u0652])/.test(text)) out.push("madd");
  if (ayahEnd) out.push("waqf");
  return out;
}
/** Which family a checker issue belongs to (null: counts against the word, not a rule). */
export function ruleOfIssue(issue: WordResult["issue"], text: string): RuleFamily | null {
  switch (issue) {
    case "makhraj": case "letter": case "ra": case "lam": case "imalah": case "tashil": return "makhraj";
    case "ghunnah": case "ikhfa": case "idgham": return "ghunnah";
    case "shaddah": return /[\u0646\u0645][\u064B-\u0650]?\u0651/.test(text) ? "ghunnah" : "makhraj";
    case "qalqalah": return "qalqalah";
    case "madd": case "length": case "arid": return "madd";
    case "stop": case "nostop": case "muststop": case "wasl": return "waqf";
    default: return null;
  }
}

// ---- recording ----
let counted = new Set<string>();
/** Call when a new recitation starts: the same words may be counted again in a new session. */
export function startTajweedSession() { counted = new Set(); }
/** Call with every live result; words are counted once they are judged (correct or wrong). */
export function noteTajweedResult(result: CheckResult, now = new Date()) {
  const fresh = result.words.filter((w) => (w.status === "correct" || w.status === "wrong") && !counted.has(w.key));
  if (!fresh.length) return;
  const date = today(now);
  const days = load();
  const day = days[date] ?? empty(date);
  const index = new Map(result.words.map((w, i) => [w.key, i]));
  for (const w of fresh) {
    counted.add(w.key);
    const i = index.get(w.key)!;
    const ayah = w.key.split(":").slice(0, 2).join(":");
    const next = result.words[i + 1];
    const ayahEnd = !next || next.key.split(":").slice(0, 2).join(":") !== ayah;
    day.words++;
    if (w.status === "correct") day.correct++;
    if (!day.verses.includes(ayah)) day.verses.push(ayah);
    const chances = ruleChances(w.text, ayahEnd);
    for (const r of chances) day.rules[r].o++;
    const r = w.status === "wrong" ? ruleOfIssue(w.issue, w.text) : null;
    if (r) { if (!chances.includes(r)) day.rules[r].o++; day.rules[r].e++; }
  }
  days[date] = day;
  save(days);
}

export function tajweedToday(now = new Date()): TajweedSummary {
  const date = today(now);
  const day = load()[date] ?? empty(date);
  const pct = (good: number, all: number) => Math.round((good / all) * 100);
  return {
    date, words: day.words, verses: day.verses.length,
    accuracy: day.words ? pct(day.correct, day.words) : null,
    rules: Object.fromEntries(RULE_FAMILIES.map((r) => {
      const t = day.rules[r];
      return [r, t.o >= MIN_CHANCES ? pct(Math.max(0, t.o - t.e), t.o) : null];
    })) as Record<RuleFamily, number | null>,
  };
}

const listeners = new Set<() => void>();
/** Re-render when today's score changes (also across tabs). */
export function onTajweedChange(listener: () => void): () => void {
  listeners.add(listener);
  const storage = (e: StorageEvent) => { if (e.key === KEY) listener(); };
  if (typeof window !== "undefined") window.addEventListener("storage", storage);
  return () => { listeners.delete(listener); if (typeof window !== "undefined") window.removeEventListener("storage", storage); };
}
