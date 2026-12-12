import type { Marks, RecitePage, ReciteWord } from "@/lib/recite/model";
export const LAYOUTS = ["Mushaf text", "Framed mushaf", "Translation"] as const;
export type ReaderLayout = typeof LAYOUTS[number];
export type ReaderPaging = "scroll" | "swipe";
export function swipeDestination(page: number, dx: number, dy: number): number {
  if (Math.abs(dx) < 65 || Math.abs(dx) <= Math.abs(dy) * 1.3) return page;
  return Math.max(1, Math.min(604, page + (dx > 0 ? 1 : -1)));
}
export function recitedWord(status: string | undefined) { return status === "correct" || status === "unsure"; }
export function hiddenWordVisible(status: string | undefined, manual = false) {
  return manual || status === "in_progress" || recitedWord(status) || status === "wrong" || status === "skipped";
}
export function recitationReadingWord(words: ReciteWord[], marks: Marks): ReciteWord | undefined {
  const text = words.filter(w => !w.end);
  return text.find(w => marks[w.key] === "in_progress") ?? [...text].reverse().find(w => ["correct", "unsure", "wrong", "skipped"].includes(marks[w.key]));
}
export function topReadingWord(words: {key:string;top:number;bottom:number}[], top:number, bottom:number) {
  return words.filter(w => w.bottom > top && w.top < bottom).sort((a,b) => a.top-b.top)[0]?.key;
}
export function mushafRows(page: RecitePage) {
  const words = page.verses.flatMap(v => v.words);
  const rows = Array.from({length:Math.max(15, ...words.map(w => w.line))}, (_,i) => ({line:i+1, words:words.filter(w => w.line===i+1), chapter:0, basmala:false}));
  for (const verse of page.verses) {
    if (verse.number !== 1 || !verse.words.some(w => w.position === 1)) continue;
    const firstLine = Math.min(...verse.words.map(w => w.line));
    const title = rows.find(r => r.line === firstLine-(verse.chapter===9?1:2));
    if (title && !title.words.length) title.chapter = verse.chapter;
    const basmala = rows.find(r => r.line === firstLine-1);
    if (verse.chapter!==1 && verse.chapter!==9 && basmala && !basmala.words.length && !basmala.chapter) basmala.basmala = true;
  }
  return rows;
}
export function normalizeSurahSearch(value:string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "")
    .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
    .replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x6f0))
    .trim().replace(/^سوره\s*/,"").replace(/^ال/,"").replace(/^al[\s-]+/,"").replace(/[\s'-]/g,"");
}
export function matchesSurahSearch(chapter:{id:number;name_simple:string;name_arabic:string;name_complex?:string}, query:string) {
  const q=normalizeSurahSearch(query);
  if (!q) return true;
  if (/^\d+$/.test(q)) return chapter.id===Number(q);
  return [chapter.name_simple,chapter.name_arabic,chapter.name_complex??""].some(name=>normalizeSurahSearch(name).includes(q));
}
export function visiblePageNumber(pages: {page:number;top:number;bottom:number}[], top:number, bottom:number) {
  return pages.map(p=>({...p,visible:Math.max(0,Math.min(p.bottom,bottom)-Math.max(p.top,top))}))
    .filter(p=>p.visible>0).sort((a,b)=>b.visible-a.visible||a.page-b.page)[0]?.page;
}
/** Is a good part (a fifth of the screen or more) of this page on screen? */
export function pageInView(pages: {page:number;top:number;bottom:number}[], page:number, top:number, bottom:number) {
  const p = pages.find(x => x.page === page);
  return !!p && Math.min(p.bottom,bottom)-Math.max(p.top,top) >= (bottom-top)/5;
}
/** What a mic session covers: the page on screen, and the end of the page above when that is on
 *  screen too (the reciter starts at the top of what they see: Al-Masad above Al-Ikhlas). */
export function micRanges(page: RecitePage, above?: RecitePage) {
  return above ? [...sessionRanges(above), ...pageRanges(page)] : sessionRanges(page);
}
export function passageContains(page:RecitePage, location:{sura:number;aya:number;word?:number}) {
  return page.verses.some(v=>v.chapter===location.sura&&v.number===location.aya&&(location.word===undefined||v.words.some(w=>!w.end&&w.position===location.word)));
}
/** What a page's AI listens for when the reader moves on to it mid-recitation: the page, plus the page the
 *  reciter came from when it is next to it - they are usually still finishing its last ayah when the page
 *  turns (Laiba, Al-Fajr: 89:22 said on the next page was placed at 90:12 and the session lost its way). */
export function continueRanges(page: RecitePage, from?: RecitePage) {
  if (!from || Math.abs(from.page - page.page) !== 1) return pageRanges(page);
  const [a, b] = from.page < page.page ? [from, page] : [page, from];
  return [...pageRanges(a), ...pageRanges(b)];
}
export function pageRanges(page: RecitePage) {
  return [...new Set(page.verses.map(v=>v.chapter))].map(sura=>{
    const ayat=page.verses.filter(v=>v.chapter===sura).map(v=>v.number);
    return {sura,first:Math.min(...ayat),last:Math.max(...ayat)};
  });
}
/** The ayat a recitation listens for when the mic is started on this page: the page, plus the opening
 *  ayat of its first surah when that surah began at the foot of the page before (Ash-Sharh 1-2 sit at
 *  the bottom of page 596, so a reciter on 597 who starts "alam nashrah" is heard from ayah 1). */
export function sessionRanges(page: RecitePage) {
  const r = pageRanges(page);
  const f = r[0];
  return f && f.first > 1 && f.first <= 10 ? [{ sura: f.sura, first: 1, last: f.first - 1 }, ...r] : r;
}
export function nextLayout(layout: ReaderLayout): ReaderLayout { return LAYOUTS[(LAYOUTS.indexOf(layout)+1)%3]; }
export function completedReading(verse: number, total: number) { return total>0 && verse>=total; }
export function adjacentPage(current: number, destination: number) {return destination===current+1 && destination<=604;}
export function currentRecitationWord(words: ReciteWord[], marks: Marks, active: boolean): string | undefined {
  // only the word actually being said: during a breath (between words, or after an ayah) nothing is
  // current, so the cursor never runs ahead of the reciter
  if (!active) return;
  return words.filter(w => !w.end).find(w => marks[w.key] === "in_progress")?.key;
}
/** Two-page spread (iPad / wide landscape), like an open mushaf: the odd page on the right, the next on the left. */
export function spreadStart(page: number): number { return Math.min(603, page % 2 ? page : page - 1); }
export function spreadPages(page: number): number[] { const s = spreadStart(page); return s + 1 <= 604 ? [s, s + 1] : [s]; }
/** A swipe on a spread turns a whole spread (two pages). */
export function spreadSwipeDestination(page: number, dx: number, dy: number): number {
  const s = spreadStart(page), one = swipeDestination(s, dx, dy);
  return one === s ? page : Math.max(1, Math.min(603, s + (one > s ? 2 : -2)));
}
