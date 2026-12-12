import "./sheets";
import { useEffect, useMemo, useRef, useState } from "react";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Headphones, Mic, Award, Search, SlidersHorizontal, ArrowRight } from "lucide-react";
import { PageHeader } from "./PageHeader";
import { toast } from "sonner";
import { HomeSky } from "@/components/home/HomeSky";
import { continueReading, useTajweedToday, type ReadingSpot } from "@/lib/home/home-data";
import { reciteChaptersOptions, reciteDestinationPage, fetchRecitePage } from "@/lib/recite/data";
import { useQuranPlayer } from "@/lib/quran-player";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { HUB_TABS, hubTab, hubMatches, validHubLocations, queryJuz, normalizedHubSearch, versesLeft, dismissDown, type HubLocation } from "./quran-hub-rules";
import { cueLastListen, hubJuzOptions, playHubSurah, useHubPlaybackPending } from "./quran-hub-data";
import { HubRow } from "./HubRow";
import { loadState, memoryMap, todayISO } from "@/lib/hifz";
import { quranIndexOptions } from "@/lib/hifz/program";
import { memoryStrip, type StripRun } from "@/lib/hifz/memory-strip";
import { useMistakes } from "@/lib/recite/use-mistakes";
import { recitationCaption } from "./page-header-rules";
import { openListen } from "./NowPlaying";
import "./quran-hub.css";

const route = getRouteApi("/app/quran");
type Destination = { s: number; v?: number; page?: number; name: string; arabic: string; juz?: number; label?: string };
const modes = [{title:"Read",caption:"Mushaf",icon:BookOpen},{title:"Listen",caption:"Audio",icon:Headphones},{title:"Recite",caption:"Tajweed",icon:Mic},{title:"Memorize",caption:"Hifz Plan",icon:Award}] as const;
export function QuranHub() {
  const today = useTajweedToday();
  const chaptersQuery = useQuery(reciteChaptersOptions);
  const chapters = chaptersQuery.data ?? [];
  const juzQuery = useQuery(hubJuzOptions);
  const juzs = juzQuery.data ?? [];
  // memory strip under each surah: Hifz memory of the page each ayah is on, saved mistakes marked
  const quranIndex = useQuery(quranIndexOptions).data;
  const mistakes = useMistakes();
  const [hifz, setHifz] = useState<ReturnType<typeof loadState>>(null);
  useEffect(() => { setHifz(loadState()); }, []);
  const strips = useMemo(() => {
    const out = new Map<number, StripRun[]>();
    if (!quranIndex) return out;
    const levels = hifz ? memoryMap(hifz, todayISO()) : null;
    const weak = new Set(Object.keys(mistakes.log.words).map(k => k.split(":").slice(0, 2).join(":")));
    if (!levels && !weak.size) return out;
    for (let s = 1; s <= 114; s++) {
      const runs = memoryStrip(quranIndex, s, p => levels?.[p - 1]?.level ?? "new", weak);
      if (runs) out.set(s, runs);
    }
    return out;
  }, [quranIndex, hifz, mistakes.log]);
  const { hubQ = "", hubTab: tabValue, hubFilter = "all" } = route.useSearch();
  const tab = hubTab(tabValue);
  const filter = ["makki","madani"].includes(hubFilter) ? hubFilter : "all";
  const navigate = useNavigate({from:"/app/quran"});
  const player = useQuranPlayer();
  const pending = useHubPlaybackPending();
  const [spot,setSpot] = useState<ReadingSpot | null>(null);
  const [bookmarks,setBookmarks] = useState<HubLocation[]>([]);
  const [sheet,setSheet] = useState<Destination | null>(null);
  const [busy,setBusy] = useState(false);
  const handleStart = useRef<{x:number;y:number} | null>(null);
  useEffect(() => {
    const sync = () => { setSpot(continueReading(chaptersQuery.data));try {setBookmarks(validHubLocations(JSON.parse(localStorage.getItem("quran-v2:bookmarks")??"[]")));} catch {setBookmarks([]);} };
    sync();window.addEventListener("storage",sync);window.addEventListener("focus",sync);
    return () => {window.removeEventListener("storage",sync);window.removeEventListener("focus",sync);};
  },[chaptersQuery.data]);
  const update = (patch: {hubQ?:string;hubTab?:string;hubFilter?:string}) => void navigate({to:"/app/quran",search:prev=>({...prev,...patch}),replace:true,resetScroll:false});
  const fail = (error: unknown) => toast.error(error instanceof Error ? error.message : "This could not be opened. Please try again.");
  const open = async (destination: Destination, smart = false) => {
    if (busy) return;
    setBusy(true);
    try {
      if(destination.juz)await reciteDestinationPage("juz",destination.juz);
      await navigate({to:"/app/quran",search:{s:destination.s,v:destination.v??1,...(smart?{voice:"smart" as const}:{})}});
      setSheet(null);
    } catch(error) {fail(error);} finally {setBusy(false);}
  };
  const openPage = async (page: number) => {
    if (busy) return;setBusy(true);
    try {const data=await fetchRecitePage(page);const verse=data.verses[0];if(!verse)throw new Error("This page could not be loaded.");await navigate({to:"/app/quran",search:{s:verse.chapter,v:verse.number,page}});} catch(error){fail(error);} finally{setBusy(false);}
  };
  const listen = (dest: Destination) => { setSheet(null);openListen();void playHubSurah(dest.s,dest.name,dest.v).catch(fail); };
  const resume: Destination = {s:spot?.surah??1,v:spot?.ayah??1,page:spot?.page??1,name:spot?.name??"Al-Fatihah",arabic:chapters.find(c=>c.id===(spot?.surah??1))?.name_arabic??""};
  const mode = (title: string) => {
    if(title==="Memorize") {void navigate({to:"/app/hifz"});return;}
    if(title==="Listen") {
      if(player.chapter) {openListen();return;}
      openListen();void cueLastListen(spot?.surah??1,id=>chapters.find(c=>c.id===id)?.name_simple??resume.name).catch(fail);return;
    }
    void open(resume,title==="Recite");
  };
  const rows = chapters.filter(c=>hubMatches(c,hubQ,filter,juzs));
  const left = versesLeft(spot?.versesCount??null,spot?.ayah??1);
  const row = (d:Destination,n:string,subtitle:string) => <HubRow key={`${n}:${d.s}:${d.v??1}`} number={n} title={d.label??d.name} subtitle={subtitle} arabic={d.arabic} strip={!d.v||d.v===1?strips.get(d.s):undefined} playing={player.chapter===d.s&&player.playing} loading={pending===d.s||player.chapter===d.s&&player.loading} read={()=>void open(d)} listen={()=>listen(d)} actions={()=>setSheet(d)}/>;
  return <><HomeSky tone="quran"/><main className="quran-hub" data-testid="quran-hub">
    <div className="qh-page">
      <div className="qh-overview" data-testid="quran-hub-overview">
      <PageHeader title="Quran" caption={recitationCaption(today.verses)}/>
      <section className="qh-continue qh-card" aria-label="Continue reading"><div className="qh-continue-title"><BookOpen/><div><strong>Continue</strong>{spot&&<small>Page {spot.page}</small>}</div></div>
        <div className="qh-resume-copy"><h2>{spot?`${spot.name} · Ayah ${spot.ayah}`:"Start with Al-Fatihah"}</h2>{spot&&<p>{spot.percent??"—"}% read{left!==null&&` · ${left} verses left`}</p>}</div>
        <div className="qh-resume-gauge" aria-hidden="true"><svg viewBox="0 0 53 35"><path d="M3.5 27a23 23 0 0 1 46 0" fill="none" stroke="var(--new-home-track)" strokeWidth="7" strokeLinecap="round"/><path d="M3.5 27a23 23 0 0 1 46 0" fill="none" stroke="var(--new-home-gauge-ink)" strokeWidth="7" strokeLinecap="round" pathLength="100" strokeDasharray={`${spot?.percent??0} 100`}/></svg><strong>{spot?.percent??0}%</strong></div>
        <button className="qh-resume" onClick={()=>void open(resume)} disabled={busy}><span>{spot?"Resume Reading":"Start Reading"}</span><ArrowRight size={16}/></button>
      </section>
      <section className="qh-modes" aria-label="Quran modes">{modes.map(({title,caption,icon:Icon})=><button key={title} className="qh-card" onClick={()=>mode(title)} disabled={busy}><Icon/><strong>{title}</strong><small>{caption}</small></button>)}</section>
      <div className="qh-search"><Search/><input aria-label="Search surah, number, or juz" placeholder="Search surah, number, or juz…" value={hubQ} onChange={e=>update({hubQ:e.target.value})}/><SlidersHorizontal/><select aria-label="Filter surahs" value={filter} onChange={e=>update({hubFilter:e.target.value})}><option value="all">All</option><option value="makki">Makki</option><option value="madani">Madani</option></select></div>
      <div className="qh-tabs" role="tablist" aria-label="Quran collections">{HUB_TABS.map(t=><button key={t} role="tab" aria-selected={tab===t} onClick={()=>update({hubTab:t.toLowerCase()})}>{t}</button>)}</div>
      </div>
      <section className="qh-list qh-card" role="tabpanel" aria-label={tab} aria-busy={busy}>
        <div className="qh-list-scroll" data-testid="quran-collection-scroll">
        {chaptersQuery.isPending?<p className="qh-empty">Loading surahs…</p>:chaptersQuery.isError?<div className="qh-empty">Surahs could not be loaded.<button onClick={()=>void chaptersQuery.refetch()}>Try again</button></div>:null}
        {tab==="Surah"&&rows.map(c=>row({s:c.id,name:c.name_simple,arabic:c.name_arabic},String(c.id).padStart(2,"0"),`${c.translated_name.name} · ${c.verses_count} verses · ${c.revelation_place==="makkah"?"Makki":"Madani"}`))}
        {tab==="Surah"&&!chaptersQuery.isPending&&!chaptersQuery.isError&&!rows.length&&<p className="qh-empty">No surahs match your search.</p>}
        {tab==="Juz"&&juzs.filter(j=>!hubQ||queryJuz(hubQ)===j.number||String(j.number)===hubQ||normalizedHubSearch(chapters.find(c=>c.id===j.surah)?.name_simple??"").includes(normalizedHubSearch(hubQ))).filter(j=>filter==="all"||chapters.find(c=>c.id===j.surah)?.revelation_place===(filter==="makki"?"makkah":"madinah")).map(j=>{const c=chapters.find(c=>c.id===j.surah);return row({s:j.surah,v:j.ayah,juz:j.number,name:c?.name_simple??`Surah ${j.surah}`,label:`Juz ${j.number}`,arabic:c?.name_arabic??""},String(j.number).padStart(2,"0"),c?.name_simple??"Loading surah…");})}
        {tab==="Juz"&&juzQuery.isPending&&<p className="qh-empty">Loading juz…</p>}
        {tab==="Juz"&&juzQuery.isError&&<div className="qh-empty">Juz details could not be loaded.<button onClick={()=>void juzQuery.refetch()}>Try again</button></div>}
        {tab==="Bookmarks"&&(bookmarks.length?bookmarks.filter(b=>!hubQ||normalizedHubSearch(b.name).includes(normalizedHubSearch(hubQ))||String(b.s)===hubQ).map(b=>row({...b,name:b.name,arabic:chapters.find(c=>c.id===b.s)?.name_arabic??""},String(b.s).padStart(2,"0"),`Ayah ${b.v} · Page ${b.page}`)):<p className="qh-empty">No bookmarks yet. Tap the bookmark icon while reading.</p>)}
        {tab==="Pages"&&<div className="qh-pages">{Array.from({length:604},(_,i)=>i+1).filter(n=>!hubQ||String(n).includes(hubQ.trim())).map(n=><button key={n} aria-label={`Read page ${n}`} onClick={()=>void openPage(n)} disabled={busy}>{n}</button>)}</div>}
        </div>
      </section>
    </div>
  </main>
  <Dialog open={!!sheet} onOpenChange={value=>{if(!value)setSheet(null);}}><DialogContent className="qh-sheet"><div className="qh-sheet-handle" onPointerDown={e=>{handleStart.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerUp={e=>{const from=handleStart.current;handleStart.current=null;if(from&&dismissDown(e.clientX-from.x,e.clientY-from.y))setSheet(null);}}><i/></div><DialogTitle>{sheet?.name}<span lang="ar" dir="rtl">{sheet?.arabic}</span></DialogTitle><DialogDescription>Choose how you’d like to continue.</DialogDescription>{modes.map(({title,caption,icon:Icon})=><button className="qh-sheet-action" key={title} disabled={busy} onClick={()=>{if(!sheet)return;if(title==="Listen"){listen(sheet);return;}if(title==="Memorize"){setSheet(null);void navigate({to:"/app/hifz"});return;}void open(sheet,title==="Recite");}}><Icon/><span><strong>{title}</strong><small>{caption}</small></span><ArrowRight/></button>)}</DialogContent></Dialog>
  </>;
}