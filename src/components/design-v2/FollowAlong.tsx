import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronDown, ChevronsLeft, ChevronsRight, RotateCcw, RotateCw, SkipBack, SkipForward, Play, Pause } from "lucide-react";
import { findReciter, getChapters, getVerses, reciterName } from "@/lib/quran";
import { quranPlayer, useQuranPlayer } from "@/lib/quran-player";
import { toast } from "sonner";


/** Follow along highlights word by word (when the recitation has word timings) or each ayah; set in
 *  Listening options. */
export const LISTEN_HIGHLIGHT_KEY = "listen:highlight";
export function listenHighlight(): "word" | "ayah" { try { return localStorage.getItem(LISTEN_HIGHLIGHT_KEY) === "ayah" ? "ayah" : "word"; } catch { return "word"; } }

export function ListenProgress({ compact = false }: { compact?: boolean }) {
  const p = useQuranPlayer();
  const [drag, setDrag] = useState<number | null>(null);
  const ratio = p.dur > 0 ? Math.min(1, Math.max(0, p.cur / p.dur)) : 0;
  return <div className={`dl-progress${compact ? " is-compact" : ""}${drag !== null ? " is-dragging" : ""}`}>
    <div className="dl-progress-track"><i style={{ width: `${(drag ?? ratio) * 100}%` }}/>{!compact && (p.audio?.timings.length ?? 0) <= 50 && p.audio?.timings.map(t => <b key={t.key} style={{ left: `${p.dur > 0 ? Math.min(100, t.from / 1000 / p.dur * 100) : 0}%` }}/>)}</div>
    <input type="range" min="0" max="1" step="0.001" value={drag ?? ratio} disabled={!p.dur} aria-label="Recitation progress" aria-valuetext={`${Math.floor((drag ?? ratio) * p.dur)} seconds`} onPointerDown={() => setDrag(ratio)} onChange={e => { const value = Number(e.target.value); if (drag !== null) setDrag(value); quranPlayer.seek(value); }} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)} onBlur={() => setDrag(null)}/>
  </div>;
}

/** Surah back / forward, then ayah back / forward (10 seconds back / forward for recitations without
 *  ayah timings), around the play button. */
export function ListenTransport({ large = false, surahs = false }: { large?: boolean; surahs?: boolean }) {
  const p = useQuranPlayer();
  const timed = !!p.audio?.timings.length;
  const busy = p.loading && !p.playing;
  const surah = (d: 1 | -1) => {
    const next = (p.chapter ?? 1) + d;
    if (next < 1 || next > 114) return;
    void getChapters().then(list => quranPlayer.select(p.reciterId, next, list.find(c => c.id === next)?.name_simple ?? "", true)).catch(() => toast.error("This surah’s audio could not be loaded. Please try again."));
  };
  const back = () => timed ? quranPlayer.step(-1) : quranPlayer.skip(-10);
  const fwd = () => timed ? quranPlayer.step(1) : quranPlayer.skip(10);
  return <>
    {surahs && <button className="dl-surah-step" aria-label="Previous surah" disabled={!p.chapter || p.chapter <= 1} onClick={() => surah(-1)}><ChevronsLeft size={22}/></button>}
    <button aria-label={timed ? "Previous ayah" : "Back 10 seconds"} disabled={!p.audio} onClick={back}>{timed ? <SkipBack size={26}/> : <RotateCcw size={24}/>}</button>
    <button className={`dl-play${large ? " is-large" : ""}`} aria-label={p.playing ? "Pause recitation" : "Play recitation"} disabled={!p.audio || busy} onClick={() => quranPlayer.toggle()}>{p.playing ? <Pause fill="currentColor" size={large ? 40 : 28}/> : <Play fill="currentColor" size={large ? 40 : 28}/>}</button>
    <button aria-label={timed ? "Next ayah" : "Forward 10 seconds"} disabled={!p.audio} onClick={fwd}>{timed ? <SkipForward size={26}/> : <RotateCw size={24}/>}</button>
    {surahs && <button className="dl-surah-step" aria-label="Next surah" disabled={!p.chapter || p.chapter >= 114} onClick={() => surah(1)}><ChevronsRight size={22}/></button>}
  </>;
}

export function FollowAlong({ close, closePlayer }: { close: () => void; closePlayer: () => void }) {
  const p = useQuranPlayer();
  const chapter = p.chapter ?? 1;
  const reciter = findReciter(p.reciterId);
  const wordSync = reciter.sync === "word";
  const [mode] = useState<"word" | "ayah">(() => listenHighlight() === "ayah" || !wordSync ? "ayah" : "word");
  const wordMode = wordSync && mode === "word";
  const query = useQuery({ queryKey: ["verses", chapter], queryFn: () => getVerses(chapter), staleTime: Infinity });
  const scroll = useRef<HTMLDivElement>(null);
  const pauseUntil = useRef(0);
  const [resume, setResume] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = p.pos.key ?? `${chapter}:1`;
  const ayah = Number(active.split(":")[1]) || 1;
  const suspend = () => { pauseUntil.current = Date.now() + 4000; if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setResume(n => n + 1), 4000); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    let cancelled = false;
    const align = () => {
      if (cancelled || Date.now() < pauseUntil.current) return;
      const container = scroll.current;
      const row = container?.querySelector<HTMLElement>(`[data-ayah="${active}"]`);
      if (!container || !row) return;
      const containerRect = container.getBoundingClientRect(), rect = row.getBoundingClientRect();
      const target = container.scrollTop + rect.top - containerRect.top + rect.height / 2 - (window.innerHeight * .4 - containerRect.top);
      container.scrollTo({ top: Math.max(0, target), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    };
    align();
    // The active ayah grows from 28 to 34px; align again using its settled geometry.
    const settled = setTimeout(align, 240);
    void document.fonts.load("34px UthmanicHafs").then(align).catch(() => {});
    window.addEventListener("resize", align);
    return () => { cancelled = true; clearTimeout(settled); window.removeEventListener("resize", align); };
  }, [active, query.data, resume, wordMode]);
  return <section className="dl-follow" aria-label="Follow along">
    <header className="dl-follow-top">
      <button className="dl-follow-close" aria-label="Close Follow along" onClick={close}><ChevronDown size={26} strokeWidth={2}/></button>
      <span className="dl-follow-title">{p.chapterName}<small> · {reciterName(reciter)}</small></span>
    </header>
    <div className="dl-lyrics" ref={scroll} tabIndex={0} aria-label="Ayat" onWheel={suspend} onTouchMove={suspend} onPointerDown={e => { if (e.target === e.currentTarget) suspend(); }} onKeyDown={e => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key)) suspend(); }}>
      {query.isPending && <p className="dl-message">Loading ayat…</p>}{query.isError && <button className="dl-message" onClick={() => void query.refetch()}>Ayat could not be loaded. Try again</button>}
      {query.data?.map(v => { const current = v.key === active; return <article key={v.key} data-ayah={v.key} className={`dl-ayah${current ? " is-current" : ""}`}><button className="dl-ayah-text" dir="rtl" lang="ar" aria-label={`Play ayah ${v.number}`} aria-current={current ? "true" : undefined} disabled={!p.audio?.timings.some(t => t.key === v.key)} onClick={() => quranPlayer.play(v.key)}>{v.words.filter(w => !w.isEnd).map(w => <span key={w.position} className={current && wordMode ? w.position === p.pos.word ? "is-word" : p.pos.word !== null && w.position > p.pos.word ? "is-later" : "" : ""}>{w.qpc ?? w.text}{" "}</span>)}<span className="dl-end" aria-hidden="true">{(() => { const e = v.words.find(w => w.isEnd); return e?.qpc ?? e?.text; })() ?? String(v.number).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[Number(d)])}</span></button>{current && <p className="dl-translation" dir="ltr">{v.translation}</p>}</article>; })}
    </div>
    <footer className="dl-follow-bottom"><ListenProgress compact/><div className="dl-follow-controls"><button aria-label="Change playback speed" onClick={() => quranPlayer.cycleRate()}>{p.rate.toFixed(1)}×</button><ListenTransport/><Link className="dl-book" aria-label="Follow in the mushaf" to="/app/quran" search={{ s: chapter, v: ayah }} onClick={closePlayer}><BookOpen size={20}/></Link></div></footer>
  </section>;
}
