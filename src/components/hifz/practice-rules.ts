import { slotsForDay, type DayTimes } from "@/lib/prayer-times";
import type { HifzState } from "@/lib/hifz";
import type { SessionItem } from "@/lib/hifz/program";
import type { RecitePage, ReciteWord } from "@/lib/recite/model";
export type SleepPreview = {page:number;fromLine:number;lines:number;forDate:string;previewedOn:string};
export const SLEEP_PREVIEW_KEY="hifzSleepPreview:v1";
export function sleepWindow(now:Date,today:DayTimes|null,yesterday:DayTimes|null):"night"|"morning"|null {
  const slots=today?slotsForDay(today):[];
  const fajr=slots.find((s)=>s.id==="fajr")?.at;
  const isha=slots.find((s)=>s.id==="isha")?.at;
  const previousIsha=yesterday?slotsForDay(yesterday).find((s)=>s.id==="isha")?.at:undefined;
  if(isha && now>=isha) return "night";
  if(fajr && now<fajr && previousIsha && now>=previousIsha) return "night";
  if(fajr && now>=fajr && (!isha || now<isha)) return "morning";
  return null;
}
export function reviewItems(state:HifzState,pages:number[]):SessionItem[] {
  return [...new Set(pages)].flatMap((page)=>{
    const stage=state.pages[page]?.stage;
    return stage==="sabqi"||stage==="manzil"?[{kind:"review" as const,page,stage}]:[];
  });
}
export function previewWords(page:RecitePage,preview:Pick<SleepPreview,"fromLine"|"lines">):ReciteWord[] {
  return page.verses.flatMap((v)=>v.words).filter((w)=>!w.end && w.line>preview.fromLine && w.line<=Math.min(15,preview.fromLine+preview.lines));
}
export function rangesForWords(words:ReciteWord[]) {
  const ranges:{sura:number;first:number;last:number}[]=[];
  for(const w of words){const [sura,aya]=w.verse.split(":").map(Number); const prev=ranges[ranges.length-1];
    if(prev?.sura===sura)prev.last=Math.max(prev.last,aya);else ranges.push({sura,first:aya,last:aya});}
  return ranges;
}
export function positionPages(pages:RecitePage[]) {
  return pages.map((page)=>({page:page.page,verses:page.verses.map((v)=>({key:v.key,words:v.words.filter((w)=>!w.end).map((w)=>w.text)})),
    startLines:Object.fromEntries(page.verses.flatMap((v)=>{
      const word=v.words.find((w)=>!w.end && w.position===1);
      return word?[[v.key,word.line]]:[];
    }))}));
}
export function completedStudyDates(state: Pick<HifzState, "dayLog">) {
  return Object.entries(state.dayLog).filter(([, log]) => log.newLines > 0 || log.reviews > 0).map(([date]) => date).sort();
}

// ---- Line order quiz: a few lines of a memorized page, shuffled, tapped back into order ----
export type OrderLine = { line: number; text: string };
/** The page's text lines, in mushaf order. Ayah-number markers are left out so they can't give the order away. */
export function pageTextLines(page: RecitePage): OrderLine[] {
  const byLine = new Map<number, string[]>();
  for (const v of page.verses) for (const w of v.words) {
    if (w.end || w.page !== page.page) continue;
    const list = byLine.get(w.line);
    const text = w.text || w.qpc || "";
    if (list) list.push(text); else byLine.set(w.line, [text]);
  }
  return [...byLine.entries()].sort((a, b) => a[0] - b[0]).map(([line, words]) => ({ line, text: words.join(" ") }));
}
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}
export type OrderRound = { page: number; answer: OrderLine[]; shuffled: OrderLine[] };
/** One round: `size` consecutive lines from the page, shuffled (never left in order). Same seed, same round. */
export function orderRound(page: RecitePage, seed: string, size = 4): OrderRound | null {
  const lines = pageTextLines(page);
  const n = Math.min(size, lines.length);
  if (n < 2) return null;
  const rand = seeded(`${seed}:${page.page}`);
  const start = Math.floor(rand() * (lines.length - n + 1));
  const answer = lines.slice(start, start + n);
  const shuffled = [...answer];
  for (let tries = 0; tries < 8 && shuffled.every((l, i) => l.line === answer[i].line); tries++) {
    for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
  }
  if (shuffled.every((l, i) => l.line === answer[i].line)) shuffled.reverse();
  return { page: page.page, answer, shuffled };
}
/** Which placed lines sit in the right spot. */
export function orderMarks(placed: number[], answer: OrderLine[]): boolean[] {
  return answer.map((l, i) => placed[i] === l.line);
}

/** Custom test: up to `count` pages picked from a page range, spread across it (same seed, same pick). */
export function rangePages(from: number, to: number, count: number, seed: string): number[] {
  const lo = Math.max(1, Math.min(from, to)), hi = Math.min(604, Math.max(from, to));
  const all = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  if (all.length <= count) return all;
  const rand = seeded(seed);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [all[i], all[j]] = [all[j]!, all[i]!]; }
  return all.slice(0, count).sort((a, b) => a - b);
}
