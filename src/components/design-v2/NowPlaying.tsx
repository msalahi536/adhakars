import "./sheets";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bookmark, Brackets, ChevronDown, Clock, Infinity as InfinityIcon, MoreHorizontal, Repeat1, BookOpen, Minus, Plus, Check } from "lucide-react";
import { toast } from "sonner";
import { HomeSky } from "@/components/home/HomeSky";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ReciterPicker } from "./ReciterPicker";
import { findReciter, getChapters, getVerses, reciterName, reciterPhoto } from "@/lib/quran";
import { localReciterPhoto } from "@/lib/reciter-photos";
import { triggerHaptic } from "@/lib/theme";
import { quranPlayer, useQuranPlayer } from "@/lib/quran-player";
import { playHubSurah } from "./quran-hub-data";
import { FollowAlong, LISTEN_HIGHLIGHT_KEY, ListenProgress, ListenTransport, listenHighlight } from "./FollowAlong";
import "./listen.css";

// AppLayout's mini player owns this event, so the sheet survives page navigation.
export const OPEN_LISTEN = "design-v2:open-listen";
export function openListen() { window.dispatchEvent(new Event(OPEN_LISTEN)); }
export function listenTime(seconds: number) {
  const value = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

type Sheet = "menu" | "sleep" | "queue" | "range" | "reciter" | "surahs" | null;
export function NowPlaying({ open, close }: { open: boolean; close: () => void }) {
  const p = useQuranPlayer();
  const [follow, setFollowState] = useState(false);
  const navigate = useNavigate();
  // Follow along needs word timings to be worth it; other recitations follow in the mushaf, which highlights each ayah
  const setFollow = (on: boolean) => {
    if (on && findReciter(p.reciterId).sync !== "word" && p.chapter) { close(); void navigate({ to: "/app/quran", search: { s: p.chapter, v: Number(p.pos.key?.split(":")[1]) || 1 } as never }); return; }
    setFollowState(on);
  };
  const [sheet, setSheet] = useState<Sheet>(null);
  const [from, setFrom] = useState(1), [to, setTo] = useState(1);
  const [saved, setSaved] = useState(false);
  const [changing, setChanging] = useState(false);
  const [calligraphySize, setCalligraphySize] = useState(120);
  const start = useRef<{ x: number; y: number } | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const chapter = p.chapter ?? 1;
  const query = useQuery({ queryKey: ["verses", chapter], queryFn: () => getVerses(chapter), enabled: open && !!p.chapter, staleTime: Infinity });
  const verses = query.data ?? [];
  const chapters = useQuery({ queryKey: ["chapters"], queryFn: getChapters, enabled: open, staleTime: Infinity });
  // the player can start without a name (e.g. from the reader); fall back to the surah list
  const title = p.chapterName || chapters.data?.find(c => c.id === chapter)?.name_simple || "";
  const ayah = Number(p.pos.key?.split(":")[1]) || 1;
  const current = verses.find(v => v.key === p.pos.key) ?? verses[0];
  const count = verses.length || p.audio?.timings.length || 1;
  const reciter = findReciter(p.reciterId);
  const name = reciterName(reciter);
  const photo = localReciterPhoto(name) ?? reciterPhoto(reciter);
  useEffect(() => { if (!open) { setFollowState(false); setSheet(null); } }, [open]);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const fit = () => {
      const canvas = document.createElement("canvas"), context = canvas.getContext("2d");
      if (!context || cancelled) return;
      context.font = "100px QuranSurahNames";
      const width = context.measureText(`${String(chapter).padStart(3, "0")} surah`).width;
      if (width) setCalligraphySize(Math.min(78, Math.min(window.innerWidth, 480) * .72 / width * 100));
    };
    void document.fonts.load("100px QuranSurahNames").then(fit).catch(() => {});
    window.addEventListener("resize", fit);
    return () => { cancelled = true; window.removeEventListener("resize", fit); };
  }, [open, chapter]);
  useEffect(() => {
    try { const bookmarks = JSON.parse(localStorage.getItem("quran-v2:bookmarks") ?? "[]"); setSaved(Array.isArray(bookmarks) && bookmarks.some((b: { s: number; v: number }) => b.s === chapter && b.v === ayah)); } catch { setSaved(false); }
  }, [chapter, ayah, open]);
  const bookmark = async () => {
    void triggerHaptic(saved ? "light" : "medium");
    // the page is needed to open the bookmark in the mushaf; older device copies of the surah lack it
    let page = current?.page;
    if (!page && !saved) page = await fetch(`https://api.quran.com/api/v4/verses/by_key/${chapter}:${ayah}?fields=page_number`).then(r => r.json()).then((j: { verse?: { page_number?: number } }) => j.verse?.page_number).catch(() => undefined);
    try {
      const raw = JSON.parse(localStorage.getItem("quran-v2:bookmarks") ?? "[]");
      const bookmarks = Array.isArray(raw) ? raw : [];
      const next = saved ? bookmarks.filter(b => !(b.s === chapter && b.v === ayah)) : [{ s: chapter, v: ayah, page: page ?? 1, name: p.chapterName }, ...bookmarks];
      localStorage.setItem("quran-v2:bookmarks", JSON.stringify(next)); setSaved(!saved); window.dispatchEvent(new Event("storage"));
      if (!saved) toast.success(`Bookmarked ${p.chapterName} · Ayah ${ayah}`);
    } catch { toast.error("Your bookmark could not be saved. Please try again."); }
  };
  const share = async () => {
    const url = new URL("/app/quran", window.location.origin); url.searchParams.set("s", String(chapter)); url.searchParams.set("v", String(ayah));
    try { if (navigator.share) await navigator.share({ title: `${p.chapterName} · Ayah ${ayah}`, url: url.href }); else { await navigator.clipboard.writeText(url.href); toast.success("Recitation link copied."); } setSheet(null); } catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) toast.error("The link could not be shared. Please try again."); }
  };
  const selectReciter = async (id: number) => {
    if (changing) return; setChanging(true);
    try {
      const prefs = JSON.parse(localStorage.getItem("adhkar:quran") ?? "{}"); localStorage.setItem("adhkar:quran", JSON.stringify({ ...prefs, reciter: id })); window.dispatchEvent(new Event("adhkar:quran-prefs"));
      await playHubSurah(chapter, p.chapterName, ayah);
      if (!quranPlayer.get().audio) throw new Error("Audio unavailable");
      // the picker stays open: the check moves and the recitation carries on with the new voice
    } catch { toast.error("This reciter’s audio could not be loaded. Please try another reciter."); } finally { setChanging(false); }
  };
  const swipeStart = (e: PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, input, a")) return;
    start.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId);
  };
  const swipeEnd = (e: PointerEvent<HTMLElement>) => {
    const point = start.current; start.current = null;
    if (point && e.clientY - point.y > 64 && Math.abs(e.clientX - point.x) < 60) close();
  };
  // Repeat cycles 1, 3, 5, 7, 10 times, then "always" (loops this ayah until turned off), then off
  const cycleRepeat = () => {
    if (p.loopVerse) { quranPlayer.repeatVerse(null); quranPlayer.setAyahRepeat(1); return; }
    if (p.ayahRepeat >= 10 && p.audio?.timings.length && p.pos.key) { quranPlayer.setAyahRepeat(1); quranPlayer.repeatVerse(p.pos.key); return; }
    quranPlayer.cycleAyahRepeat();
  };
  const [highlight, setHighlight] = useState(listenHighlight);
  const openRange = () => { setFrom(Number(p.range?.from.split(":")[1]) || ayah); setTo(Number(p.range?.to.split(":")[1]) || count); setSheet("range"); };
  return <Dialog open={open} onOpenChange={value => { if (!value) close(); }}><DialogContent className="dl-player" aria-describedby={undefined} onOpenAutoFocus={event => { event.preventDefault(); closeButton.current?.focus(); }}>
    <DialogTitle className="sr-only">Now playing {p.chapterName}</DialogTitle><HomeSky tone="quran"/>
    <div className={`dl-now${follow ? " is-covered" : ""}`} inert={follow || undefined} aria-hidden={follow}>
      <header className="dl-top" onPointerDown={swipeStart} onPointerUp={swipeEnd} onPointerCancel={() => { start.current = null; }}><button ref={closeButton} aria-label="Close Now playing" onClick={close}><ChevronDown size={24}/></button><button aria-label="More listening options" onClick={() => setSheet("menu")}><MoreHorizontal size={24}/></button></header>
      <div className="dl-art" onPointerDown={swipeStart} onPointerUp={swipeEnd} onPointerCancel={() => { start.current = null; }}>
        {/* the reciter's portrait is the artwork, like an album cover; tap it to follow along */}
        <button className={`dl-cover${p.playing ? " is-playing" : ""}`} aria-label="Follow along" onClick={() => setFollow(true)}>
          {photo ? <img src={photo} alt="" draggable={false}/> : <span>{name.split(" ").map(n => n[0]).slice(0, 2).join("")}</span>}
        </button>
      </div>
      <div className="dl-details"><div className="dl-title"><button className="dl-title-pick" aria-label={`Choose a surah. Now ${title}`} onClick={() => setSheet("surahs")}><h2>{title || (p.chapter ? `Surah ${chapter}` : "Loading recitation…")}</h2><ChevronDown size={20}/></button><button aria-label={saved ? "Remove ayah bookmark" : "Bookmark current ayah"} aria-pressed={saved} disabled={!p.chapter} onClick={() => void bookmark()}><Bookmark size={24} fill={saved ? "currentColor" : "none"}/></button></div><button className="dl-reciter" onClick={() => setSheet("reciter")}>{name}<ChevronDown size={16}/></button>
        <ListenProgress/><div className="dl-times"><span>{listenTime(p.cur)}</span><span>Ayah {ayah} of {count}</span><span>−{listenTime(p.dur - p.cur)}</span></div>
        <div className="dl-controls"><ListenTransport large surahs/></div>
        <div className="dl-bottom"><button onClick={() => quranPlayer.cycleRate()} aria-label="Change playback speed"><strong>{p.rate.toFixed(1)}×</strong><small>Speed</small></button><button className={p.ayahRepeat > 1 || p.loopVerse ? "is-on" : ""} aria-label="Repeat each ayah" aria-pressed={p.ayahRepeat > 1 || !!p.loopVerse} onClick={cycleRepeat}>{p.loopVerse ? <InfinityIcon size={22}/> : <Repeat1 size={22}/>}<small>{p.loopVerse ? "Infinite" : p.ayahRepeat > 1 ? `${p.ayahRepeat}×` : "Repeat"}</small></button><button className={p.range ? "is-on" : ""} aria-label="Loop ayah range" aria-pressed={!!p.range} disabled={!p.audio?.timings.length} onClick={openRange}><Brackets size={22}/><small>{p.range ? `${p.range.from.split(":")[1]}–${p.range.to.split(":")[1]}` : "Range"}</small></button><button aria-label="Sleep timer" className={p.sleep ? "is-on" : ""} onClick={() => setSheet("sleep")}><Clock size={22}/><small>Sleep</small></button><button aria-label="Follow along" onClick={() => setFollow(true)}><BookOpen size={22}/><small>Follow</small></button></div>
      </div>
    </div>
    {follow && <FollowAlong close={() => setFollow(false)} closePlayer={close}/>}
    {sheet === "reciter" && <ReciterPicker selected={p.reciterId} busy={changing} select={id => void selectReciter(id)} close={() => setSheet(null)}/>}
    <Dialog open={sheet !== null && sheet !== "reciter"} onOpenChange={value => { if (!value) setSheet(null); }}><DialogContent className="dl-sheet" aria-describedby={undefined}><DialogTitle>{sheet === "menu" ? "Listening options" : sheet === "sleep" ? "Sleep timer" : sheet === "range" ? "Loop ayah range" : sheet === "surahs" ? "Choose a surah" : "Playing next"}</DialogTitle>
      {sheet === "menu" && <><button className="dl-autoplay" role="switch" aria-checked={p.continuous} onClick={() => quranPlayer.setContinuous(!p.continuous)}><span><strong>Play the whole Qur'an</strong><small>Keep going to the next surah when this one ends</small></span><i aria-hidden="true"/></button><button onClick={() => setSheet("reciter")}>Change reciter</button><div className="dl-seg-row"><span><strong>Follow along highlights</strong><small>{findReciter(p.reciterId).sync === "word" ? "Word by word follows the qari exactly" : "This reciter has ayah timings only"}</small></span><div className="dl-seg" role="radiogroup" aria-label="Follow along highlights">{(["word", "ayah"] as const).map(m => <button key={m} role="radio" aria-checked={highlight === m} className={highlight === m ? "is-on" : ""} onClick={() => { setHighlight(m); try { localStorage.setItem(LISTEN_HIGHLIGHT_KEY, m); } catch { /* ignore */ } }}>{m === "word" ? "Word" : "Ayah"}</button>)}</div></div><button onClick={() => setSheet("queue")}>Up next</button><button onClick={() => void share()}>Share</button></>}
      {sheet === "sleep" && <>{[5, 10, 15, 30].map(minutes => <button key={minutes} onClick={() => { quranPlayer.setSleep(minutes); setSheet(null); }}>{minutes} min</button>)}<button onClick={() => { quranPlayer.setSleep("surah"); setSheet(null); }}>End of surah {p.sleep === "surah" && <Check size={18}/>}</button><button onClick={() => { quranPlayer.setSleep(null); setSheet(null); }}>Off</button></>}
      {sheet === "range" && <>{([["From ayah", from, setFrom], ["To ayah", to, setTo]] as const).map(([label, value, setter]) => <div className="dl-stepper" key={label}><label htmlFor={label === "From ayah" ? "dl-from" : "dl-to"}>{label}</label><button aria-label={`Decrease ${label.toLowerCase()}`} disabled={value <= 1} onClick={() => setter(value - 1)}><Minus size={18}/></button><input id={label === "From ayah" ? "dl-from" : "dl-to"} type="number" min={1} max={count} value={value} onChange={e => setter(Math.min(count, Math.max(1, Math.round(Number(e.target.value)) || 1)))}/><button aria-label={`Increase ${label.toLowerCase()}`} disabled={value >= count} onClick={() => setter(value + 1)}><Plus size={18}/></button></div>)}<button disabled={from > to || !p.audio?.timings.length} onClick={() => { quranPlayer.setRange({ from: `${chapter}:${from}`, to: `${chapter}:${to}` }); setSheet(null); }}>Loop</button><button onClick={() => { quranPlayer.setRange(null); setSheet(null); }}>Off</button></>}
      {sheet === "surahs" && <div className="dl-surah-list">{chapters.isPending ? <p className="dl-queue-note">Loading…</p> : chapters.data?.map(c => <button key={c.id} className={`dl-queue-row${c.id === chapter ? " is-current" : ""}`} aria-current={c.id === chapter ? "true" : undefined} ref={c.id === chapter ? el => el?.scrollIntoView({ block: "center" }) : undefined} onClick={() => { void quranPlayer.select(p.reciterId, c.id, c.name_simple, true).then(() => setSheet(null)).catch(() => toast.error("This surah’s audio could not be loaded. Please try again.")); }}>
        <span className="dl-queue-num">{c.id}</span><span className="dl-queue-name"><strong>{c.name_simple}</strong><small>{c.translated_name.name} · {c.verses_count} ayat</small></span><span className="dl-queue-glyph" dir="ltr" aria-hidden="true">{String(c.id).padStart(3, "0")}</span>
      </button>)}</div>}
      {sheet === "queue" && <>
        <button className="dl-autoplay" role="switch" aria-checked={p.continuous} onClick={() => quranPlayer.setContinuous(!p.continuous)}><span><strong>Play the next surah</strong><small>Keep going when {title || "this surah"} ends</small></span><i aria-hidden="true"/></button>
        <p className="dl-queue-note">Up next</p>
        {chapters.isPending ? <p className="dl-queue-note">Loading…</p> : chapters.data?.filter(c => c.id > chapter).map(c => <button key={c.id} className="dl-queue-row" onClick={() => { void playHubSurah(c.id, c.name_simple).then(() => setSheet(null)).catch(() => toast.error("This surah’s audio could not be loaded. Please try again.")); }}>
          <span className="dl-queue-num">{c.id}</span><span className="dl-queue-name"><strong>{c.name_simple}</strong><small>{c.translated_name.name} · {c.verses_count} ayat</small></span><span className="dl-queue-glyph" dir="ltr" aria-hidden="true">{String(c.id).padStart(3, "0")}</span>
        </button>)}
        {chapter >= 114 && <p className="dl-queue-note">This is the last surah.</p>}
      </>}
    </DialogContent></Dialog>
  </DialogContent></Dialog>;
}
