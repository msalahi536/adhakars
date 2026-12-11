/* New-design (dark) home screens for the Hadith and Tafsir libraries. Presentation only: the routes own
   search state, navigation and data; deeper views (lists, chapters, readers) keep their existing screens. */
import type { ComponentType, FormEvent, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bookmark, BookOpen, ChevronDown, ChevronLeft, ChevronRight, Clock, Globe, HandHeart, Heart, HeartPulse, Hourglass,
  Library, Moon, Search, SlidersHorizontal, Sparkles, Users, Wallet, HandHelping, Mountain, PlayCircle,
  BedDouble, Car, X, Cloud, CloudRain, Compass, Flame, House, Shield, Sun, Sunrise, Wheat,
} from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import "./library.css";

export function LibraryTop({ right }: { right?: ReactNode }) {
  return <div className="nl-top">
    <Link to="/app/more" className="nl-circle" aria-label="Back to More"><ChevronLeft/></Link>
    {right}
  </div>;
}

/** A small leather book drawn in CSS: tone picks the leather, the gold border and medallion are fixed. */
export function BookCover({ tone = "green" }: { tone?: "green" | "navy" | "maroon" }) {
  return <span className={`nl-book nl-book-${tone}`} aria-hidden="true"><i/></span>;
}

const TONES = ["green", "navy", "maroon"] as const;
export const bookTone = (i: number) => TONES[i % TONES.length];

/* ---------------- Hadith ---------------- */

export const HADITH_TOPICS = [
  { label: "Faith", term: "Iman", q: "faith", Icon: Moon },
  { label: "Character", term: "Akhlaq", q: "character", Icon: HandHeart },
  { label: "Worship", term: "Ibadah", q: "worship", Icon: Sparkles },
  { label: "Prayer", term: "Salah", q: "prayer", Icon: HandHelping },
  { label: "The Heart", term: "Tazkiyah", q: "heart", Icon: Heart },
  { label: "Family", term: "Usrah", q: "family", Icon: Users },
  { label: "Wealth", term: "Mal", q: "wealth", Icon: Wallet },
  { label: "Health", term: "Sihhah", q: "sick", Icon: HeartPulse },
  { label: "Patience", term: "Sabr", q: "patience", Icon: Mountain },
  { label: "Knowledge", term: "'Ilm", q: "knowledge", Icon: BookOpen },
  { label: "Hereafter", term: "Akhirah", q: "Hereafter", Icon: Hourglass },
  { label: "Manners", term: "Adab", q: "manners", Icon: Users },
] as const;

type HadithBook = { bookName: string; bookSlug: string; hadiths_count: number };
const shortBook = (name: string) => name.replace(/^(Sahih|Sunan|Jami'?|Jami`)\s+/i, "").replace(/^(al-|an-|at-|as-)/i, "").replace(/^Imam\s+/i, "");

export function NewHadithHome({ text, setText, onSubmit, books, savedCount, recentCount }: {
  text: string; setText: (v: string) => void; onSubmit: (e: FormEvent) => void;
  books?: HadithBook[]; savedCount: number; recentCount: number;
}) {
  return <><HomeSky tone="quran"/><main className="new-library" data-testid="new-hadith">
    <LibraryTop right={<Link to="/app/hadith" search={{ saved: 1 }} className="nl-circle" aria-label="Saved hadith"><Bookmark/></Link>}/>
    <h1 className="nl-title">Hadith Library</h1>
    <p className="nl-subtitle">40,000+ authentic narrations</p>
    <form className="nl-search" onSubmit={onSubmit}><Search/><input value={text} onChange={e => setText(e.target.value)} enterKeyHint="search" placeholder="Search hadith, topics, or narrators" aria-label="Search hadith"/></form>
    <div className="nl-pair">
      <Link to="/app/hadith" search={{ saved: 1 }} className="nl-card nl-quick"><Bookmark/><span><strong>Saved</strong><small>{savedCount} hadith</small></span><ChevronRight className="nl-chev"/></Link>
      <Link to="/app/hadith" search={{ saved: 2 }} className="nl-card nl-quick"><Clock/><span><strong>Recent</strong><small>{recentCount} hadith</small></span><ChevronRight className="nl-chev"/></Link>
    </div>
    <h2 className="nl-section">Browse by topic</h2>
    <div className="nl-topics">
      {HADITH_TOPICS.map(({ label, term, q, Icon }) =>
        <Link key={q} to="/app/hadith" search={{ q, topic: label }} className="nl-card nl-topic"><Icon/><span><strong>{label}</strong><small>{term}</small></span></Link>)}
    </div>
    <h2 className="nl-section">Collections</h2>
    <div className="nl-shelf">
      {(books ?? []).map((b, i) =>
        <Link key={b.bookSlug} to="/app/hadith" search={{ book: b.bookSlug }} className="nl-shelf-book"><BookCover tone={i % 2 ? "navy" : "green"}/><span>{shortBook(b.bookName)}</span></Link>)}
    </div>
  </main></>;
}

/* ---------------- Tafsir ---------------- */

type TafsirBookLite = { id: number; name: string; author?: string; lang: string };
const LANGS = ["English", "Arabic", "Urdu", "Bengali", "Russian", "Kurdish"];

export function NewTafsirHome({ text, setText, books, featured, bookmarks, historyCount, resume, onLanguage }: {
  text: string; setText: (v: string) => void;
  books: TafsirBookLite[]; featured: TafsirBookLite[]; bookmarks: number; historyCount: number;
  resume: { book: number; s: number; v: string; label: string } | null;
  onLanguage: (lang: string) => void;
}) {
  const term = text.trim().toLowerCase();
  const hits = term ? books.filter(b => `${b.name} ${b.author ?? ""} ${b.lang}`.toLowerCase().includes(term)) : null;
  const langCount = (l: string) => books.filter(b => b.lang === l).length;
  return <><HomeSky tone="quran"/><main className="new-library" data-testid="new-tafsir">
    <LibraryTop right={<label className="nl-lang"><Globe/><span>Language</span><ChevronDown/>
      <select aria-label="Browse tafsir by language" value="" onChange={e => e.target.value && onLanguage(e.target.value)}>
        <option value="">Language</option>{LANGS.map(l => <option key={l} value={l}>{l} ({langCount(l)})</option>)}
      </select></label>}/>
    <h1 className="nl-title">Tafsir Library</h1>
    <p className="nl-subtitle">Explore trusted tafsir works in multiple languages.</p>
    <div className="nl-search"><Search/><input value={text} onChange={e => setText(e.target.value)} placeholder="Search tafsir, scholars, or topics…" aria-label="Search tafsir"/></div>
    {hits ? <div className="nl-card nl-list">{hits.length ? hits.map(b => <FeaturedRow key={b.id} b={b} plain/>) : <p className="nl-empty">No tafsir matches “{text.trim()}”.</p>}</div> : <>
    <div className="nl-quad">
      <Link to="/app/tafsir" search={{ list: "bookmarks" }} className="nl-card nl-mini"><Bookmark/><strong>Bookmarks</strong><small>{bookmarks} saved</small></Link>
      <Link to="/app/tafsir" search={{ list: "history" }} className="nl-card nl-mini"><Clock/><strong>History</strong><small>{historyCount ? "Recently read" : "Nothing yet"}</small></Link>
      {resume
        ? <Link to="/app/tafsir" search={{ book: resume.book, v: resume.v }} className="nl-card nl-mini"><PlayCircle/><strong>Continue</strong><small>{resume.label}</small></Link>
        : <Link to="/app/tafsir" search={{ book: featured[0]?.id }} className="nl-card nl-mini"><PlayCircle/><strong>Start</strong><small>Ibn Kathir</small></Link>}
      <Link to="/app/tafsir" search={{ list: "all" }} className="nl-card nl-mini"><Library/><strong>All Books</strong><small>{books.length} tafsir</small></Link>
    </div>
    <h2 className="nl-section">Featured Tafsir</h2>
    <div className="nl-featured">{featured.map((b, i) => <FeaturedRow key={b.id} b={b} tone={i === 1 ? "navy" : "green"}/>)}</div>
    <h2 className="nl-section nl-section-row">All tafsir ({books.length})<Link to="/app/tafsir" search={{ list: "all" }} aria-label="All tafsir"><SlidersHorizontal/></Link></h2>
    <div className="nl-shelf">
      {books.map((b, i) => <Link key={b.id} to="/app/tafsir" search={{ book: b.id }} className="nl-shelf-book nl-shelf-tile"><BookCover tone={bookTone(i)}/><span>{b.name.replace(/^Tafsir\s+/i, "").replace(/\s*\(.*\)$/, "")}</span></Link>)}
    </div></>}
  </main></>;
}

function FeaturedRow({ b, tone = "green", plain }: { b: TafsirBookLite; tone?: "green" | "navy" | "maroon"; plain?: boolean }) {
  return <Link to="/app/tafsir" search={{ book: b.id }} className={plain ? "nl-feature is-plain" : "nl-card nl-feature"}>
    <BookCover tone={tone}/>
    <span className="nl-feature-copy"><strong>{b.name}</strong><small>{b.author ?? "Classical commentary"}</small>
      <span className="nl-pills"><em><BookOpen/>Complete</em><em><Globe/>{b.lang}</em></span></span>
    <ChevronRight className="nl-chev"/>
  </Link>;
}

/* ---------------- Duas ---------------- */

/** Praying hands (no lucide equivalent), drawn in the same 2px line style. */
function PrayingHands(props: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={props.className} aria-hidden="true">
    <path d="M12 4.5c-.9 0-1.6.7-1.6 1.6v6.2l-2.8 3.1a2.2 2.2 0 0 0-.3 2.4L8.6 20H12"/>
    <path d="M12 4.5c.9 0 1.6.7 1.6 1.6v6.2l2.8 3.1a2.2 2.2 0 0 1 .3 2.4L15.4 20H12"/>
    <path d="M12 4.5V20M5.5 10.5 4 12M18.5 10.5 20 12"/>
  </svg>;
}

export const DUA_FEELINGS = [
  { label: "Anxious", Icon: Cloud },
  { label: "Grateful", Icon: Sun },
  { label: "Sad", Icon: CloudRain },
  { label: "Lost", Icon: Compass },
  { label: "Angry", Icon: Flame },
  { label: "Hopeful", Icon: Sunrise },
] as const;

/** Topic tiles open a library category, or a search where the library has no category of its own. */
export const DUA_TOPICS: { label: string; Icon: ComponentType<{ className?: string }>; cat?: string; q?: string }[] = [
  { label: "Prayer", Icon: PrayingHands, cat: "Prayer & worship" },
  { label: "Daily life", Icon: House, cat: "Daily life & home" },
  { label: "Travel", Icon: Car, q: "travel" },
  { label: "Health", Icon: HeartPulse, cat: "Health, illness & pain" },
  { label: "Family", Icon: Users, cat: "Family, marriage & children" },
  { label: "Sustenance", Icon: Wheat, cat: "Debt, work & provision" },
  { label: "Protection", Icon: Shield, cat: "Fear, enemies & protection" },
  { label: "Forgiveness", Icon: HandHeart, cat: "Sin, repentance & doubt" },
  { label: "Sleep", Icon: BedDouble, q: "sleep" },
];

export function NewDuaHome({ q, setQ, onFeeling, onTopic, onSaved, results }: {
  q: string; setQ: (v: string) => void; onFeeling: (label: string) => void; results?: ReactNode;
  onTopic: (t: (typeof DUA_TOPICS)[number]) => void; onSaved: () => void;
}) {
  return <><HomeSky tone="quran"/><main className="new-library nl-duas" data-testid="new-duas">
    <LibraryTop/>
    <div className="nl-title-row">
      <h1 className="nl-title">Dua Library</h1>
      <button type="button" className="nl-saved" onClick={onSaved}><Bookmark/>Saved</button>
    </div>
    <p className="nl-subtitle">Authentic duas for every moment</p>
    <label className="nl-search"><Search/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search duas, topics, or situations…" aria-label="Search for a dua"/>
      {q && <button type="button" className="nl-clear" onClick={() => setQ("")} aria-label="Clear search"><X/></button>}</label>
    {results ?? <>
    <h2 className="nl-section nl-feel-title">What are you feeling?</h2>
    <div className="nl-feelings">
      {DUA_FEELINGS.map(({ label, Icon }) => <button type="button" key={label} className="nl-card nl-feel" onClick={() => onFeeling(label)}><Icon/>{label}</button>)}
    </div>
    <h2 className="nl-section nl-topic-title">Browse by topic</h2>
    <div className="nl-dua-topics">
      {DUA_TOPICS.map(t => <button type="button" key={t.label} className="nl-card nl-dua-topic" onClick={() => onTopic(t)}><t.Icon/><span>{t.label}</span></button>)}
    </div></>}
  </main></>;
}
