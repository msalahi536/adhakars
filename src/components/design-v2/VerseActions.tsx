import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Bookmark, BookmarkCheck, Copy, ExternalLink, Flag, Highlighter, Mic, Play, Repeat, ScrollText, Star } from "lucide-react";
import { AYAH_MARK_COLORS, readAyahMarks, setAyahMark, type AyahMarkColor } from "@/lib/ayah-marks";
import { DvSheet } from "./ReaderChrome";
import { getTafsir, preferredTafsirBook, saveTafsirProgress, TAFSIR_BOOKS } from "@/lib/tafsir";
import { hadithForAyah, sunnahLink, type AyahHadith } from "@/lib/ayah-hadith";

/** "Report an error in this text": an email to the team with the exact source and ayah filled in. */
const CONTACT_EMAIL = "msalahi536@gmail.com";
export function ReportTextError({ what, verse }: { what: string; verse: string }) {
  const subject = `Possible error: ${what} on ${verse}`;
  const body = `Assalamu alaikum,\n\nI think there may be an error in ${what} for ayah ${verse}.\n\nWhat looks wrong:\n\nWhat I expected (and the source, if you know it):\n\n`;
  return <a className="dv-report-error" href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}><Flag size={13}/>Report an error in this text</a>;
}

export type VerseAnchor = { top: number; bottom: number; left: number; right: number };

export interface VerseActionHandlers {
  play: () => void;
  repeat: () => void;
  recite: () => void;
  tafsir: () => void;
  hadith: () => void;
  mark: () => void;
  bookmark: () => void;
  review: () => void;
  copy: () => void;
}

/** Long-press bar: a slim pill that opens sideways across the ayah, just above it (below it when
 *  the ayah sits under the header). It grows out from the pressed point and fades in. */
export function DvVerseBar({ verse, anchor, at, bookmarked, reviewing, repeating, marked = false, actions, close }: {
  verse: string; anchor: VerseAnchor; at: number; bookmarked: boolean; reviewing: boolean; repeating: boolean; marked?: boolean;
  actions: VerseActionHandlers; close: () => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean; caret: number } | null>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth;
    const headerSafe = (document.querySelector(".dv-reader-header")?.getBoundingClientRect().bottom ?? 60) + 6;
    const below = anchor.top - h - 10 < headerSafe;
    const x = Math.min(Math.max(12, at - w / 2), vw - w - 12);
    setPos({ x, y: below ? anchor.bottom + 10 : anchor.top - h - 10, below, caret: Math.min(Math.max(18, at - x), w - 18) });
  }, [anchor, at]);
  useEffect(() => {
    const away = (e: Event) => { if (!bar.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    // next tick, so the release of the long press doesn't close it straight away
    const t = setTimeout(() => { document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", key); window.addEventListener("scroll", close, true); }, 0);
    return () => { clearTimeout(t); document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", key); window.removeEventListener("scroll", close, true); };
  }, [close]);
  const item = (label: string, icon: ReactNode, run: () => void, on = false) =>
    <button type="button" role="menuitem" className={on ? "is-on" : ""} aria-pressed={on || undefined} onClick={() => { run(); }}>{icon}<span>{label}</span></button>;
  return <div ref={bar} role="menu" aria-label={`Ayah ${verse}`} className={`dv-verse-bar ${pos?.below ? "is-below" : ""} ${pos ? "is-open" : ""}`}
    style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999, ["--caret" as string]: `${pos?.caret ?? 0}px` }}>
    {item("Play", <Play size={18} strokeWidth={1.6}/>, actions.play)}
    {item("Repeat", <Repeat size={18} strokeWidth={1.6}/>, actions.repeat, repeating)}
    {item("Recite", <Mic size={18} strokeWidth={1.6}/>, actions.recite)}
    {item("Tafsir", <BookOpen size={18} strokeWidth={1.6}/>, actions.tafsir)}
    {item("Hadith", <ScrollText size={18} strokeWidth={1.6}/>, actions.hadith)}
    {item("Mark", <Highlighter size={18} strokeWidth={1.6}/>, actions.mark, marked)}
    {item(bookmarked ? "Saved" : "Save", bookmarked ? <BookmarkCheck size={18} strokeWidth={1.6}/> : <Bookmark size={18} strokeWidth={1.6}/>, actions.bookmark, bookmarked)}
    {item("Review", <Star size={18} strokeWidth={1.6}/>, actions.review, reviewing)}
    {item("Copy", <Copy size={18} strokeWidth={1.6}/>, actions.copy)}
  </div>;
}

const TAFSIR_CHOICES = [169, 817, 91, 16];

/** Tafsir for one ayah, read live from Quran.com (nothing stored in the app beyond the HTTP cache). */
export function DvTafsirSheet({ verse, title, translation, close }: { verse: string; title: string; translation?: string; close: () => void }) {
  const [book, setBook] = useState(() => { const b = preferredTafsirBook(); return TAFSIR_CHOICES.includes(b) ? b : 169; });
  const [html, setHtml] = useState<string | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true; setHtml(null); setFailed(false);
    getTafsir(book, verse).then(t => { if (live) { setHtml(t); saveTafsirProgress({ book, key: verse }); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [book, verse]);
  const info = TAFSIR_BOOKS.find(b => b.id === book);
  return <DvSheet title={`${title} · ${verse}`} close={close} className="dv-tafsir">
    {translation && <p className="dv-tafsir-translation" dangerouslySetInnerHTML={{ __html: translation.replace(/<sup[\s\S]*?<\/sup>/gi, "") }}/>}
    <div className="dv-tafsir-books" role="tablist" aria-label="Tafsir">
      {TAFSIR_CHOICES.map(id => { const b = TAFSIR_BOOKS.find(x => x.id === id)!; return <button key={id} type="button" role="tab" aria-selected={id === book} onClick={() => setBook(id)}>{b.name.replace(/^Tafsir /, "").replace(/ \(Abridged\)/, "")}{b.lang !== "English" ? ` · ${b.lang}` : ""}</button>; })}
    </div>
    <div className={`dv-tafsir-text ${info?.rtl ? "is-rtl" : ""}`} dir={info?.rtl ? "rtl" : "ltr"} lang={info?.rtl ? "ar" : "en"}>
      {failed ? <p className="dv-tafsir-note">Couldn’t load this tafsir. Check your connection and try again.</p>
        : html === null ? <p className="dv-tafsir-note">Loading…</p>
        : html ? <div dangerouslySetInnerHTML={{ __html: html }}/> : <p className="dv-tafsir-note">This tafsir has no note for this ayah; it may be covered with the ayat around it.</p>}
    </div>
    <ReportTextError what={info?.name ?? "this tafsir"} verse={verse}/>
  </DvSheet>;
}

/** Hadith that mention or explain one ayah (sunnah.com collections, through Quran Foundation). */
export function DvHadithSheet({ verse, title, close }: { verse: string; title: string; close: () => void }) {
  const [items, setItems] = useState<AyahHadith[] | null>(null), [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1), [more, setMore] = useState(false), [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => {
    let live = true; setItems(null); setFailed(false); setPage(1);
    hadithForAyah(verse, 1).then(r => { if (live) { setItems(r.items); setMore(r.hasMore); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [verse]);
  const loadMore = () => {
    setLoadingMore(true);
    hadithForAyah(verse, page + 1).then(r => { setItems(x => [...(x ?? []), ...r.items]); setMore(r.hasMore); setPage(p => p + 1); })
      .catch(() => setMore(false)).finally(() => setLoadingMore(false));
  };
  return <DvSheet title={`${title} · ${verse}`} close={close} className="dv-tafsir dv-hadith">
    <div className="dv-tafsir-text">
      {failed ? <p className="dv-tafsir-note">Couldn’t load hadith. Check your connection and try again.</p>
        : items === null ? <p className="dv-tafsir-note">Loading…</p>
        : !items.length ? <p className="dv-tafsir-note">No hadith are linked to this ayah yet.</p>
        : <>{items.map(h => { const link = sunnahLink(h); return <article key={h.urn} className="dv-hadith-item">
            <header><strong>{h.name}{h.number ? ` ${h.number}` : ""}</strong>{!!h.english?.grades.length && <em>{h.english.grades.join(" · ")}</em>}</header>
            {h.english?.chapter && <small>{h.english.chapter}</small>}
            {h.arabic && <div className="dv-hadith-ar" dir="rtl" lang="ar" dangerouslySetInnerHTML={{ __html: h.arabic.body }}/>}
            {h.english && <div dangerouslySetInnerHTML={{ __html: h.english.body }}/>}
            {link && <a href={link} target="_blank" rel="noopener noreferrer">sunnah.com <ExternalLink size={12}/></a>}
          </article>; })}
          {more && <button type="button" className="dv-hadith-more" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading…" : "More hadith"}</button>}
          <p className="dv-hadith-credit">From sunnah.com, through Quran Foundation.</p></>}
    </div>
    {!!items?.length && <ReportTextError what="the hadith shown" verse={verse}/>}
  </DvSheet>;
}

/** Highlight an ayah in a color and keep a note on it (device only). */
export function DvAyahMarkSheet({ verse, title, close }: { verse: string; title: string; close: () => void }) {
  const start = readAyahMarks()[verse];
  const [color, setColor] = useState<AyahMarkColor | null>(start?.color ?? null);
  const [note, setNote] = useState(start?.note ?? "");
  const save = () => { setAyahMark(verse, { color, note }); close(); };
  const remove = () => { setAyahMark(verse, { color: null, note: null }); close(); };
  return <DvSheet title={`${title} · ${verse}`} close={close} className="dv-mark-sheet">
    <h3>Highlight</h3>
    <div className="dv-mark-colors" role="radiogroup" aria-label="Highlight color">
      <button type="button" role="radio" aria-checked={color === null} className={`dv-mark-none ${color === null ? "is-on" : ""}`} onClick={() => setColor(null)}>None</button>
      {AYAH_MARK_COLORS.map(c => <button type="button" role="radio" aria-checked={color === c} aria-label={c} key={c} className={`dv-mark-swatch dv-hl-${c} ${color === c ? "is-on" : ""}`} onClick={() => setColor(c)}/>)}
    </div>
    <h3>Note</h3>
    <textarea className="dv-mark-note" rows={4} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} placeholder="A reminder, a meaning, where you keep slipping…"/>
    <div className="dv-summary-actions">
      {start ? <button type="button" className="dv-outline" onClick={remove}>Remove</button> : <button type="button" className="dv-outline" onClick={close}>Cancel</button>}
      <button type="button" className="dv-primary" onClick={save}>Save</button>
    </div>
  </DvSheet>;
}
