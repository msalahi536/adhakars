import "./sheets";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, CheckCheck, ChevronDown, FileAudio, ChevronLeft, ChevronRight, Eye, EyeOff, ListChecks, Mic, Pause, Play, Repeat, Users, Volume2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { findReciter, reciterName, reciterPhoto } from "@/lib/quran";
import { localReciterPhoto } from "@/lib/reciter-photos";
import type { CheckResult, TajweedHint } from "@/lib/hifz-ai";
import { mistakeRows } from "@/lib/hifz-ai/word-clip";
import { mistakeCount } from "@/components/recite/ai-feedback";
import { useMistakes } from "@/lib/recite/use-mistakes";
import { clearMistakes, dismissMistakes } from "@/lib/recite/mistake-log";
import { noteFalsePositive } from "@/lib/recite/false-positives";
import type { Chapter } from "@/lib/quran";
import type { CheckingLevel, ReaderPreferences } from "@/components/quran-v2/ReaderSheets";
import { mistakeExplanation } from "@/components/quran-v2/ReaderSheets";
import { ayatRangeLabel, DV_MUSHAF_STYLES, DV_MUSHAF_THEMES, judgedAyat, plural, sessionAccuracy, STUCK_CHOICES, withoutDismissed, type DvMushafStyle, type DvMushafTheme } from "./reader-v2-rules";
import "./reader-v2.css";
import { useQuery } from "@tanstack/react-query";
import { recitePageOptions } from "@/lib/recite/data";
import { mushafRows } from "@/components/quran-v2/reader-rules";
import { SurahBanner } from "@/components/quran-v2/SurahBanner";
import { AI_DISCLAIMER } from "@/lib/hifz-ai/notices";
import { triggerHaptic, triggerTick } from "@/lib/theme";

export function DvSheet({ title, close, children, className = "" }: { title: string; close: () => void; children: ReactNode; className?: string }) {
  return <Dialog open onOpenChange={v => { if (!v) close(); }}>
    <DialogContent className={`q2-sheet dv-sheet ${className}`} onOpenAutoFocus={e => e.preventDefault()}>
      <span className="dv-sheet-grabber" aria-hidden="true"/>
      <DialogTitle className="dv-sheet-title">{title}</DialogTitle>
      <DialogDescription className="sr-only">{title}</DialogDescription>
      {children}
    </DialogContent>
  </Dialog>;
}

/** Tapping "Juz · Page" opens Go to (surah, juz, page, bookmarks); the bar keeps its slots for reciting tools. */
export function DvReaderHeader({ name, juz, page, back, goTo }: { name: string; juz: number; page: number; back: () => void; goTo: () => void }) {
  return <header className="dv-reader-header">
    <button type="button" className="dv-reader-back" aria-label="Back to Quran" onClick={back}><ChevronLeft size={20} strokeWidth={1.8}/><span>{name}</span></button>
    <button type="button" className="dv-reader-location" aria-label={`Juz ${juz}, page ${page}. Go to surah, juz or page`} onClick={goTo}>Juz {juz} · Page {page}<ChevronDown size={14} strokeWidth={1.8} aria-hidden="true"/></button>
  </header>;
}

export function DvScoreChip({ result }: { result: CheckResult | null }) {
  const value = sessionAccuracy(result?.words);
  if (value === null) return null;
  return <div className="dv-score-chip" role="status" aria-label={`Session accuracy ${value}%`}><i aria-hidden="true"/>{value}%</div>;
}

export function DvReaderBar({ options, play, playing, mistakes, hidden, eye, mic, longPress, active, disabled, stream }: {
  options: () => void; play: () => void; playing: boolean; mistakes: () => void; hidden: boolean; eye: () => void;
  mic: () => void; longPress: () => void; active: boolean; disabled: boolean; stream: MediaStream | null;
}) {
  const { total } = useMistakes();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), fired = useRef(false);
  const cancel = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => cancel, []);
  // Laid out exactly like the app's dock: a glass pill of four labelled tabs and the round mic beside it.
  return <nav className={`dv-reader-bar dv-dock ${active ? "is-reciting" : ""}`} aria-label="Reader actions">
    <div className="dv-reader-glass">
      <button type="button" aria-label={total ? `Mistakes, ${total} to fix` : "Mistakes"} onClick={() => { void triggerTick(); mistakes(); }}><span className="dv-mistakes-icon"><ListChecks strokeWidth={1.6}/>{total > 0 && <b className="dv-mistakes-badge">{total > 99 ? "99+" : total}</b>}</span><span className="dv-dock-label">Mistakes</span></button>
      <button type="button" aria-label="Mushaf options" onClick={() => { void triggerTick(); options(); }}><span className="dv-aa">Aa</span><span className="dv-dock-label">Mushaf</span></button>
      <button type="button" aria-label={playing ? "Pause recitation" : "Listen"} className={playing ? "is-on" : ""} onClick={() => { void triggerTick(); play(); }}>{playing ? <Pause strokeWidth={1.6}/> : <Play strokeWidth={1.6}/>}<span className="dv-dock-label">{playing ? "Pause" : "Listen"}</span></button>
      <button type="button" aria-label={hidden ? "Show words" : "Hide words (memorize)"} aria-pressed={hidden} className={hidden ? "is-on" : ""} onClick={() => { void triggerTick(); eye(); }}>{hidden ? <EyeOff strokeWidth={1.6}/> : <Eye strokeWidth={1.6}/>}<span className="dv-dock-label">{hidden ? "Show" : "Hide"}</span></button>
    </div>
    <button type="button" className="dv-reader-mic" disabled={disabled}
      aria-label={active ? "Pause recitation" : "Start smart recite"}
      onPointerDown={() => { fired.current = false; cancel(); if (!active) timer.current = setTimeout(() => { fired.current = true; void triggerHaptic("medium"); longPress(); }, 500); }}
      onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel}
      onContextMenu={e => { e.preventDefault(); if (!active) { fired.current = true; longPress(); } }}
      onClick={() => { if (fired.current) { fired.current = false; return; } if (!active) void triggerTick(); mic(); }}>
      {active ? <Pause className="dv-mic-pause" fill="currentColor" strokeWidth={0}/> : <Mic strokeWidth={1.5}/>}
    </button>
  </nav>;
}

export function DvMicActions({ sheikh, echo, close, checkFile }: { sheikh: () => void; echo: () => void; close: () => void; checkFile?: (file: File) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  return <DvSheet title="Recite" close={close}>
    <div className="dv-action-list">
      {checkFile && <>
        <button type="button" onClick={() => fileInput.current?.click()}><FileAudio size={20} strokeWidth={1.5}/><span>Check a recording<small>A voice note or recording of this page. It's checked on your phone.</small></span><ChevronRight size={16}/></button>
        <input ref={fileInput} type="file" accept="audio/*,video/mp4,.m4a,.mp3,.wav,.aac,.ogg,.opus,.webm" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) checkFile(f); }}/>
      </>}
      <button type="button" onClick={sheikh}><Users size={20} strokeWidth={1.5}/><span>Recite with a Sheikh<small>Take turns or repeat after the qari</small></span><ChevronRight size={16}/></button>
      <button type="button" onClick={echo}><Repeat size={20} strokeWidth={1.5}/><span>Echo mode<small>Listen, then repeat each ayah</small></span><ChevronRight size={16}/></button>
    </div>
  </DvSheet>;
}

const LEVEL_CHOICES: [CheckingLevel, string, string][] = [["beginner", "Beginner", "Clear mistakes only"], ["standard", "Standard", "Recommended"], ["strict", "Strict", "Full tajweed"]];

/** The Mushaf options. `first` turns it into the one-time "Personalize your mushaf" sheet shown the first time
 *  the reader opens: a short intro, the checking level as well, and a Done button. */
export function DvOptionsSheet({ mushafStyle, setMushafStyle, theme, setTheme, prefs, change, hidden, setHidden, reciter, openReciter, close, first = false }: {
  first?: boolean;
  mushafStyle: DvMushafStyle; setMushafStyle: (s: DvMushafStyle) => void;
  theme: DvMushafTheme; setTheme: (t: DvMushafTheme) => void; prefs: ReaderPreferences; change: (p: Partial<ReaderPreferences>) => void;
  hidden: boolean; setHidden: (hidden: boolean) => void;
  reciter: number; openReciter: () => void; close: () => void;
}) {
  const r = findReciter(reciter), name = reciterName(r), photo = localReciterPhoto(name) ?? reciterPhoto(r);
  const toggle = (key: "tajweed" | "highlight" | "translation" | "follow", label: string, help?: string) =>
    <label className={`dv-toggle${help ? " dv-memorize-toggle" : ""}`}>{help ? <span>{label}<small>{help}</small></span> : label}<Switch aria-label={label} checked={prefs[key]} onCheckedChange={v => change({ [key]: v })}/></label>;
  const level: CheckingLevel = prefs.level ?? (prefs.strictHarakat ? "strict" : "standard");
  return <DvSheet title={first ? "Personalize your mushaf" : "Mushaf"} close={close} className={first ? "dv-personalize" : ""}>
    {first && <p className="dv-personalize-intro">Set it up the way you like to read. You can change any of this later from the options button.</p>}
    <h3>Style</h3>
    <div className={`dv-mode-row ${DV_MUSHAF_STYLES.length === 3 ? "is-three" : ""}`} role="radiogroup" aria-label="Mushaf text style">
      {DV_MUSHAF_STYLES.map(s => <button type="button" role="radio" aria-checked={mushafStyle === s.id} key={s.id} className={mushafStyle === s.id ? "is-on" : ""} onClick={() => setMushafStyle(s.id)}>{s.label}<small>{s.hint}</small></button>)}
    </div>
    <h3>Theme</h3>
    <div className="dv-theme-row" role="radiogroup" aria-label="Mushaf theme">
      {DV_MUSHAF_THEMES.map(t => <button type="button" role="radio" aria-checked={theme === t.id} key={t.id} className={`dv-theme dv-theme-${t.id} ${theme === t.id ? "is-on" : ""}`} onClick={() => setTheme(t.id)}>
        <span className="dv-theme-dot">{theme === t.id && <Check size={12} strokeWidth={3}/>}</span>{t.label}
      </button>)}
    </div>
    <h3>Mode</h3>
    <div className="dv-mode-row is-three" role="radiogroup" aria-label="Reading mode">
      <button type="button" role="radio" aria-checked={prefs.layout !== "Translation" && prefs.paging === "swipe"} className={prefs.layout !== "Translation" && prefs.paging === "swipe" ? "is-on" : ""} onClick={() => change({ paging: "swipe", layout: "Mushaf text" })}>Pages<small>15-line mushaf</small></button>
      <button type="button" role="radio" aria-checked={prefs.layout !== "Translation" && prefs.paging === "scroll"} className={prefs.layout !== "Translation" && prefs.paging === "scroll" ? "is-on" : ""} onClick={() => change({ paging: "scroll", layout: "Mushaf text" })}>Scroll<small>Continuous</small></button>
      <button type="button" role="radio" aria-checked={prefs.layout === "Translation"} className={prefs.layout === "Translation" ? "is-on" : ""} onClick={() => change({ paging: "scroll", layout: "Translation", arabic: true, ...(!prefs.translit && !prefs.translation ? { translation: true, translit: true } : {}) })}>Translation<small>Ayah by ayah</small></button>
    </div>
    {prefs.layout === "Translation" && <>
      <label className="dv-toggle">Transliteration<Switch aria-label="Transliteration" checked={prefs.translit} onCheckedChange={v => change({ translit: v })}/></label>
      <label className="dv-toggle">Translation<Switch aria-label="Translation" checked={prefs.translation} onCheckedChange={v => change({ translation: v })}/></label>
    </>}
    {first && <>
      <h3>Checking level</h3>
      <div className="dv-mode-row is-three" role="radiogroup" aria-label="Checking level">
        {LEVEL_CHOICES.map(([id, label, hint]) => <button type="button" role="radio" aria-checked={level === id} key={id} className={level === id ? "is-on" : ""} onClick={() => change({ level: id, strictHarakat: id === "strict" })}>{label}<small>{hint}</small></button>)}
      </div>
    </>}
    {toggle("tajweed", "Tajweed colors")}
    {toggle("highlight", "Word-by-word highlight")}
    {toggle("follow", "Move page with recitation", "Turn pages and scroll to the word being recited")}
    {prefs.layout !== "Translation" && toggle("translation", "Translation under each ayah")}
    <label className="dv-toggle dv-memorize-toggle"><span>Memorize mode<small>Hide the words and recite from memory. Counts toward your hifz review.</small></span><Switch aria-label="Memorize mode" checked={hidden} onCheckedChange={setHidden}/></label>
    <h3>Mistake sound</h3>
    <div className="dv-mode-row is-three" role="radiogroup" aria-label="When the mistake sound plays">
      {([["instant", "Instant", "As it happens"], ["ayah", "After ayah", "Room to think"], ["off", "Off", "Marks only"]] as const).map(([id, label, hint]) => { const on = (prefs.mistakeCue ?? "instant") === id; return <button type="button" role="radio" aria-checked={on} key={id} className={on ? "is-on" : ""} onClick={() => change({ mistakeCue: id })}>{label}<small>{hint}</small></button>; })}
    </div>
    <h3>Mark when I'm stuck</h3>
    <div className="dv-mode-row dv-stuck-row" role="radiogroup" aria-label="Mark a word as a mistake when I'm stuck on it">
      {STUCK_CHOICES.map(sec => { const on = (prefs.stuckSeconds ?? 0) === sec; return <button type="button" role="radio" aria-checked={on} key={sec} className={on ? "is-on" : ""} onClick={() => change({ stuckSeconds: sec })}>{sec ? `${sec}s` : "Off"}</button>; })}
    </div>
    <p className="dv-stuck-help">If you stop in the middle of an ayah for this long, the word you're stuck on counts as a mistake.</p>
    <div className="dv-size">
      <div className="dv-size-head"><span>Arabic text size</span><span className="dv-size-preview" lang="ar" dir="rtl" style={{ fontSize: `${prefs.size}px` }}>بِسۡمِ ٱللَّهِ</span></div>
      <Slider aria-label="Arabic text size" min={18} max={44} step={1} value={[prefs.size]} onValueChange={([v]) => { if (v) change({ size: v }); }}/>
    </div>
    <h3>Reciter</h3>
    <button type="button" className="dv-reciter-row" onClick={openReciter}>
      <span className="dv-reciter-photo">{photo ? <img src={photo} alt="" width="28" height="28"/> : name.split(" ").map(n => n[0]).slice(0, 2).join("")}</span>
      <span>{name}</span><ChevronRight size={16}/>
    </button>
    {first && <button type="button" className="dv-personalize-done" onClick={close}>Done</button>}
  </DvSheet>;
}

export function DvMistakesSheet({ chapters, jump, practise, qari, close, sessionTips = 0, sessionUnsure = 0, openSession }: {
  chapters: Chapter[]; jump: (verse: string) => void; practise: (verse: string) => void;
  qari: (key: string) => void; close: () => void;
  /** The yellow marks of the recitation on screen (tajweed tips and unsure words). They are not saved as
   *  mistakes, so they are listed here and open that recitation's review. */
  sessionTips?: number; sessionUnsure?: number; openSession?: () => void;
}) {
  const { total, groups } = useMistakes();
  const [confirmClear, setConfirmClear] = useState(false);
  const yellow = sessionTips + sessionUnsure;
  return <DvSheet title="Mistakes" close={close} className="dv-saved-mistakes">
    <p className="dv-mistakes-subtitle">{total} words to fix</p>
    {yellow > 0 && openSession && <button type="button" className="dv-session-tips" onClick={openSession}>
      <i aria-hidden="true"/><span><strong>This recitation</strong><small>{[sessionTips ? plural(sessionTips, "tajweed tip", "tajweed tips") : "", sessionUnsure ? plural(sessionUnsure, "word to check", "words to check") : ""].filter(Boolean).join(" · ")}</small></span><ChevronRight size={16}/>
    </button>}
    {total === 0 ? <div className="dv-mistakes-empty"><Check size={30} strokeWidth={1.5} aria-hidden="true"/><strong>No mistakes to fix</strong><p>{yellow ? "The yellow marks are tips, not mistakes. Open this recitation above to see them." : "Recite with the mic and any missed word shows up here until you get it right."}</p></div> : <>
      <div className="dv-summary-list dv-mistakes-groups">
        {groups.map(group => <section key={group.sura} aria-label={chapters.find(c => c.id === group.sura)?.name_simple ?? `Surah ${group.sura}`}>
          <div className="dv-mistakes-group-head"><h3>{chapters.find(c => c.id === group.sura)?.name_simple ?? `Surah ${group.sura}`}</h3><button type="button" onClick={() => { const verse = group.verses[0]; if (verse) practise(verse); }}>Practise</button></div>
          {group.entries.map(entry => <div key={entry.key} className="dv-summary-row">
            <button type="button" className="dv-mistake-jump" aria-label={`Go to ayah ${entry.verse}`} onClick={() => jump(entry.verse)}>
              <strong lang="ar" dir="rtl">{entry.text}</strong><small>{entry.kind === "added" ? "A word was added before this one" : mistakeExplanation({ ...entry, status: entry.kind, expected: "", heard: "" })}</small>{entry.count > 1 && <small className="dv-mistake-repeat">×{entry.count}</small>}
            </button>
            <div className="dv-summary-buttons"><button type="button" onClick={() => qari(entry.key)}><Volume2 size={13}/>Qari</button></div>
          </div>)}
        </section>)}
      </div>
      <footer className="dv-mistakes-footer">{confirmClear ? <div role="group" aria-label="Confirm clear mistakes"><p>Clear all saved mistakes?</p><button type="button" onClick={() => setConfirmClear(false)}>Cancel</button><button type="button" className="dv-clear-confirm" onClick={() => { clearMistakes(); setConfirmClear(false); }}>Clear all mistakes</button></div> : <button type="button" onClick={() => setConfirmClear(true)}>Clear all</button>}</footer>
    </>}
  </DvSheet>;
}

/** First open of the mushaf (owner's approved mockup): three big visual choices, theme, how you read and
 *  text size, then Done. Everything else stays in the Mushaf options sheet. */
type ReadWay = "pages" | "scroll" | "translation";
const READ_WAYS: { id: ReadWay; label: string; hint: string }[] = [
  { id: "pages", label: "Pages", hint: "15 line mushaf, swipe to turn" },
  { id: "scroll", label: "Scroll", hint: "One continuous page" },
  { id: "translation", label: "Translation", hint: "Arabic, transliteration and meaning" },
];
function WayIcon({ id }: { id: ReadWay }) {
  return <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {id === "pages" && <><rect x="9" y="5" width="20" height="28" rx="2"/><path d="M13 11h12M13 15h12M13 19h12M13 23h12M13 27h8"/><path d="M33 17a5 5 0 0 1-3 9m0 0 2.5.5M30 26l.8-2.4"/></>}
    {id === "scroll" && <><rect x="9" y="5" width="16" height="30" rx="2"/><path d="M13 10h8M13 14h8M13 18h8M13 22h8M13 26h8M13 30h8M31 9v20m0 0-3-3m3 3 3-3"/></>}
    {id === "translation" && <><path d="M12 8h18M8 13.5h22" strokeWidth="1.6"/><path d="M8 18.5h14" strokeDasharray="1.5 2.2"/><path d="M8 23h22M8 27.5h22M8 32h14" opacity=".75"/></>}
  </svg>;
}
/** A real mushaf page (604: al-Ikhlas, al-Falaq, an-Nas) drawn the way the reader draws it, 15 justified
 *  lines in the Uthmanic Hafs font with the surah banners, at reader size and scaled down to the swatch. */
const MINI_W = 340, MINI_LINE = 38;
const BASMALA_QPC = "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ";
function PageSwatch({ theme }: { theme: DvMushafTheme }) {
  const page = useQuery(recitePageOptions(604)).data;
  const box = useRef<HTMLSpanElement | null>(null);
  const [k, setK] = useState(0.3);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { const w = el.clientWidth; if (w) setK(w / MINI_W); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const rows = page ? mushafRows(page) : [];
  return <span className="dv-swatch-page" ref={box} aria-hidden="true">
    <span className="dv-mini-page" style={{ transform: `scale(${k})`, width: MINI_W, ["--line" as string]: `${MINI_LINE}px` }}>
      {rows.map((row, i) => {
        if (row.chapter) return <span key={row.line} className="dv-mini-row is-banner"><SurahBanner chapter={row.chapter} className={`is-${theme}`}/></span>;
        if (row.basmala) return <span key={row.line} className="dv-mini-row is-center" dir="rtl">{BASMALA_QPC}</span>;
        const next = rows[i + 1];
        const last = !next || !!next.chapter || next.basmala || !next.words.length;
        return <span key={row.line} className={`dv-mini-row${last ? " is-center" : ""}`} dir="rtl">{row.words.map(w => <span key={w.key} className={w.end ? "is-mark" : ""}>{w.qpc ?? w.text}</span>)}</span>;
      })}
    </span>
  </span>;
}
export function DvPersonalizeSheet({ theme, setTheme, prefs, change, close }: {
  theme: DvMushafTheme; setTheme: (t: DvMushafTheme) => void;
  prefs: ReaderPreferences; change: (p: Partial<ReaderPreferences>) => void; close: () => void;
}) {
  const way: ReadWay = prefs.layout === "Translation" ? "translation" : prefs.paging === "swipe" ? "pages" : "scroll";
  const pick = (w: ReadWay) => change(w === "translation"
    ? { paging: "scroll", layout: "Translation", arabic: true, ...(!prefs.translit && !prefs.translation ? { translation: true, translit: true } : {}) }
    : { paging: w === "pages" ? "swipe" : "scroll", layout: "Mushaf text" });
  return <DvSheet title="Personalize your mushaf" close={close} className="dv-personalize2">
    <p className="dv-p2-sub">Three quick choices. Everything else lives in the options button.</p>
    <h3>Theme</h3>
    <div className="dv-p2-themes" role="radiogroup" aria-label="Mushaf theme">
      {DV_MUSHAF_THEMES.map(t => <button type="button" role="radio" aria-checked={theme === t.id} key={t.id} className={`dv-p2-theme is-${t.id}${theme === t.id ? " is-on" : ""}`} onClick={() => setTheme(t.id)}>
        <span className="dv-p2-swatch"><PageSwatch theme={t.id}/>{theme === t.id && <span className="dv-p2-check"><Check size={11} strokeWidth={3}/></span>}</span>
        <span className="dv-p2-label">{t.label}</span>
      </button>)}
    </div>
    <h3>How you read</h3>
    <div className="dv-p2-ways" role="radiogroup" aria-label="How you read">
      {READ_WAYS.map(w => <button type="button" role="radio" aria-checked={way === w.id} key={w.id} className={`dv-p2-way${way === w.id ? " is-on" : ""}`} onClick={() => pick(w.id)}>
        <WayIcon id={w.id}/><strong>{w.label}</strong><small>{w.hint}</small>
      </button>)}
    </div>
    <h3>Text size</h3>
    <div className="dv-p2-size">
      <p lang="ar" dir="rtl" style={{ fontSize: `${Math.round(prefs.size * 0.8)}px` }}>بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>
      <div className="dv-p2-slider"><span aria-hidden="true">A</span><Slider aria-label="Arabic text size" min={18} max={44} step={1} value={[prefs.size]} onValueChange={([v]) => { if (v) change({ size: v }); }}/><span aria-hidden="true" className="is-big">A</span></div>
    </div>
    <button type="button" className="dv-personalize-done" onClick={close}>Done</button>
  </DvSheet>;
}

/** Shown once, before the first recitation: what the checker is, instead of a line over the mushaf. */
export function DvReciteNotice({ start, close }: { start: () => void; close: () => void }) {
  return <DvSheet title="Before you recite" close={close} className="dv-recite-notice">
    <ul className="dv-notice-list">
      <li><Mic size={18} strokeWidth={1.6}/><span>Husn listens on your phone and marks each word as you go. Your voice is never saved or sent.</span></li>
      <li><Check size={18} strokeWidth={1.6}/><span>It checks your recitation against Hafs 'an 'Asim.</span></li>
      <li><Users size={18} strokeWidth={1.6}/><span>{AI_DISCLAIMER}</span></li>
    </ul>
    <button type="button" className="dv-personalize-done" onClick={start}>Start reciting</button>
  </DvSheet>;
}

/** Reopens the summary: red dot + mistake count, gold tip count; hidden when there is nothing to review. */
export function DvMistakesPill({ mistakes, tips, open }: { mistakes: number; tips: number; open: () => void }) {
  if (!mistakes && !tips) return null;
  return <button type="button" className="dv-mistakes-pill" onClick={open} aria-label={`Review ${plural(mistakes, "mistake", "mistakes")}${tips ? ` and ${plural(tips, "tip", "tips")}` : ""}`}>
    {mistakes > 0 && <><i aria-hidden="true"/>{plural(mistakes, "mistake", "mistakes")}</>}
    {tips > 0 && <b>{mistakes > 0 ? "+" : ""}{plural(tips, "tip", "tips")}</b>}
  </button>;
}

export function DvSummarySheet({ result, recording, tips, surah, again, close, qari, credited = 0 }: {
  /** hifz pages this recitation reviewed (recited from memory, see lib/recite/hifz-credit) */
  credited?: number;
  result: CheckResult; recording: Blob | null; tips: TajweedHint[]; surah: (sura: number) => string;
  again: () => void; close: () => void; qari: (key: string) => void;
}) {
  // "Not a mistake" takes a row out at once: it counts as correct here and leaves the saved mistakes list
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const shown = useMemo(() => withoutDismissed(result, dismissed), [result, dismissed]);
  const ayat = judgedAyat(shown.words), accuracy = sessionAccuracy(shown.words, 1);
  // wrong, skipped and added words: the same set mistakeCount counts
  const mistakes = mistakeRows(shown);
  const count = mistakeCount(shown);
  const notMistake = (id: string, key: string, word?: CheckResult["words"][number]) => {
    setDismissed(d => new Set(d).add(id));
    dismissMistakes([key]);
    noteFalsePositive({ key, added: id.endsWith("+"), expected: word?.expected, heard: word?.heard });
  };
  const title = ayat.length ? `${surah(ayat[0]!.sura)} ${ayatRangeLabel(ayat)}` : "Recitation";
  return <DvSheet title={title} close={close} className="dv-summary">
    <p className="dv-summary-score">{accuracy === null ? "—" : `${accuracy}%`}</p>
    <p className="dv-summary-label">Tajweed accuracy</p>
    <div className="dv-summary-chips">
      <span>{plural(ayat.length, "ayah", "ayat")}</span>
      <span className="is-mistake"><i/>{plural(count, "mistake", "mistakes")}</span>
      <span className="is-tip"><i/>{plural(tips.length, "tip", "tips")}</span>
    </div>
    <div className="dv-summary-list">
      {mistakes.map(m => { const id = m.added ? `${m.key}+` : m.key; return <section key={id} className="dv-summary-row">
        <div><strong lang="ar" dir="rtl">{m.text}</strong><small>{m.added ? "A word was added before this one" : m.word ? mistakeExplanation(m.word) : ""}</small></div>
        <div className="dv-summary-buttons">
          <button type="button" className="dv-not-mistake" onClick={() => notMistake(id, m.key, m.word)} aria-label={`Not a mistake: ${m.text}`}><CheckCheck size={13}/>Not a mistake</button>
          <button type="button" onClick={() => qari(m.key)}><Volume2 size={13}/>Qari</button>
        </div>
      </section>; })}
    </div>
    {!mistakes.length && dismissed.size > 0 && <p className="dv-summary-credit"><Check size={14} aria-hidden="true"/>No mistakes left. Thanks for the correction.</p>}
    {credited > 0 && <p className="dv-summary-credit"><Check size={14} aria-hidden="true"/>Counts toward your hifz review</p>}
    <div className="dv-summary-actions">
      <button type="button" className="dv-outline" onClick={again}>Recite again</button>
      <button type="button" className="dv-primary" onClick={close}>Done</button>
    </div>
  </DvSheet>;
}
