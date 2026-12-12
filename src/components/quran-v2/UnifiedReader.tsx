import { QURAN_API } from "@/lib/qf-base";
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from "react";
import { playQariWord } from "@/lib/recite/qari-word";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {Bookmark,ChevronLeft,Flag,Volume2,Eye,EyeOff,MessageSquareCheck,LayoutGrid,Mic,MoreHorizontal,Pause,Play,Repeat,RotateCcw,Search,Settings2,Square,Users,X} from "lucide-react";
import {toast} from "sonner";
import {Portal} from "@/components/Portal";
import {BottomNav} from "@/components/BottomNav";
import {Button} from "@/components/ui/button";
import {MushafThemeProvider} from "@/components/mushaf/MushafPage";
import {mushafThemeId} from "@/components/recite/mushaf-theme";
import {getPresetId,resolveVisualPhase} from "@/lib/theme-store";
import {findReciter,reciterName,type Chapter} from "@/lib/quran";
import {quranPlayer,useQuranPlayer} from "@/lib/quran-player";
import {loadPageFont,reciteChaptersOptions,reciteDestinationPage,recitePageOptions} from "@/lib/recite/data";
import {pageWords,type Marks,type RecitePage,type ReciteWord} from "@/lib/recite/model";
import type {CheckResult,Elsewhere,FollowPosition,TajweedHint} from "@/lib/hifz-ai";
import {AI_DISCLAIMER} from "@/lib/hifz-ai/notices";
import {play as feedback,cancelHifzFeedback,unlockHifzFeedbackAudio} from "@/lib/hifzHaptics";
import {VoiceBars} from "@/components/quran-voice/VoiceBars";
import {VoiceConsent} from "@/components/quran-voice/VoiceConsent";
import {EchoMode} from "@/components/hifz/EchoMode";
import {SheikhMode} from "@/components/hifz/SheikhMode";
import {ReaderPage} from "./ReaderPage";
import {ReaderMistakes,ReaderNavigation,ReaderReciters,ReaderSettings,ReaderSheet,type ReaderPreferences,type ReadingLocation} from "./ReaderSheets";
import {adjacentPage,continueRanges,micRanges,nextLayout,pageInView,pageRanges,sessionRanges,spreadPages,spreadSwipeDestination,swipeDestination,visiblePageNumber,passageContains,topReadingWord,recitationReadingWord,matchesSurahSearch} from "./reader-rules";
import {useReaderVoice} from "./use-reader-voice";
import {useRecitationAudioSession,withRecitationAudioSession} from "@/lib/recitation-audio-session";
import {SilenceMonitor} from "./SilenceMonitor";
import {debugEnabled} from "@/lib/hifz-debug";
import {extendWindow,openingWindow,preservedScrollOffset,type PageWindow} from "./scroll-window";
import {paintLiveWords} from "./live-marks";
import {MaddMeter} from "./MaddMeter";
import {addedWordKeys,mistakeCount} from "@/components/recite/ai-feedback";
import type {TajweedDispute,TajweedReaderBridge} from "@/lib/tajweed-beta";
import {noteTajweedResult,startTajweedSession} from "@/lib/home/tajweed-day";
import {autoSaveMushaf,cachedJson,verseLocation as offlineVerseLocation,wordLocation} from "@/lib/recite/offline";
import {useDesignV2} from "@/components/design-v2/design-gate";
import { recordRecitation } from "@/lib/recite/mistake-log";
import { isMarkedForReview, markVerseForReview, verseBox, verseKeyOf, verseShareText } from "@/lib/recite/verse-actions";
import { DvAyahMarkSheet, DvHadithSheet, DvTafsirSheet, DvVerseBar, type VerseAnchor } from "@/components/design-v2/VerseActions";
import { AYAH_MARKS_EVENT, readAyahMarks, type AyahMark } from "@/lib/ayah-marks";
import { ReciterPicker } from "@/components/design-v2/ReciterPicker";
import { creditHifzReview } from "@/lib/recite/hifz-credit";
import {DvMicActions,DvSheet,DvOptionsSheet,DvPersonalizeSheet,DvReciteNotice,DvReaderBar,DvReaderHeader,DvMistakesPill,DvMistakesSheet,DvScoreChip,DvSummarySheet} from "@/components/design-v2/ReaderChrome";
import {stuckCandidate,withStuck,withTajweedDefault,DV_STYLE_KEY,DV_SMOOTH_INK,DV_THEME_KEY,dvMushafStyle,dvMushafTheme,type DvMushafStyle,type DvMushafTheme} from "@/components/design-v2/reader-v2-rules";
import "./reader.css";
const verseLocation=offlineVerseLocation;
/** How long a page must stay on screen to count as read. */
const READ_DWELL_MS=4000;
const wordPages=new Map<string,Promise<number>>();
function followLocation(sura:number,aya:number,word:number){const id=`${sura}:${aya}:${word}`;const cached=wordPages.get(id);if(cached)return cached;const load=wordLocation(`${sura}:${aya}`,word);load.catch(()=>wordPages.delete(id));wordPages.set(id,load);return load;}
const DEFAULTS:ReaderPreferences={layout:"Mushaf text",paging:"scroll",size:26,tajweed:false,highlight:true,follow:true,arabic:true,translit:true,translation:true,translitSize:15,translationSize:16,translator:20,english:true,strictHarakat:false};
const EMPTY_MARKS:Marks={};
export type ReaderLesson={pill:ReactNode;marks:Marks;hidden:boolean;stream:MediaStream|null;busy:boolean;mic:()=>void;listen:()=>void;peek:()=>void;onWord:(w:ReciteWord)=>void;overlays:ReactNode;highlight?:string|null;peeked?:boolean;keys?:Set<string>;onSilence?:(last:number)=>void;onPage?:(page:number)=>void;tools?:ReactNode};
const PERSONALIZED_KEY="quran-v2:personalized";
const RECITE_NOTICE_KEY="quran-v2:recite-notice";
const reciteNoticeSeen=()=>{try{return localStorage.getItem(RECITE_NOTICE_KEY)==="1";}catch{return true;}};
export function UnifiedReader({chapterId=1,verse=1,initialPage,initialMode,back,lesson,beta}:{chapterId?:number;verse?:number;initialPage?:number;initialMode?:"follow"|"search"|"smart";back:()=>void;lesson?:ReaderLesson;beta?:TajweedReaderBridge}){
  const client=useQueryClient();const chapters=useQuery(reciteChaptersOptions).data??[];
  const [page,setPage]=useState(initialPage??1),[loaded,setLoaded]=useState(!!initialPage);
  const [pageWindow,setPageWindow]=useState<PageWindow>(()=>openingWindow(initialPage??1));
  const pendingScroll=useRef<{page:number;key?:string;anchor?:string;top:number;landing:boolean;glow?:boolean}|null>(initialPage?{page:initialPage,top:0,landing:true}:null);
  const loadingBefore=useRef(false);
  const [savedPrefs,setPrefs]=useState<ReaderPreferences>({...DEFAULTS,layout:lesson?"Framed mushaf":"Mushaf text",...(beta?{level:"strict" as const,strictHarakat:true}:{})});
  const [theme,setTheme]=useState("original"),[phase,setPhase]=useState<"morning"|"evening">("morning");
  const [chrome,setChrome]=useState(true),[tabbar,setTabbar]=useState(false),[hidden,setHidden]=useState(false),[revealed,setRevealed]=useState<Set<string>>(new Set());
  const [sheet,setSheet]=useState<"navigation"|"settings"|"mistakes"|"more"|"reciter"|"echo"|"sheikh"|"search"|null>(null);
  const [result,setResult]=useState<CheckResult|null>(null),[marks,setMarks]=useState<Marks>({}),[tips,setTips]=useState<TajweedHint[]>([]),[highlight,setHighlight]=useState<string|null>(null);
  const [confirmReset,setConfirmReset]=useState(false),[resetting,setResetting]=useState(false);
  const liveMarks=useRef<Marks>({}),liveTips=useRef<Set<string>>(new Set()),liveAdded=useRef<Set<string>>(new Set()),liveOpener=useRef<{sura:number;state?:"saying"|"said";words?:number}|null>(null),seenAdded=useRef(new Set<string>()),resetPending=useRef(false),sessionPage=useRef<number|null>(null);
  const [elsewhere,setElsewhere]=useState<(Elsewhere & {page:number})|null>(null),[recent,setRecent]=useState<ReadingLocation[]>([]),[bookmarks,setBookmarks]=useState<ReadingLocation[]>([]);
  const [reciter,setReciter]=useState(7),[error,setError]=useState(""),[translationMap,setTranslationMap]=useState<Record<string,string>>({});
  const [hizb,setHizb]=useState(1);
  const designGate=useDesignV2();const design=designGate.enabled&&!lesson&&!beta;const designRef=useRef(design);designRef.current=design;
  // the new design opens one page per screen until the reader picks a mode themselves
  // new design: Pages mode and a page that stays still while audio plays, until the reader picks otherwise
  const prefs=useMemo(()=>design?{...savedPrefs,...(!savedPrefs.pagingChosen?{paging:"swipe" as const}:{}),...(!savedPrefs.followChosen?{follow:false}:{})}:savedPrefs,[design,savedPrefs]);
  const [hifzCredit,setHifzCredit]=useState<number[]>([]);
  // long-press verse bar (design reader): the pressed ayah, where it sits, and the tafsir sheet
  const [verseMenu,setVerseMenu]=useState<{verse:string;page:number;anchor:VerseAnchor;at:number}|null>(null),[tafsirFor,setTafsirFor]=useState<string|null>(null),[hadithFor,setHadithFor]=useState<string|null>(null),[markFor,setMarkFor]=useState<string|null>(null),[ayahMarks,setAyahMarks]=useState<Record<string,AyahMark>>({}),[loopVerse,setLoopVerse]=useState<string|null>(null);
  const [dvTheme,setDvThemeState]=useState<DvMushafTheme>("night"),[dvTextStyle,setDvTextStyleState]=useState<DvMushafStyle>("smooth"),[dvSheet,setDvSheet]=useState<"options"|"personalize"|"notice"|"mic"|"summary"|"mistakes"|null>(null);
  const [dvPractice,setDvPractice]=useState<{page:number;generation:number}|null>(null);
  const dvQariGeneration=useRef(0);
  useEffect(()=>()=>{dvQariGeneration.current++;},[]);
  useEffect(()=>{try{setDvThemeState(dvMushafTheme(localStorage.getItem(DV_THEME_KEY)));setDvTextStyleState(dvMushafStyle(localStorage.getItem(DV_STYLE_KEY)));}catch{/* storage may be restricted */}},[]);
  const setDvTheme=(t:DvMushafTheme)=>{setDvThemeState(t);try{localStorage.setItem(DV_THEME_KEY,t);}catch{/* storage may be restricted */}};
  const setDvTextStyle=(s:DvMushafStyle)=>{setDvTextStyleState(s);try{localStorage.setItem(DV_STYLE_KEY,s);}catch{/* storage may be restricted */}};
  const [readingKey,setReadingKey]=useState(`${chapterId}:${verse}`);
  const selectedReading=useRef<string|null>(`${chapterId}:${verse}`);
  const query=useQuery(recitePageOptions(page));const current=query.data;const currentRef=useRef(current);currentRef.current=current;
  const root=useRef<HTMLDivElement|null>(null),scroll=useRef<HTMLDivElement|null>(null),audio=useRef<HTMLAudioElement|null>(null),jumpTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const pointer=useRef<{x:number;y:number;t:number;axis?:"x"|"y"}|null>(null),seenMarks=useRef(new Map<string,string>());
  const turning=useRef(false),swiped=useRef(false),pageTurn=useRef<HTMLDivElement|null>(null);
  const [turnDirection,setTurnDirection]=useState<"forward"|"backward"|null>(null);
  const visiblePages=useRef(new Map<number,{data:RecitePage;ratio:number}>());
  const locationGeneration=useRef(0),navigationGeneration=useRef(0);
  function viewingPage(){
    const container=scroll.current;if(!container)return currentRef.current;
    const bounds=container.getBoundingClientRect();
    const number=visiblePageNumber([...container.querySelectorAll<HTMLElement>("[data-q2-page]")].map(el=>{const r=el.getBoundingClientRect();return {page:Number(el.dataset.q2Page),top:r.top,bottom:r.bottom};}),bounds.top,bounds.bottom);
    return (number?visiblePages.current.get(number)?.data??client.getQueryData<RecitePage>(recitePageOptions(number).queryKey):undefined)??currentRef.current;
  }
  // the page above the viewed one, when a good part of it is on screen too (it is read first)
  // a page already on screen or fetched (no network): the page the reciter was on before the page turned
  function loadedPage(n:number|null|undefined){if(!n)return undefined;return visiblePages.current.get(n)?.data??client.getQueryData<RecitePage>(recitePageOptions(n).queryKey);}
  function pageAbove(viewed:RecitePage){
    const container=scroll.current;if(!container)return undefined;
    const bounds=container.getBoundingClientRect();
    const rects=[...container.querySelectorAll<HTMLElement>("[data-q2-page]:not(.q2-preview)")].map(el=>{const r=el.getBoundingClientRect();return {page:Number(el.dataset.q2Page),top:r.top,bottom:r.bottom};});
    if(!pageInView(rects,viewed.page-1,bounds.top,bounds.bottom))return undefined;
    return visiblePages.current.get(viewed.page-1)?.data??client.getQueryData<RecitePage>(recitePageOptions(viewed.page-1).queryKey);
  }
  const micStart=useRef<ReturnType<typeof sessionRanges>|null>(null);
  const player=useQuranPlayer();
  const gotoRef=useRef<(s:number,v?:number,p?:number,retain?:boolean)=>Promise<void>>(async()=>{});
  const debugUpdates=useRef<{elapsed:number;result:CheckResult}[]>([]),debugStart=useRef(0);
  const sessionPassages=useRef<ReturnType<typeof pageRanges>>([]);
  const betaTake=useRef<{sessionId:string;sittingId:string;startedAt:string;active:boolean}|null>(null);
  const betaExit=useRef(false);
  const [betaSessionId,setBetaSessionId]=useState("");
  // "Mark when I'm stuck": seconds without moving on, mid-ayah, count as a mistake on that word
  const [stuckKeys,setStuckKeys]=useState<Set<string>>(()=>new Set());
  const moveSig=useRef(""),lastMove=useRef(0),liveWords=useRef<CheckResult["words"]>([]);
  const dwellTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  // Mistake sound timing: instant, once the ayah is finished (gives room to think), or off
  const cueMode=useRef<"instant"|"ayah"|"off">("instant"),heldCue=useRef<"wrong"|"skip"|"small"|null>(null),cueVerse=useRef("");
  const CUE_RANK={small:1,skip:2,wrong:3} as const;
  const cue=(e:"wrong"|"skip"|"small")=>{if(cueMode.current==="off")return;if(cueMode.current==="instant"){feedback(e);return;}if(!heldCue.current||CUE_RANK[e]>CUE_RANK[heldCue.current])heldCue.current=e;};
  const flushCue=()=>{const e=heldCue.current;heldCue.current=null;if(e&&cueMode.current==="ayah")feedback(e);};
  useEffect(()=>()=>{if(dwellTimer.current)clearTimeout(dwellTimer.current);},[]);
  const voice=useReaderVoice({
    update:r=>{if(resetPending.current)return;{const sig=`${r.words.filter(w=>w.status!=="pending").length}|${r.words.find(w=>w.status==="in_progress")?.key??""}`;if(sig!==moveSig.current){moveSig.current=sig;lastMove.current=performance.now();}liveWords.current=r.words;}noteTajweedResult(r);const next:Marks={};for(const w of r.words)next[w.key]=w.status;const rewound=r.words.filter(w=>w.status==="pending"&&liveMarks.current[w.key]&&liveMarks.current[w.key]!=="pending").map(w=>w.key);if(rewound.length){setRevealed(old=>{const fresh=new Set(old);for(const key of rewound)fresh.delete(key);return fresh;});setHighlight(old=>old&&rewound.includes(old)?null:old);}liveMarks.current=next;const added=addedWordKeys(r);liveAdded.current=new Set(added);liveOpener.current={sura:Number((r.startKey||r.words[0]?.key||"").split(":")[0]),state:r.openers?.basmala,words:r.openers?.basmalaWords??0};liveTips.current=new Set((r.polish??[]).flatMap(t=>t.keys));if(root.current)paintLiveWords(root.current,next,true,null,liveAdded.current,liveOpener.current,liveTips.current);{const said=r.words.filter(w=>w.status!=="pending");const verse=said.length?said[said.length-1]!.key.split(":").slice(0,2).join(":"):"";if(verse&&verse!==cueVerse.current){if(cueVerse.current)flushCue();cueVerse.current=verse;}}for(const k of added){if(!seenAdded.current.has(k)){seenAdded.current.add(k);cue("small");}}setResult(r);setMarks(next);if(beta||debugEnabled())debugUpdates.current.push({elapsed:(performance.now()-debugStart.current)/1000,result:structuredClone(r)});for(const w of r.words){if((w.status==="wrong"||w.status==="skipped")&&seenMarks.current.get(w.key)!==w.status)cue(w.status==="wrong"?"wrong":"skip");seenMarks.current.set(w.key,w.status);}},
    elsewhere:p=>{
      const token=++locationGeneration.current;
      if(jumpTimer.current)clearTimeout(jumpTimer.current);
      const viewed=viewingPage();
      if(viewed&&[p,...p.samePhrase].some(location=>passageContains(viewed,location))){setElsewhere(null);return;}
      void followLocation(p.sura,p.aya,p.word).then(destination=>{
        if(token!==locationGeneration.current)return;
        const now=viewingPage();
        if(now&&(now.page===destination||[p,...p.samePhrase].some(location=>passageContains(now,location)))){setElsewhere(null);return;}
        if(adjacentPage(now?.page??page,destination))void gotoRef.current(p.sura,p.aya,destination,true);
        else setElsewhere({...p,page:destination});
      }).catch(()=>setError("Couldn’t locate that ayah. Keep reading or retry."));
    },
    position:(p:FollowPosition)=>{if(!p.locked)return;const token=++locationGeneration.current;setHighlight(p.key);setReadingKey(`${p.sura}:${p.aya}`);void followLocation(p.sura,p.aya,p.word).then(target=>{if(token!==locationGeneration.current)return;if(target!==viewingPage()?.page)void gotoRef.current(p.sura,p.aya,target,false);}).catch(()=>undefined);},
    answer:a=>{const top=a.matches[0];if(a.confident&&top){void gotoRef.current(top.sura,top.aya,undefined,false).then(()=>{const p=currentRef.current;if(p)void withRecitationAudioSession(()=>voiceRef.current.request("smart",sessionRanges(p)));});}else {setError("Not sure yet. Recite a little more.");setSheet("search");}},
  });
  useEffect(()=>{cueMode.current=prefs.mistakeCue??"instant";},[prefs.mistakeCue]);
  useEffect(()=>{if(voice.phase==="finishing"||voice.phase==="idle")flushCue();if(voice.phase==="active"){heldCue.current=null;cueVerse.current="";}},[voice.phase]);
  const stuckPhase=useRef(voice.phase);
  useEffect(()=>{const was=stuckPhase.current;stuckPhase.current=voice.phase;if(voice.phase==="active"&&was!=="active"){setStuckKeys(new Set());setMarkedKeys(new Set());moveSig.current="";lastMove.current=performance.now();liveWords.current=[];}},[voice.phase]);
  useEffect(()=>{
    const secs=prefs.stuckSeconds??0;
    if(!secs||voice.phase!=="active"||voice.mode!=="smart")return;
    const timer=setInterval(()=>{
      if(performance.now()-lastMove.current<secs*1000)return;
      const key=stuckCandidate(liveWords.current);
      lastMove.current=performance.now();
      if(!key)return;
      setStuckKeys(old=>{if(old.has(key))return old;const next=new Set(old);next.add(key);return next;});
      cue("small");
    },400);
    return()=>clearInterval(timer);
  },[prefs.stuckSeconds,voice.phase,voice.mode]);
  // "Mark as a mistake": a word the checker passed but the reciter knows was wrong (tap it after reciting)
  const [markedKeys,setMarkedKeys]=useState<Set<string>>(()=>new Set());
  const [wordMenu,setWordMenu]=useState<ReciteWord|null>(null);
  const judged=useMemo(()=>result?withStuck(withStuck(result,stuckKeys),markedKeys,"marked"):null,[result,stuckKeys,markedKeys]);
  const markMistake=(w:ReciteWord)=>{setWordMenu(null);setMarkedKeys(old=>new Set(old).add(w.key));setMarks(m=>({...m,[w.key]:"wrong"}));liveMarks.current={...liveMarks.current,[w.key]:"wrong"};if(root.current)paintLiveWords(root.current,liveMarks.current,true,null,liveAdded.current,liveOpener.current,liveTips.current);const hit=result?.words.find(x=>x.key===w.key);if(hit)recordRecitation({words:[{...hit,status:"wrong"}]});feedback("small");toast("Marked as a mistake");};
  useRecitationAudioSession(!lesson&&(voice.phase==="loading"||voice.phase==="finishing"||!!voice.stream),lesson?null:voice.stream);
  async function withBetaStrict<T>(call:()=>Promise<T>):Promise<T>{
    if(!beta)return call();
    const key="quran-v2:preferences";let previous:string|null=null;
    try{previous=localStorage.getItem(key);const saved=JSON.parse(previous??"{}");localStorage.setItem(key,JSON.stringify({...saved,level:"strict",strictHarakat:true}));}catch{/* The reader defaults still remain usable. */}
    try{return await call();}finally{try{if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous);}catch{/* Storage can be restricted. */}}
  }
  const requestVoice=(...args:Parameters<typeof voice.request>)=>withRecitationAudioSession(()=>withBetaStrict(()=>voice.request(...args)));
  const voiceRef=useRef(voice);voiceRef.current=voice;
  const paintState=useRef({active:false,highlight:null as string|null});
  paintState.current={active:voice.phase==="active"||voice.phase==="finishing",highlight};
  useLayoutEffect(()=>{
    const node=root.current;if(!node||lesson)return;
    const paint=()=>paintLiveWords(node,liveMarks.current,paintState.current.active,paintState.current.highlight,liveAdded.current,liveOpener.current,liveTips.current);
    paint();const observer=new MutationObserver(paint);observer.observe(node,{childList:true,subtree:true});
    return()=>observer.disconnect();
  },[lesson,marks,highlight,voice.phase,hidden,revealed,prefs.layout,prefs.paging]);
  useEffect(()=>{
    if(lesson||voice.phase!=="active"||voice.mode!=="smart"||sessionPage.current===page)return;
    let canceled=false;let timer:ReturnType<typeof setTimeout>;
    const retarget=async()=>{const viewed=viewingPage();if(canceled||!viewed||viewed.page!==page)return;const ranges=continueRanges(viewed,loadedPage(sessionPage.current));const ok=await withBetaStrict(()=>voiceRef.current.continueAt(ranges));if(canceled)return;if(ok){sessionPage.current=page;sessionPassages.current.push(...ranges);}else timer=setTimeout(()=>void retarget(),200);};
    timer=setTimeout(()=>void retarget(),250);return()=>{canceled=true;clearTimeout(timer);};
  },[page,voice.phase,voice.mode,lesson]);
  async function resetSession(){
    if(resetPending.current)return;resetPending.current=true;setResetting(true);
    try{
      const accepted=await withBetaStrict(()=>voiceRef.current.resetMistakes());
      if(accepted===false)return;
      audio.current?.pause();cancelHifzFeedback();
      liveMarks.current={};liveTips.current=new Set();liveAdded.current=new Set();liveOpener.current=null;seenAdded.current.clear();seenMarks.current.clear();setResult(null);setMarks({});setTips([]);setHighlight(null);setElsewhere(null);locationGeneration.current++;
      debugUpdates.current=[];debugStart.current=performance.now();if(root.current)paintLiveWords(root.current,{},voiceRef.current.phase==="active");
      setConfirmReset(false);
    }finally{resetPending.current=false;setResetting(false);}
  }
  useEffect(()=>{if(voice.phase==="active"&&voice.mode==="smart"){debugStart.current=performance.now();debugUpdates.current=[];sessionPassages.current=micStart.current??(currentRef.current?sessionRanges(currentRef.current):[]);micStart.current=null;if(betaTake.current)betaTake.current.active=true;}},[voice.phase,voice.mode]);
  useEffect(()=>{
    if(!beta||voice.phase!=="idle"||!betaTake.current?.active)return;
    const take=betaTake.current;betaTake.current=null;
    if(voice.recording&&result&&sessionPassages.current.length)beta.onTake({sessionId:take.sessionId,sittingId:take.sittingId,startedAt:take.startedAt,recording:voice.recording,result:structuredClone(result),passages:[...sessionPassages.current],updates:[...debugUpdates.current],duration:Math.max(0,Math.round((Date.now()-Date.parse(take.startedAt))/1000))});
    if(betaExit.current){betaExit.current=false;back();}
  },[voice.phase,voice.recording,result,beta,back]);
  useEffect(()=>{
    if(!beta)return;
    const saveBeforeLeaving=()=>{if(voiceRef.current.phase==="active")void voiceRef.current.stop();};
    window.addEventListener("pagehide",saveBeforeLeaving);
    return()=>window.removeEventListener("pagehide",saveBeforeLeaving);
  },[beta]);
  useEffect(()=>{
    try{const saved=JSON.parse(localStorage.getItem(beta?"tajweed:reader-preferences":"quran-v2:preferences")??"null");if(saved)setPrefs(withTajweedDefault({...DEFAULTS,...saved,layout:lesson?"Framed mushaf":beta?"Mushaf text":saved.layout??"Mushaf text",...(beta?{level:"strict" as const,strictHarakat:true}:{})}));else setPrefs(old=>withTajweedDefault(old,beta?{level:"strict",strictHarakat:true}:{}));setRecent(JSON.parse(localStorage.getItem("quran-v2:recent")??"[]"));setBookmarks(JSON.parse(localStorage.getItem("quran-v2:bookmarks")??"[]"));const p=JSON.parse(localStorage.getItem("adhkar:quran")??"{}");setReciter(p.reciter??7);}catch{/* Defaults remain usable. */}
    const sync=()=>{setTheme(mushafThemeId(getPresetId()));setPhase(resolveVisualPhase("/app/quran"));};sync();
    window.addEventListener("adhkar:theme-change",sync);window.addEventListener("adhkar:visual-phase-change",sync);
    return()=>{window.removeEventListener("adhkar:theme-change",sync);window.removeEventListener("adhkar:visual-phase-change",sync);};
  },[]);
  const change=(p:Partial<ReaderPreferences>)=>setPrefs(old=>{const next=withTajweedDefault(old,{...p,...("paging" in p?{pagingChosen:true}:{}),...("follow" in p?{followChosen:true}:{}),...(beta?{level:"strict" as const,strictHarakat:true}:{})});localStorage.setItem(beta?"tajweed:reader-preferences":"quran-v2:preferences",JSON.stringify(next));return next;});
  async function go(s:number,v=1,p?:number,retain=false){
    const navigation=++navigationGeneration.current;locationGeneration.current++;
    if(jumpTimer.current)clearTimeout(jumpTimer.current);setElsewhere(null);setSheet(null);setError("");
    try{const destination=p??(v>1?(await verseLocation(`${s}:${v}`)).page:await reciteDestinationPage("surah",s));if(!destination)throw new Error("Missing page");
      const data=await client.ensureQueryData(recitePageOptions(destination));if(navigation!==navigationGeneration.current)return;currentRef.current=data;setPage(destination);setPageWindow(openingWindow(destination));setLoaded(true);if(lesson)lesson.onPage?.(destination);
      const selected=data.verses.find(ayah=>ayah.chapter===s&&ayah.number===v)??data.verses[0];
      selectedReading.current=selected?.key??null;if(selected)setReadingKey(selected.key);
      pendingScroll.current=designRef.current?(v>1?{page:destination,key:selected?.words.find(w=>!w.end)?.key,top:12,landing:true,glow:true}:p?{page:destination,top:0,landing:true}:{page:destination,anchor:`[data-q2-surah="${s}"]`,top:12,landing:true}):{page:destination,key:selected?.words.find(w=>!w.end)?.key,top:0,landing:true};
      if(retain){const ranges=continueRanges(data,loadedPage(sessionPage.current));sessionPassages.current.push(...ranges);if(await withBetaStrict(()=>voiceRef.current.continueAt(ranges)))sessionPage.current=destination;}
    }catch{setError("Couldn’t open that passage. Please try again.");}
  }
  gotoRef.current=go;
  /** Continue lands softly: the saved ayah's line glows for 1.5s. */
  const glowLine=(word:HTMLElement)=>{const line=word.closest<HTMLElement>(".q2-line");if(!line||!designRef.current)return;line.setAttribute("data-dv-landed","");window.setTimeout(()=>line.removeAttribute("data-dv-landed"),1500);};
  useEffect(()=>{if(initialPage){setPage(initialPage);setPageWindow(openingWindow(initialPage));pendingScroll.current={page:initialPage,top:0,landing:true};setLoaded(true);}else void go(chapterId,verse);},[chapterId,verse,initialPage]);
  const started=useRef(false);
  // New design, page by page: a vertical drag gives a little (rubber band) and then shows a calm hint that
  // pages turn sideways, instead of nothing happening.
  const [pullHint,setPullHint]=useState(false);
  useEffect(()=>{
    const box=scroll.current;if(!box||!design||prefs.paging!=="swipe")return;
    let y0:number|null=null,x0=0,pulled=0,hintTimer:ReturnType<typeof setTimeout>|undefined;
    const target=()=>pageTurn.current;
    const startT=(e:TouchEvent)=>{const t=e.touches[0];if(e.touches.length!==1||!t)return;y0=t.clientY;x0=t.clientX;pulled=0;};
    const moveT=(e:TouchEvent)=>{const t=e.touches[0];if(y0===null||!t)return;const dy=t.clientY-y0,dx=t.clientX-x0;if(Math.abs(dy)<Math.abs(dx)*1.2)return;
      const atTop=box.scrollTop<=0,atBottom=box.scrollTop+box.clientHeight>=box.scrollHeight-1;if(!((dy>0&&atTop)||(dy<0&&atBottom))){pulled=0;return;}
      pulled=Math.sign(dy)*Math.min(44,Math.abs(dy)*.28);target()?.style.setProperty("--q2-pull",`${pulled}px`);};
    const endT=()=>{if(y0===null)return;y0=null;target()?.style.removeProperty("--q2-pull");if(Math.abs(pulled)>=18){setPullHint(true);clearTimeout(hintTimer);hintTimer=setTimeout(()=>setPullHint(false),2200);}pulled=0;};
    box.addEventListener("touchstart",startT,{passive:true});box.addEventListener("touchmove",moveT,{passive:true});box.addEventListener("touchend",endT);box.addEventListener("touchcancel",endT);
    return()=>{clearTimeout(hintTimer);box.removeEventListener("touchstart",startT);box.removeEventListener("touchmove",moveT);box.removeEventListener("touchend",endT);box.removeEventListener("touchcancel",endT);};
  },[design,prefs.paging,loaded]);
  // New design: the first time the reader opens (not straight into reciting), offer "Personalize your mushaf" once.
  useEffect(()=>{if(!design||!loaded||initialMode)return;try{if(localStorage.getItem(PERSONALIZED_KEY))return;}catch{return;}const t=setTimeout(()=>setDvSheet(s=>s??"personalize"),650);return()=>clearTimeout(t);},[design,loaded,initialMode]);
  const personalized=()=>{try{localStorage.setItem(PERSONALIZED_KEY,"1");}catch{/* storage may be restricted */}};
  useEffect(()=>{if(loaded&&current&&initialMode&&!started.current){started.current=true;if(design&&initialMode==="smart"&&!reciteNoticeSeen()){setDvSheet("notice");return;}void requestVoice(initialMode,pageRanges(current));}},[loaded,current,initialMode]);
  useEffect(()=>{autoSaveMushaf();},[]);
  useEffect(()=>{if(voice.phase==="active")startTajweedSession();},[voice.phase]);
  useEffect(()=>()=>{if(jumpTimer.current)clearTimeout(jumpTimer.current);audio.current?.pause();cancelHifzFeedback();},[]);
  useEffect(()=>{
    if(!result||!current)return;let alive=true;
    void import("@/lib/hifz-ai").then(engine=>engine.tajweedHints(result,pageRanges(current),3)).then(t=>{if(alive)setTips(t);}).catch(()=>undefined);
    return()=>{alive=false;};
  },[result,current]);
  useEffect(()=>{
    if(prefs.translator===20||!current){setTranslationMap({});return;}let canceled=false;
    void cachedJson<{verses:{verse_key:string;translations?:{text:string}[]}[]}>(`${QURAN_API}/verses/by_page/${page}?translations=${prefs.translator}&per_page=50`).then((data:{verses:{verse_key:string;translations?:{text:string}[]}[]})=>{if(!canceled)setTranslationMap(Object.fromEntries(data.verses.map(v=>[v.verse_key,(v.translations?.[0]?.text??"").replace(/<[^>]*>/g,"")])));}).catch(()=>setError("Translation couldn’t load. Sahih International remains available."));return()=>{canceled=true;};
  },[page,prefs.translator,current]);
  useEffect(()=>{
    if(!prefs.highlight||!player.pos.key)return;setHighlight(player.pos.word?`${player.pos.key}:${player.pos.word}`:null);
    if(prefs.follow&&player.playing){const element=root.current?.querySelector(`[data-q2-word="${player.pos.key}:${player.pos.word}"]`);element?.scrollIntoView({behavior:"smooth",block:"center"});if(!element)void verseLocation(player.pos.key).then(v=>{if(v.page&&v.page!==page)void go(0,1,v.page);}).catch(()=>undefined);}
  },[player.pos.key,player.pos.word,prefs.highlight,prefs.follow]);
  useEffect(()=>{
    if(voice.phase!=="active")return;let wake:WakeLockSentinel|undefined;
    void navigator.wakeLock?.request("screen").then(w=>{wake=w;}).catch(()=>undefined);return()=>{void wake?.release();};
  },[voice.phase]);
  const visible=useCallback((candidate:RecitePage,ratio:number)=>{
    visiblePages.current.set(candidate.page,{data:candidate,ratio});
    if(pendingScroll.current)return;
    const p=viewingPage();if(!p)return;
    if(!selectedReading.current){const container=scroll.current;if(container){const bounds=container.getBoundingClientRect();const key=topReadingWord([...container.querySelectorAll<HTMLElement>(`[data-q2-page="${p.page}"] [data-q2-word]`)].map(el=>{const r=el.getBoundingClientRect();return {key:el.dataset.q2Word??"",top:r.top,bottom:r.bottom};}),bounds.top,bounds.bottom);if(key)setReadingKey(key.split(":").slice(0,2).join(":"));}}
    if(currentRef.current?.page===p.page)return;
    locationGeneration.current++;if(jumpTimer.current)clearTimeout(jumpTimer.current);setElsewhere(null);
    const v=p.verses[0];if(!v)return;currentRef.current=p;setPage(p.page);
    if(lesson)return;
    const location={s:v.chapter,v:v.number,page:p.page,name:chapters.find(c=>c.id===v.chapter)?.name_simple??"Quran"};
    // Only a page actually read counts as reading progress: one opened by mistake or passed while jumping
    // (search, Go to) is not saved unless it stays on screen for a few seconds.
    if(dwellTimer.current)clearTimeout(dwellTimer.current);
    dwellTimer.current=setTimeout(()=>{
      if(currentRef.current?.page!==p.page)return;
      setRecent(old=>{const next=[location,...old.filter(r=>r.page!==p.page)].slice(0,12);localStorage.setItem("quran-v2:recent",JSON.stringify(next));return next;});
      if(!quranPlayer.get().playing)localStorage.setItem("adhkar:quran:last",JSON.stringify({...location,mode:"read"}));
    },READ_DWELL_MS);
  },[chapters,lesson]);
  const removeRecent=(page:number)=>setRecent(old=>{const next=old.filter(r=>r.page!==page);try{localStorage.setItem("quran-v2:recent",JSON.stringify(next));const top=next[0];if(top)localStorage.setItem("adhkar:quran:last",JSON.stringify({...top,mode:"read"}));else localStorage.removeItem("adhkar:quran:last");}catch{/* storage blocked */}return next;});
  const liveReading=recitationReadingWord(current?.verses.flatMap(v=>v.words)??[],lesson?.marks??marks);
  const activeKey=(lesson?.stream||voice.phase==="active")?liveReading?.verse??readingKey:readingKey;
  const first=current?.verses.find(v=>v.key===activeKey)??current?.verses[0];
  const readingChapter=Number(activeKey.split(":")[0]);
  useEffect(()=>{let alive=true;if(activeKey)void verseLocation(activeKey).then(v=>{if(alive)setHizb(v.hizb);}).catch(()=>undefined);return()=>{alive=false;};},[activeKey]);
  const name=readingChapter===1?"Al-Fātiḥah":chapters.find(c=>c.id===readingChapter)?.name_simple??"Quran";
  const singlePage=prefs.paging==="swipe"||prefs.layout==="Framed mushaf";
  // iPad / wide landscape: two pages side by side like an open mushaf (odd page on the right)
  const [wide,setWide]=useState(false);
  useEffect(()=>{const mq=window.matchMedia("(min-width: 900px) and (min-height: 600px) and (orientation: landscape)");const on=()=>setWide(mq.matches);on();mq.addEventListener("change",on);return()=>mq.removeEventListener("change",on);},[]);
  const spread=design&&wide&&singlePage&&prefs.layout!=="Translation"&&!lesson;
  const swipeTo=(p:number,dx:number,dy:number)=>spread?spreadSwipeDestination(p,dx,dy):swipeDestination(p,dx,dy);
  // The browser's own anchoring is disabled: restore the same page/word's pixel
  // position after prepends, including asynchronous font/content layout changes.
  useLayoutEffect(()=>{
    const container=scroll.current,body=pageTurn.current;if(!container||!body)return;
    let frame=0;
    const restore=()=>{
      const pending=pendingScroll.current;if(!pending)return;
      const article=body.querySelector<HTMLElement>(`[data-q2-page="${pending.page}"]`);
      const target=pending.anchor?article?.querySelector<HTMLElement>(pending.anchor)??article:pending.key?article?.querySelector<HTMLElement>(`[data-q2-word="${pending.key}"]`):article;
      if(!target)return;
      const top=target.getBoundingClientRect().top-container.getBoundingClientRect().top;
      container.scrollTop=preservedScrollOffset(container.scrollTop,pending.top,top);
      const ready=[...body.querySelectorAll<HTMLElement>("[data-q2-page]")].every(el=>el.querySelector(".q2-page-body"));
      if(ready){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
        if(pendingScroll.current!==pending)return;
        container.scrollTop=preservedScrollOffset(container.scrollTop,pending.top,target.getBoundingClientRect().top-container.getBoundingClientRect().top);
        pendingScroll.current=null;const viewed=viewingPage();if(viewed)visible(viewed,1);if(pending.glow)glowLine(target);
      });}
    };
    const resize=new ResizeObserver(restore),mutation=new MutationObserver(restore);
    resize.observe(body);mutation.observe(body,{childList:true,subtree:true});restore();
    return()=>{resize.disconnect();mutation.disconnect();cancelAnimationFrame(frame);};
  },[pageWindow,singlePage,page,loaded,prefs.layout,visible]);
  async function loadEarlier(){
    const container=scroll.current;
    if(!container||singlePage||pageWindow.first===1||pendingScroll.current||loadingBefore.current)return;
    loadingBefore.current=true;const generation=navigationGeneration.current;
    const next=extendWindow(pageWindow,"before");
    try{
      await Promise.all(Array.from({length:pageWindow.first-next.first},(_,i)=>next.first+i).map(async n=>{
        await client.ensureQueryData(recitePageOptions(n));if(prefs.layout!=="Translation")await loadPageFont(n);
      }));
      if(generation!==navigationGeneration.current)return;
      const viewed=viewingPage();const article=container.querySelector<HTMLElement>(`[data-q2-page="${viewed?.page}"]`);if(!article)return;
      pendingScroll.current={page:Number(article.dataset.q2Page),top:article.getBoundingClientRect().top-container.getBoundingClientRect().top,landing:false};
      setPageWindow(old=>({...old,first:next.first}));
    }catch{setError("Couldn’t load earlier pages. Scroll up to retry.");}finally{loadingBefore.current=false;}
  }
  useEffect(()=>{
    const node=root.current?.querySelector(".q2-load-next");if(!node||prefs.paging==="swipe"||prefs.layout==="Framed mushaf")return;
    const observer=new IntersectionObserver(entries=>{if(!pendingScroll.current&&entries.some(e=>e.isIntersecting))setPageWindow(old=>extendWindow(old,"after"));},{root:scroll.current,rootMargin:"250px"});observer.observe(node);return()=>observer.disconnect();
  },[pageWindow,prefs.layout,prefs.paging]);
  useEffect(()=>{if(!singlePage)return;for(const n of spread?[page-2,page-1,page+1,page+2,page+3]:[page-1,page+1])if(n>=1&&n<=604){void client.prefetchQuery(recitePageOptions(n));if(prefs.layout!=="Translation")void loadPageFont(n);}},[page,singlePage,spread,client,prefs.layout]);
  useEffect(()=>{pendingScroll.current={page,top:0,landing:true};setPageWindow(openingWindow(page));},[prefs.paging,prefs.layout]);
  const pages=spread?spreadPages(page):singlePage?[page]:Array.from({length:pageWindow.last-pageWindow.first+1},(_,i)=>pageWindow.first+i);
  async function turn(destination:number,dx:number){
    if(turning.current||destination===page)return;
    turning.current=true;
    try{
      await Promise.all([client.ensureQueryData(recitePageOptions(destination)),prefs.layout!=="Translation"?loadPageFont(destination):Promise.resolve()]);
      setTurnDirection(dx>0?"forward":"backward");
      await go(0,1,destination);
      scroll.current?.scrollTo({top:0});
    }finally{pageTurn.current?.style.removeProperty("--q2-drag");turning.current=false;}
  }
  const words=current?pageWords(current):[];
  const reveal=(ayah:boolean)=>{const pending=words.find(w=>!revealed.has(w.key));if(!pending)return;setRevealed(old=>{const next=new Set(old);for(const w of words)if(w.key===pending.key||(ayah&&w.verse===pending.verse))next.add(w.key);return next;});feedback("reveal");};
  const wordAction=useRef<(w:ReciteWord)=>void>(()=>{});
  wordAction.current=w=>{const status=result?.words.find(x=>x.key===w.key)?.status;if(design&&!lesson&&voice.phase!=="active"&&voice.mode==="smart"&&(status==="correct"||status==="unsure")&&!markedKeys.has(w.key)){setWordMenu(w);return;}if(lesson)lesson.onWord(w);else if(hidden)reveal(false);else{setChrome(v=>!v);if(!beta&&!design)setTabbar(chrome);}};
  const onReaderWord=useCallback((w:ReciteWord)=>wordAction.current(w),[]);
  const play=()=>{if(lesson){lesson.listen();return;}if(player.playing){quranPlayer.pause();quranPlayer.repeatVerse(null);setLoopVerse(null);return;}voice.cancel();if(first)void quranPlayer.select(reciter,first.chapter,name,true,first.key).catch(()=>setError("This reciter’s audio is unavailable. Choose another reciter."));};
  const correct=(key:string)=>{audio.current?.pause();const w=words.find(w=>w.key===key);void playQariWord(key,{url:w?.audio,onAudio:a=>{audio.current=a;}}).then(ok=>{if(!ok)setError("Tap again to play this word.");});};
  const bookmark=()=>{if(!first)return;const r={s:first.chapter,v:first.number,page,name};setBookmarks(old=>{const next=old.some(b=>b.page===page)?old.filter(b=>b.page!==page):[r,...old];localStorage.setItem("quran-v2:bookmarks",JSON.stringify(next));return next;});toast("Bookmark updated");};
  // Check a recording (a student's voice note, an older recitation): same checker, fed from the file
  const checkRecording=(file:Blob)=>{if(voice.phase==="active"||lesson)return;const viewed=viewingPage();if(!viewed)return;currentRef.current=viewed;sessionPage.current=viewed.page;setPage(viewed.page);seenMarks.current.clear();liveMarks.current={};liveTips.current=new Set();setMarks({});setResult(null);setTips([]);setHighlight(null);locationGeneration.current++;setElsewhere(null);if(jumpTimer.current)clearTimeout(jumpTimer.current);const ranges=micRanges(viewed,pageAbove(viewed));micStart.current=ranges;void voice.request("smart",ranges,file);};
  const mic=()=>{unlockHifzFeedbackAudio();if(lesson){lesson.mic();return;}if(design&&voice.phase!=="active"&&!reciteNoticeSeen()){setDvSheet("notice");return;}if(voice.phase==="active")void voice.stop();else {const viewed=viewingPage();if(viewed){currentRef.current=viewed;sessionPage.current=viewed.page;setPage(viewed.page);seenMarks.current.clear();liveMarks.current={};liveTips.current=new Set();setMarks({});setResult(null);setTips([]);setHighlight(null);locationGeneration.current++;setElsewhere(null);if(jumpTimer.current)clearTimeout(jumpTimer.current);const ranges=micRanges(viewed,pageAbove(viewed));micStart.current=ranges;if(beta){const sessionId=crypto.randomUUID(),startedAt=new Date().toISOString();betaTake.current={sessionId,sittingId:beta.sittingId,startedAt,active:false};setBetaSessionId(sessionId);beta.onTakeStart({sessionId,sittingId:beta.sittingId,startedAt,passages:ranges});}void requestVoice("smart",ranges);}}};
  async function dvMistakeJump(key:string,practise:boolean){
    const [s,v]=key.split(":").map(Number);if(!s||!v)return;
    dvQariGeneration.current++;audio.current?.pause();setDvSheet(null);setDvPractice(null);
    if(practise){unlockHifzFeedbackAudio();quranPlayer.pause();voice.cancel();setResult(null);setTips([]);}
    const generation=navigationGeneration.current+1;
    await go(s,v);
    const target=currentRef.current;
    if(practise&&navigationGeneration.current===generation&&target?.verses.some(ayah=>ayah.key===key))setDvPractice({page:target.page,generation});
  }
  // Wait for the destination's committed page, so the normal mic reads the new visible passage.
  useEffect(()=>{
    if(!dvPractice)return;
    if(!design||navigationGeneration.current!==dvPractice.generation){setDvPractice(null);return;}
    if(page!==dvPractice.page||current?.page!==dvPractice.page)return;
    setDvPractice(null);mic();
  },[dvPractice,design,page,current]);
  async function dvMistakeQari(key:string){
    const generation=++dvQariGeneration.current;audio.current?.pause();quranPlayer.pause();
    try{
      const parts=key.split(":");const position=Number(parts[2]);if(!position)throw new Error("Missing word");
      // the word's clip, or the same word cut from the full recitation when Quran.com has no clip for it (lib/recite/qari-word)
      const ok=await playQariWord(key,{onAudio:a=>{if(generation===dvQariGeneration.current)audio.current=a;else a.pause();}});
      if(!ok)throw new Error("Missing word audio");
    }catch{if(generation===dvQariGeneration.current)toast("Couldn’t play this word. Please try again.");}
  }
  const leaveReader=()=>{if(beta&&(voice.phase==="active"||voice.phase==="finishing")){betaExit.current=true;if(voice.phase==="active")void voice.stop();return;}voice.cancel();back();};
  const prevPhase=useRef(voice.phase);
  // Long press (~0.45 s, finger still) on a word opens the verse bar for its ayah; the tap that ends it is swallowed.
  useEffect(()=>{const el=root.current;if(!el||!design||lesson)return;let timer:ReturnType<typeof setTimeout>|null=null,start:{x:number;y:number}|null=null,fired=false;
    const clear=()=>{if(timer)clearTimeout(timer);timer=null;start=null;};
    const open=(target:HTMLElement,x:number)=>{const word=target.closest<HTMLElement>("[data-q2-word]");const pageEl=target.closest<HTMLElement>("[data-q2-page]");if(!word?.dataset.q2Word)return false;const verse=verseKeyOf(word.dataset.q2Word);const pg=Number(pageEl?.dataset.q2Page)||page;const box=verseBox(el,verse,pg);if(!box)return false;fired=true;navigator.vibrate?.(8);setVerseMenu({verse,page:pg,anchor:box,at:x});return true;};
    const down=(e:PointerEvent)=>{fired=false;if(e.button!==0||!(e.target as HTMLElement).closest("[data-q2-word]"))return;start={x:e.clientX,y:e.clientY};const t=e.target as HTMLElement,x=e.clientX;timer=setTimeout(()=>{timer=null;open(t,x);},450);};
    const move=(e:PointerEvent)=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)clear();};
    const swallow=(e:Event)=>{if(fired){e.preventDefault();e.stopPropagation();fired=false;}};
    const up=(e:PointerEvent)=>{clear();if(fired)e.stopPropagation();};
    const context=(e:MouseEvent)=>{const t=e.target as HTMLElement;if(t.closest("[data-q2-word]")){e.preventDefault();clear();open(t,e.clientX);}};
    el.addEventListener("pointerdown",down,true);el.addEventListener("pointermove",move,true);el.addEventListener("pointerup",up,true);el.addEventListener("pointercancel",clear,true);el.addEventListener("click",swallow,true);el.addEventListener("contextmenu",context,true);
    return()=>{clear();el.removeEventListener("pointerdown",down,true);el.removeEventListener("pointermove",move,true);el.removeEventListener("pointerup",up,true);el.removeEventListener("pointercancel",clear,true);el.removeEventListener("click",swallow,true);el.removeEventListener("contextmenu",context,true);};
  },[design,lesson,page]);
  // the pressed ayah glows while its bar is open
  // personal highlights and notes on ayat (see lib/ayah-marks): painted onto whatever pages are on screen
  useEffect(()=>{const read=()=>setAyahMarks(readAyahMarks());read();window.addEventListener(AYAH_MARKS_EVENT,read);return()=>window.removeEventListener(AYAH_MARKS_EVENT,read);},[]);
  useEffect(()=>{
    const el=root.current;if(!el||!design)return;
    let frame=0;
    const paint=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
      el.querySelectorAll(".dv-hl,.dv-has-note").forEach(n=>n.classList.remove("dv-hl","dv-hl-slate","dv-hl-sky","dv-hl-rose","dv-hl-lilac","dv-has-note"));
      for(const [verse,m] of Object.entries(ayahMarks)){
        const words=[...el.querySelectorAll<HTMLElement>(`[data-q2-word^="${verse}:"]`)];
        if(m.color)words.forEach(n=>n.classList.add("dv-hl",`dv-hl-${m.color}`));
        if(m.note)words[words.length-1]?.classList.add("dv-has-note");
      }
    });};
    paint();const mo=new MutationObserver(m=>{if(m.some(r=>r.addedNodes.length))paint();});mo.observe(el,{childList:true,subtree:true});
    return()=>{mo.disconnect();cancelAnimationFrame(frame);};
  },[ayahMarks,design,page]);
  useEffect(()=>{if(!verseMenu||!root.current)return;const els=[...root.current.querySelectorAll<HTMLElement>(`[data-q2-page="${verseMenu.page}"] [data-q2-word^="${verseMenu.verse}:"]`)];els.forEach(e=>e.classList.add("dv-verse-picked"));return()=>els.forEach(e=>e.classList.remove("dv-verse-picked"));},[verseMenu]);
  const surahTitle=(sura:number)=>sura===1?"Al-Fātiḥah":chapters.find(c=>c.id===sura)?.name_simple??"Surah";
  const playVerse=(verse:string,loop:boolean)=>{voice.cancel();const sura=Number(verse.split(":")[0]);quranPlayer.repeatVerse(loop?verse:null);setLoopVerse(loop?verse:null);
    if(player.chapter===sura&&player.audio)quranPlayer.play(verse);else void quranPlayer.select(reciter,sura,surahTitle(sura),true,verse).catch(()=>setError("This reciter’s audio is unavailable. Choose another reciter."));};
  const verseBookmarked=(verse:string)=>{const [s0,v0]=verse.split(":").map(Number);return bookmarks.some(b=>b.s===s0&&b.v===v0);};
  const toggleVerseBookmark=(verse:string,pg:number)=>{const [s0,v0]=verse.split(":").map(Number);setBookmarks(old=>{const has=old.some(b=>b.s===s0&&b.v===v0);const next=has?old.filter(b=>!(b.s===s0&&b.v===v0)):[{s:s0!,v:v0!,page:pg,name:surahTitle(s0!)},...old];try{localStorage.setItem("quran-v2:bookmarks",JSON.stringify(next));}catch{/* storage blocked */}toast(has?"Bookmark removed":`Saved ${verse}`);return next;});};
  useEffect(()=>{const was=prevPhase.current;prevPhase.current=voice.phase;if(design&&voice.mode==="smart"&&(was==="active"||was==="finishing")&&voice.phase!=="active"&&voice.phase!=="finishing"&&judged?.words.some(w=>w.status==="correct"||w.status==="wrong"||w.status==="skipped")){
    // keep what was missed (and drop what was fixed) on the device; a recitation from memory reviews covered hifz pages
    recordRecitation(judged);setHifzCredit([]);void creditHifzReview(result,hidden).then(setHifzCredit).catch(()=>{});
    setChrome(true);setDvSheet("summary");}},[voice.phase,voice.mode,design,result,judged]);
  const dvPalette=dvTheme==="night"?{paper:"#0D171F",ink:dvTextStyle!=="printed"?DV_SMOOTH_INK.night:"#E6E0D2",olive:"#8D9EA6",control:"#16212B"}:dvTheme==="white"?{paper:"#FFFFFF",ink:DV_SMOOTH_INK.white,olive:"var(--reader-opening-olive)",control:"#FFFFFF"}:{paper:"#FBF7EE",ink:dvTextStyle!=="printed"?DV_SMOOTH_INK.paper:"#1B1B1B",olive:"var(--reader-opening-olive)",control:"#FBF7EE"};
  const dvStyle=design?{"--m-bg":dvPalette.paper,"--m-paper":dvPalette.paper,"--m-ink":dvPalette.ink,"--q2-paper":dvPalette.paper,"--q2-ink":dvPalette.ink,"--q2-olive":dvPalette.olive,"--q2-control":dvPalette.control,"--reader-opening-paper":dvPalette.paper,"--reader-opening-ink":dvPalette.ink,"--rc-ink":dvPalette.ink,"--rc-paper":dvPalette.paper,background:dvPalette.paper,color:dvPalette.ink} as import("react").CSSProperties:undefined;
  const dispute=beta?async(input:Omit<TajweedDispute,"sessionId">)=>{if(!betaSessionId)throw new Error("Start a recitation first.");await beta.onDispute({...input,sessionId:betaSessionId});}:undefined;
  return <Portal><MushafThemeProvider theme={design?"original":theme} mode={design?(dvTheme==="night"?"evening":"morning"):phase} style={dvStyle} className={`q2-reader ${design?`dv-reader dv-mushaf-${dvTheme} dv-style-${dvTextStyle} mushaf-${dvTheme} ${voice.phase==="active"?"dv-is-reciting":""}`:""} ${beta?"q2-student-reader":""} q2-theme-${theme} q2-phase-${phase} ${chrome?"q2-chrome-visible":""}`}><div ref={root}>
    {design?<><DvReaderHeader name={name} juz={first?.juz??1} page={page} back={leaveReader} goTo={()=>setSheet("navigation")}/><div className="dv-score-row">{voice.phase==="active"&&voice.mode==="smart"&&<DvScoreChip result={result}/>}{voice.mode==="smart"&&result&&page===sessionPage.current&&<DvMistakesPill mistakes={mistakeCount(judged)} tips={tips.length} open={()=>{setChrome(true);setDvSheet("summary");}}/>}</div></>:<header className="q2-topbar" inert={!chrome}><div className="q2-header-left"><Button variant="ghost" size="icon" aria-label={beta?"Back to Tajweed beta":"Back to Quran"} onClick={leaveReader}><ChevronLeft/></Button></div><Button variant="ghost" className="q2-location" onClick={()=>beta?leaveReader():setSheet("navigation")}>{voice.phase==="active"&&voice.mode==="follow"?"Following the imam":<>{name}<small>Page {page} · Juz {first?.juz??1} · Hizb {hizb}</small></>}</Button><div className="q2-header-right">{!beta&&<Button variant="ghost" size="icon" aria-label="Search Quran" onClick={()=>setSheet("search")}><Search size={22}/></Button>}<Button variant="ghost" size="icon" aria-label="Reading appearance" onClick={()=>setSheet("settings")}>Aa</Button></div></header>}
    {beta&&<Button variant="ghost" className="q2-beta-chip" onClick={beta.onEditProfile}>Beta · {beta.testerName}{beta.hasNewNotes&&<span aria-label="New teacher notes"/>}</Button>}
    {lesson&&<><div className="q2-lesson-pill">{lesson.pill}</div><div className="q2-lesson-tools">{lesson.tools}</div><SilenceMonitor stream={lesson.stream} onSilence={last=>lesson.onSilence?.(last)}/></>}
    <div className={`q2-scroll ${singlePage?"q2-paged":""}`} ref={scroll}
      onScroll={()=>{const p=viewingPage();if(p)visible(p,1);if((scroll.current?.scrollTop??Infinity)<250)void loadEarlier();}}
      onWheel={()=>{selectedReading.current=null;}}
      onKeyDown={e=>{if(["ArrowDown","ArrowUp","PageDown","PageUp","Home","End"," "].includes(e.key))selectedReading.current=null;}}
      onPointerDownCapture={e=>{if(turning.current)return;swiped.current=false;pointer.current={x:e.clientX,y:e.clientY,t:e.timeStamp};}}
      onPointerMove={e=>{const p=pointer.current;if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;if(Math.abs(dy)>10)selectedReading.current=null;if(!singlePage)return;if(!p.axis&&Math.hypot(dx,dy)>10)p.axis=Math.abs(dx)>Math.abs(dy)*1.3?"x":"y";if(p.axis!=="x")return;swiped.current=true;e.currentTarget.setPointerCapture(e.pointerId);const atEnd=swipeDestination(page,dx,0)===page;pageTurn.current?.style.setProperty("--q2-drag",`${dx*(atEnd?.15:design?1:.65)}px`);}}
      onPointerCancel={()=>{pointer.current=null;pageTurn.current?.style.removeProperty("--q2-drag");}}
      onPointerUpCapture={e=>{const p=pointer.current;pointer.current=null;if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;pageTurn.current?.style.removeProperty("--q2-drag");if(singlePage&&swiped.current){e.stopPropagation();void turn(swipeTo(page,dx,dy),dx);return;}if(!(e.target as HTMLElement).closest("button")&&Math.hypot(dx,dy)<10&&e.timeStamp-p.t<300){setChrome(v=>!v);if(!beta&&!design)setTabbar(chrome);}}}
      onClickCapture={e=>{if(swiped.current){e.preventDefault();e.stopPropagation();swiped.current=false;}}}>
      <div key={singlePage?page:"scroll"} ref={pageTurn} className={`q2-page-turn ${spread?"dv-spread":""} ${singlePage&&turnDirection?`q2-turn-${turnDirection}`:""}`} onAnimationEnd={()=>setTurnDirection(null)}>
      {loaded?pages.map(n=><ReaderPage key={n} number={n} chapters={chapters} dv={design&&prefs.layout!=="Translation"} mushafStyle={dvTextStyle} {...prefs} reciting={lesson?!!lesson.stream:false} marks={lesson?.marks??EMPTY_MARKS} hidden={(lesson?.hidden??false)||hidden} revealed={revealed} highlight={lesson?.highlight??null} peek={lesson?.peeked} lessonKeys={lesson?.keys} translations={translationMap} onVisible={lesson||singlePage?undefined:visible} onWord={onReaderWord}/>):<div className="q2-loading">Opening Quran…</div>}
      </div>
      {!singlePage&&pageWindow.last<604&&<Button variant="ghost" className="q2-load-next" onClick={()=>setPageWindow(old=>extendWindow(old,"after"))}>Next page <ChevronLeft size={15}/></Button>}
    </div>
    {!lesson&&<MaddMeter hold={voice.phase==="active"?voice.maddHold:null} root={root}/>}
    <div className="q2-bottom" inert={!chrome}>
      {design&&pullHint&&<div className="dv-pull-hint" role="status">Swipe right for the next page</div>}
      {elsewhere&&<section className="q2-elsewhere"><div>You’re reciting {chapters.find(c=>c.id===elsewhere.sura)?.name_simple} · ayah {elsewhere.aya}</div><Button size="sm" onClick={()=>void go(elsewhere.sura,elsewhere.aya,elsewhere.page,true)}>Go there</Button><Button variant="ghost" size="icon" aria-label="Dismiss recitation location" onClick={()=>{locationGeneration.current++;if(jumpTimer.current)clearTimeout(jumpTimer.current);setElsewhere(null);}}><X size={16}/></Button></section>}
      {error&&<p className="q2-notice" role="alert">{error}</p>}
      {voice.phase==="active"&&voice.mode==="follow"&&prefs.english&&first&&<p className="q2-english">{first.translation}</p>}
      {!beta&&(player.playing||player.loading)&&<div className="q2-player"><Button variant="ghost" size="icon" aria-label={player.playing?"Pause recitation":"Play recitation"} onClick={()=>quranPlayer.toggle()}>{player.playing?<Pause size={17}/>:<Play size={17}/>}</Button><Button variant="ghost" onClick={()=>setSheet("reciter")}>{reciterName(findReciter(player.reciterId))}</Button><Button variant="ghost" onClick={()=>quranPlayer.setRate(player.rate===1?1.25:player.rate===1.25?.75:1)}>{player.rate}×</Button><Button variant="ghost" size="icon" aria-label="Close player" onClick={()=>quranPlayer.stop()}><X size={16}/></Button></div>}
      {voice.phase==="active"&&!design&&<><small className="q2-disclaimer">{voice.mode==="follow"?"Following only · no grading":AI_DISCLAIMER}{voice.mode==="smart"&&<span className="q2-disclaimer-hafs">Checks your recitation against Hafs 'an 'Asim.</span>}</small>{voice.mode==="follow"&&<Button variant="outline" onClick={()=>void voice.stop()}><Square size={13}/>Stop following</Button>}</>}
      {(hidden||lesson?.hidden)&&<div className="q2-reveal"><Button variant="outline" size="sm" onClick={()=>lesson?lesson.peek():reveal(false)}>Reveal word</Button><Button variant="outline" size="sm" onClick={()=>lesson?lesson.peek():reveal(true)}>Reveal ayah</Button></div>}
      {!design&&<nav className={`q2-actionbar ${beta?"q2-beta-actions":""}`} aria-label="Reader actions">{beta?<><Button variant="ghost" onClick={()=>setSheet("settings")}><Settings2 size={21}/><small>Appearance</small></Button><Button className="q2-mic" aria-label={voice.phase==="active"?"Stop microphone":"Start smart microphone"} disabled={voice.phase==="loading"||voice.phase==="finishing"} onClick={mic}>{voice.phase==="active"?<VoiceBars stream={voice.stream}/>:<Mic size={32}/>}</Button><Button variant="ghost" aria-label="Mistakes" onClick={()=>setSheet("mistakes")}><span className="q2-badge-icon"><MessageSquareCheck size={22}/>{!!mistakeCount(result)&&<b>{mistakeCount(result)}</b>}</span><small>Mistakes</small></Button></>:<><Button variant="ghost" onClick={play}><Play size={22}/><small>Play</small></Button><Button variant="ghost" onClick={()=>{const layout=nextLayout(prefs.layout);change({layout});toast(layout);}}><LayoutGrid size={22}/><small>Layout</small></Button><Button className="q2-mic" aria-label={voice.phase==="active"?"Stop microphone":"Start smart microphone"} disabled={lesson?.busy||voice.phase==="loading"||voice.phase==="finishing"} onClick={mic}>{voice.phase==="active"?<VoiceBars stream={voice.stream}/>:lesson?.stream?<VoiceBars stream={lesson.stream}/>:<Mic size={32}/>}</Button><Button variant="ghost" onClick={()=>setHidden(v=>!v)}>{hidden?<Eye size={22}/>:<EyeOff size={22}/>}<small>{hidden?"Show":"Hide"}<br/>verses</small></Button><Button variant="ghost" aria-label="Mistakes" onClick={()=>setSheet("mistakes")}><span className="q2-badge-icon"><MessageSquareCheck size={22}/>{!!mistakeCount(result)&&<b>{mistakeCount(result)}</b>}</span><small>Mistakes</small></Button><Button variant="ghost" size="icon" aria-label="More reader actions" onClick={()=>setSheet("more")}><MoreHorizontal size={20}/></Button></>}</nav>}
      {beta&&beta.saveState!=="idle"&&<small className="q2-beta-saving" role="status">{beta.saveState==="saved"?"Saved ✓":beta.saveState==="queued"?"Saved on this device · will sync":"Saving…"}</small>}
    </div>
    {design&&<DvReaderBar hidden={hidden} eye={()=>{setHidden(v=>!v);setRevealed(new Set());}} options={()=>setDvSheet("options")} play={play} playing={player.playing} mistakes={()=>setDvSheet("mistakes")} mic={mic} longPress={()=>setDvSheet("mic")} active={voice.phase==="active"} disabled={voice.phase==="loading"||voice.phase==="finishing"} stream={voice.stream}/>}
    {design&&dvSheet==="options"&&<DvOptionsSheet mushafStyle={dvTextStyle} setMushafStyle={setDvTextStyle} theme={dvTheme} setTheme={setDvTheme} prefs={prefs} change={change} hidden={hidden} setHidden={setHidden} reciter={reciter} openReciter={()=>{setDvSheet(null);setSheet("reciter");}} close={()=>setDvSheet(null)}/>}
    {design&&dvSheet==="personalize"&&<DvPersonalizeSheet theme={dvTheme} setTheme={setDvTheme} prefs={prefs} change={change} close={()=>{personalized();setDvSheet(null);}}/>}
    {design&&dvSheet==="notice"&&<DvReciteNotice start={()=>{try{localStorage.setItem(RECITE_NOTICE_KEY,"1");}catch{/* storage may be restricted */}setDvSheet(null);setTimeout(mic,0);}} close={()=>setDvSheet(null)}/>}
    {design&&dvSheet==="mistakes"&&<DvMistakesSheet sessionTips={tips.length} sessionUnsure={result?result.words.filter(w=>w.status==="unsure").length:0} openSession={result?()=>setDvSheet("summary"):undefined} chapters={chapters} jump={key=>void dvMistakeJump(key,false)} practise={key=>void dvMistakeJump(key,true)} qari={key=>void dvMistakeQari(key)} close={()=>{dvQariGeneration.current++;audio.current?.pause();setDvSheet(null);}}/>}
    {design&&dvSheet==="mic"&&<DvMicActions checkFile={f=>{setDvSheet(null);checkRecording(f);}} sheikh={()=>{setDvSheet(null);voice.cancel();quranPlayer.pause();setSheet("sheikh");}} echo={()=>{setDvSheet(null);setSheet("echo");}} close={()=>setDvSheet(null)}/>}
    {design&&verseMenu&&<DvVerseBar verse={verseMenu.verse} anchor={verseMenu.anchor} at={verseMenu.at} bookmarked={verseBookmarked(verseMenu.verse)} reviewing={isMarkedForReview(verseMenu.verse)} repeating={loopVerse===verseMenu.verse&&player.playing} marked={!!ayahMarks[verseMenu.verse]} close={()=>setVerseMenu(null)} actions={{
      play:()=>{playVerse(verseMenu.verse,false);setVerseMenu(null);},
      repeat:()=>{if(loopVerse===verseMenu.verse){quranPlayer.repeatVerse(null);setLoopVerse(null);toast("Repeat off");}else{playVerse(verseMenu.verse,true);toast(`Repeating ${verseMenu.verse}`);}setVerseMenu(null);},
      recite:()=>{setVerseMenu(null);if(voice.phase!=="active")mic();},
      tafsir:()=>{setTafsirFor(verseMenu.verse);setVerseMenu(null);},
      hadith:()=>{setHadithFor(verseMenu.verse);setVerseMenu(null);},
      mark:()=>{setMarkFor(verseMenu.verse);setVerseMenu(null);},
      bookmark:()=>{toggleVerseBookmark(verseMenu.verse,verseMenu.page);setVerseMenu(null);},
      review:()=>{toast(markVerseForReview(verseMenu.verse,verseMenu.page)?`${verseMenu.verse} will come back in your hifz review`:"Start a hifz plan to review marked ayat");setVerseMenu(null);},
      copy:()=>{const {verse,page:pg}=verseMenu;setVerseMenu(null);void verseShareText(verse,pg,surahTitle(Number(verse.split(":")[0])),translationMap[verse]).then(t=>navigator.clipboard.writeText(t)).then(()=>toast("Copied"),()=>toast("Couldn’t copy"));},
    }}/>}
    {design&&tafsirFor&&<DvTafsirSheet verse={tafsirFor} title={surahTitle(Number(tafsirFor.split(":")[0]))} translation={translationMap[tafsirFor]} close={()=>setTafsirFor(null)}/>}
    {design&&wordMenu&&<DvSheet title={wordMenu.text} close={()=>setWordMenu(null)} className="dv-word-menu"><div className="dv-action-list"><button type="button" onClick={()=>markMistake(wordMenu)}><Flag size={20} strokeWidth={1.5}/><span>Mark as a mistake<small>The checker missed it. It goes to your mistakes to review.</small></span></button><button type="button" onClick={()=>{const w=wordMenu;setWordMenu(null);void dvMistakeQari(w.key);}}><Volume2 size={20} strokeWidth={1.5}/><span>Hear the qari<small>How this word is recited</small></span></button></div></DvSheet>}
    {design&&markFor&&<DvAyahMarkSheet verse={markFor} title={surahTitle(Number(markFor.split(":")[0]))} close={()=>setMarkFor(null)}/>}
    {design&&hadithFor&&<DvHadithSheet verse={hadithFor} title={surahTitle(Number(hadithFor.split(":")[0]))} close={()=>setHadithFor(null)}/>}
    {design&&dvSheet==="summary"&&judged&&<DvSummarySheet credited={hifzCredit.length} result={judged} recording={voice.recording} tips={tips} surah={id=>id===1?"Al-Fātiḥah":chapters.find(c=>c.id===id)?.name_simple??"Surah"} qari={key=>void dvMistakeQari(key)} again={()=>{setDvSheet(null);mic();}} close={()=>setDvSheet(null)}/>}
    {tabbar&&chrome&&!beta&&!design&&<div className="q2-tabs"><BottomNav/></div>}
    <VoiceConsent phase={voice.phase} progress={voice.progress} error={voice.error} begin={()=>{unlockHifzFeedbackAudio();seenMarks.current.clear();void withRecitationAudioSession(()=>withBetaStrict(()=>voice.begin()));}} cancel={voice.cancel}/>
    {sheet==="navigation"&&<ReaderNavigation className={design?"dv-goto":""} chapters={chapters} recent={recent} removeRecent={removeRecent} bookmarks={bookmarks} go={(s,v,p)=>void go(s,v,p)} close={()=>setSheet(null)}/>}
    {sheet==="settings"&&<ReaderSettings prefs={prefs} change={change} page={page} chapters={chapters} betaMode={!!beta} close={()=>setSheet(null)}/>}
    {sheet==="reciter"&&(()=>{const pick=(id:number)=>{setReciter(id);const existing=JSON.parse(localStorage.getItem("adhkar:quran")??"{}");localStorage.setItem("adhkar:quran",JSON.stringify({...existing,reciter:id}));if(!design)setSheet(null);};return design?<ReciterPicker selected={reciter} select={pick} close={()=>setSheet(null)}/>:<ReaderReciters selected={reciter} select={pick} close={()=>setSheet(null)}/>;})()}
    {sheet==="mistakes"&&<ReaderMistakes result={result} recording={voice.recording} tips={tips} chapters={chapters} correct={correct} highlight={setHighlight} passages={sessionPassages.current} updates={debugUpdates.current} reset={()=>setConfirmReset(true)} listening={voice.phase==="active"||voice.phase==="finishing"} stopMic={()=>void voice.stop()} dispute={dispute} close={()=>setSheet(null)}/>}
    {sheet==="search"&&<ReaderSheet title="Find an ayah" close={()=>setSheet(null)}><ReaderSearch chapters={chapters} go={go}/><Button onClick={()=>{setSheet(null);if(lesson?.stream){toast("Stop your lesson microphone first");return;}void requestVoice("search");}}><Mic size={18}/>Recite anything</Button></ReaderSheet>}
    {sheet==="more"&&<ReaderSheet title="Reader" close={()=>setSheet(null)}><div className="q2-menu">{!lesson&&voice.phase==="active"&&<Button variant="ghost" onClick={()=>setConfirmReset(true)}><RotateCcw/>Reset mistakes</Button>}<Button variant="ghost" onClick={()=>{voice.cancel();quranPlayer.pause();setSheet("sheikh");}}><Users/>Recite with a Sheikh</Button><Button variant="ghost" onClick={()=>setSheet("echo")}><Repeat/>Echo mode</Button><Button variant="ghost" onClick={()=>{setSheet(null);if(lesson?.stream){toast("Stop your lesson microphone first");return;}void requestVoice("follow");}}><Mic/>Follow the imam</Button><Button variant="ghost" onClick={()=>setSheet("reciter")}><Play/>Reciter</Button><Button variant="ghost" onClick={()=>{setSheet(null);if(lesson?.stream){toast("Stop your lesson microphone first");return;}void requestVoice("search");}}><Search/>Find an ayah</Button><Button variant="ghost" onClick={bookmark}><Bookmark/>Bookmark this page</Button><Button variant="ghost" onClick={()=>setSheet("navigation")}><Bookmark/>Bookmarks</Button></div></ReaderSheet>}
    {sheet==="sheikh"&&<SheikhMode keys={current?.verses.map(v=>v.key)??[]} reciter={reciter} level={{strictHarakat:prefs.level==="strict"||(!prefs.level&&prefs.strictHarakat),beginner:prefs.level==="beginner"}} close={()=>setSheet(null)} highlight={(keys,h)=>{setHidden(h);setHighlight(keys[0]?`${keys[0]}:1`:null);}}/>}
    {sheet==="echo"&&<EchoMode modern keys={current?.verses.map(v=>v.key)??[]} reciter={reciter} close={()=>setSheet(null)} highlight={(keys,h)=>{setHidden(h);setHighlight(keys[0]?`${keys[0]}:1`:null);}}/>}
    {confirmReset&&<ReaderSheet title="Clear all mistakes from this session?" close={()=>{if(!resetting)setConfirmReset(false);}}><div className="q2-segments"><Button variant="outline" disabled={resetting} onClick={()=>setConfirmReset(false)}>Cancel</Button><Button disabled={resetting} onClick={()=>void resetSession()}><RotateCcw size={16}/>{resetting?"Clearing…":"Clear mistakes"}</Button></div></ReaderSheet>}
    {lesson?.overlays}
  </div></MushafThemeProvider></Portal>;
}
function ReaderSearch({chapters,go}:{chapters:Chapter[];go:(s:number,v?:number,p?:number)=>Promise<void>}){const[q,setQ]=useState("");return <><label className="q2-search"><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Surah name or ayah (67:3)"/></label>{/^\d+:\d+$/.test(q)&&<Button variant="outline" onClick={()=>{const[s,v]=q.split(":").map(Number);void go(s,v);}}>Open {q}</Button>}{chapters.filter(c=>matchesSurahSearch(c,q)).map(c=><Button variant="ghost" className="q2-nav-row" key={c.id} onClick={()=>void go(c.id)}>{c.name_simple}<span className="q2-surah-name">{String(c.id).padStart(3,"0")}</span></Button>)}</>;}