import { memo, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { loadPageFont, recitePageOptions } from "@/lib/recite/data";
import { useEffect } from "react";
import { AyahMarker, MushafFrame, toArabicDigits } from "@/components/mushaf/MushafPage";
import { Button } from "@/components/ui/button";
import { TajweedText, parseTajweed } from "@/lib/tajweed";
import type { Chapter } from "@/lib/quran";
import type { Marks, RecitePage, ReciteWord } from "@/lib/recite/model";
import { currentRecitationWord, mushafRows, type ReaderLayout } from "./reader-rules";
import { liveWordState } from "./live-marks";
import { SurahBanner } from "./SurahBanner";
import { fitDvPage } from "./dv-fit";
const BASMALA_WORDS=["بِسْمِ","اللَّهِ","الرَّحْمَٰنِ","الرَّحِيمِ"];
/** The same four words in the encoding the Uthmanic Hafs font is drawn for (new-design pages). */
const BASMALA_QPC=["بِسۡمِ","ٱللَّهِ","ٱلرَّحۡمَٰنِ","ٱلرَّحِيمِ"];

export const ReaderPage = memo(function ReaderPage({number,chapters,layout,marks,hidden,revealed,highlight,size,tajweed,arabic,translit,translation,translitSize,translationSize,onVisible,onWord,preview=false,translations,peek=false,lessonKeys,reciting=false,dv=false,mushafStyle="smooth"}: {
  number:number;chapters:Chapter[];layout:ReaderLayout;marks:Marks;hidden:boolean;revealed:Set<string>;highlight:string|null;size:number;tajweed:boolean;arabic:boolean;translit:boolean;translation:boolean;translitSize:number;translationSize:number;
  onVisible?:(page:RecitePage,ratio:number)=>void;onWord?:(word:ReciteWord)=>void;preview?:boolean;translations?:Record<string,string>;peek?:boolean;lessonKeys?:Set<string>;reciting?:boolean;dv?:boolean;mushafStyle?:"smooth"|"printed"|"indopak";
}) {
  // IndoPak is a Smooth page set in the IndoPak Nastaleeq script (same lines, same word keys)
  const indo=dv&&mushafStyle==="indopak";
  const smooth=dv&&(mushafStyle==="smooth"||indo);
  const smoothFont=indo?"IndoPak":"UthmanicHafs";
  const query=useQuery(recitePageOptions(number));
  const [font,setFont]=useState<string|null>(null);
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  const [meaningFor,setMeaningFor]=useState<((text:string)=>string|undefined)|null>(null);
  useEffect(()=>{if(layout!=="Translation"){setMeaningFor(null);return;}let live=true;void import("@/components/arabic/reader-meanings").then(m=>{const r=m.knownWordMeanings();if(live)setMeaningFor(()=>r?.meaningFor??null);});return()=>{live=false;};},[layout]);
  const root=useRef<HTMLElement|null>(null);
  const body=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{let alive=true;setFont(null);void loadPageFont(number).then(f=>{if(alive){setFont(f);setFailed(!f);}});return()=>{alive=false;};},[number,retry]);
  useEffect(()=>{
    if(!failed||font)return;
    const resume=()=>{if(document.visibilityState==="visible")setRetry(n=>n+1);};
    document.addEventListener("visibilitychange",resume);window.addEventListener("pageshow",resume);
    return()=>{document.removeEventListener("visibilitychange",resume);window.removeEventListener("pageshow",resume);};
  },[failed,font]);
  useEffect(()=>{
    const node=root.current;if(!node||!query.data||!onVisible||preview)return;
    const data=query.data;
    const observer=new IntersectionObserver(entries=>{for(const entry of entries)onVisible(data,entry.intersectionRatio);},{root:node.closest(".q2-scroll"),threshold:Array.from({length:101},(_,i)=>i/100)});observer.observe(node);return()=>observer.disconnect();
  },[query.data,onVisible,preview]);
  // New design, Smooth, text size above the default: the page's words flow as justified text at the chosen
  // size (a fixed 15-line page can't grow without spilling off the screen); at the default size the page
  // keeps its printed 15 lines.
  const flow=dv&&smooth&&size>28&&number>2&&layout!=="Translation";
  useLayoutEffect(()=>{
    const el=body.current;if(!el||(!font&&!failed&&!smooth)||layout==="Translation"||flow)return;
    const fit=dv?()=>fitDvPage(el,smooth,number<=2):()=>{
      const lines=[...el.querySelectorAll<HTMLElement>(".q2-line")];let lo=1,hi=(number<=2?56:38)*(size/26);
      const apply=(n:number)=>el.style.setProperty("--q2-glyph-size",`${n}px`);
      for(let i=0;i<15;i++){const mid=(lo+hi)/2;apply(mid);if(lines.every(l=>l.scrollWidth<=l.clientWidth+1))lo=mid;else hi=mid;}apply(lo);
    };
    fit();const observer=new ResizeObserver(fit);observer.observe(el);
    // the Uthmanic metrics only exist once its file has arrived
    if(smooth&&document.fonts)void document.fonts.load(`1em "${smoothFont}"`).then(()=>fit()).catch(()=>undefined);
    return()=>{observer.disconnect();};
  },[font,failed,query.data,layout,size,smooth,mushafStyle,flow]);
  const page=query.data;
  /** A line that closes a surah stays centred in the new design (the rest are justified). */
  const surahEnds=(words:ReciteWord[])=>{const last=words[words.length-1];if(!last?.end)return false;const [c,v]=last.verse.split(":").map(Number);return v===chapters.find(ch=>ch.id===c)?.verses_count;};
  const currentWord=currentRecitationWord(page?.verses.flatMap(v=>v.words)??[],marks,reciting);
  const surahStrip=(chapter:number)=>dv&&layout!=="Translation"?<SurahBanner className="dv-surah-banner" chapter={chapter} name={chapters.find(c=>c.id===chapter)?.name_arabic??""}/>:<div className="q2-opening-cartouche" dir="rtl"><svg viewBox="0 0 360 46" preserveAspectRatio="none" aria-hidden="true"><path d="M2 23C18 18 17 2 39 2H321C343 2 342 18 358 23 342 28 343 44 321 44H39C17 44 18 28 2 23Z"/><path className="q2-cartouche-inner" d="M52 23C68 23 64 4 86 4H274C296 4 292 23 308 23 292 23 296 42 274 42H86C64 42 68 23 52 23Z"/>{[39,321].map(x=><g key={x} transform={`translate(${x} 23)`}><path d="M0-14C-9-14-9-5 0 0 9-5 9-14 0-14ZM0 14C9 14 9 5 0 0-9 5-9 14 0 14ZM-14 0C-14 9-5 9 0 0-5-9-14-9-14 0ZM14 0C14-9 5-9 0 0 5 9 14 9 14 0M-12-12 12 12M12-12-12 12"/><circle r="2.5"/></g>)}</svg><span>سُورَةُ {chapters.find(c=>c.id===chapter)?.name_arabic??""}</span></div>;
  const word=(w:ReciteWord):ReactNode=>{
    if(w.end)return smooth?<span key={w.key} className="dv-ayah-mark" aria-label={`Ayah ${w.verse.split(":")[1]}`}>{indo?w.indopak??w.qpc??w.text:w.qpc??w.text}</span>:dv&&layout!=="Translation"?<span key={w.key} className={`dv-ayah-mark ${font?"dv-glyph-mark":""}`} aria-label={`Ayah ${w.verse.split(":")[1]}`}>{font?w.glyph:w.qpc??w.text}</span>:<span key={w.key} className="q2-marker">{number<=2&&layout!=="Translation"?<span className="q2-opening-marker"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2 26 6 33 7 34 14 38 20 34 26 33 33 26 34 20 38 14 34 7 33 6 26 2 20 6 14 7 7 14 6Z"/><circle cx="20" cy="20" r="14"/></svg><span>{toArabicDigits(w.verse.split(":")[1])}</span></span>:<AyahMarker number={Number(w.verse.split(":")[1])} size={19}/>}</span>;
    const state=marks[w.key];const feedback=liveWordState(state,false,revealed.has(w.key));const shown=peek||!hidden||(lessonKeys&&!lessonKeys.has(w.key))||feedback.visible;
    // Smooth colours the tajweed letters themselves; the page-font glyphs can only colour whole words
    const group=tajweed&&w.tajweed&&!smooth?parseTajweed(w.tajweed).find(s=>s.group)?.group:undefined;
    return <Button variant="ghost" key={w.key} className={`q2-word ${shown?"":"q2-concealed"} ${lessonKeys?.has(w.key)&&feedback.highlightable?"q2-lesson-word":""} ${feedback.mistake?"q2-wrong":""} ${feedback.recited?"q2-recited":""} ${currentWord===w.key?"q2-current":""} ${feedback.highlightable&&highlight===w.key?"q2-highlight":""} ${group?`rc-qcf-tj-${group}`:""}`} data-q2-word={w.key} data-q2-hidden={hidden&&!peek&&(!lessonKeys||lessonKeys.has(w.key))} data-q2-revealed={revealed.has(w.key)} aria-label={`Word ${w.key}`} onPointerDown={e=>{if(hidden){const el=e.currentTarget;el.setAttribute("data-peek","pending");window.setTimeout(()=>{if(el.getAttribute("data-peek")==="pending")el.setAttribute("data-peek","on");},400);}}} onPointerUp={e=>{e.stopPropagation();e.currentTarget.removeAttribute("data-peek");}} onPointerCancel={e=>e.currentTarget.removeAttribute("data-peek")} onClick={e=>{e.stopPropagation();if(dv&&!shown){const el=e.currentTarget;el.setAttribute("data-peek","on");window.setTimeout(()=>{if(el.getAttribute("data-peek")==="on")el.removeAttribute("data-peek");},2000);return;}onWord?.(w);}}>
      <span>{layout==="Translation"?tajweed&&w.tajweed?<TajweedText markup={w.tajweed}/>:w.text:indo?w.indopak??w.qpc??w.text:smooth?tajweed&&w.tajweed?<TajweedText markup={w.tajweed}/>:w.qpc??w.text:font?w.glyph:w.text}</span>
      {layout==="Translation"&&meaningFor&&<span className="q2-word-meaning">{meaningFor(w.text)??""}</span>}
    </Button>;
  };
  /** One continuous run per line: in Smooth the words are separated by normal spaces so the line
   *  justifies like prose instead of being spread apart by the box. */
  const run=(words:ReciteWord[]):ReactNode=>{
    const items:ReactNode[]=smooth?words.flatMap((w,i)=>(i?[" ",word(w)]:[word(w)]) as ReactNode[]):words.map(word);
    return dv?<span className="dv-run">{items}</span>:items;
  };
  /** Flowing text for large sizes: banners and the basmala keep their own lines, each surah's words run
   *  on as one justified paragraph. */
  const flowRows=(pg:NonNullable<typeof page>):ReactNode=>{
    const out:ReactNode[]=[];let words:ReciteWord[]=[];
    const flush=(k:string)=>{if(words.length){out.push(<p key={`f${k}`} className="dv-flow" dir="rtl" style={{fontSize:`${Math.round(size*0.9)}px`}}>{run(words)}</p>);words=[];}};
    for(const row of mushafRows(pg)){
      if(row.chapter){flush(`c${row.line}`);out.push(<div key={row.line} className="q2-cartouche" data-q2-surah={row.chapter}>{surahStrip(row.chapter)}</div>);continue;}
      if(row.basmala){flush(`b${row.line}`);out.push(<div key={row.line} className="q2-basmala" dir="rtl" style={{fontSize:`${Math.round(size*0.8)}px`}}>{BASMALA_QPC.map((w,i)=><span key={i} className="q2-basmala-word" data-q2-basmala-word={i}>{w}</span>)}</div>);continue;}
      words.push(...row.words);
    }
    flush("end");return out;
  };
  const content=page&&<div ref={body} className={`q2-page-body ${layout==="Translation"?"q2-translation-page":""} ${flow?"dv-flow-body":""}`} style={{fontFamily:smooth?`${smoothFont}, var(--font-arabic)`:layout!=="Translation"?font??"var(--font-arabic)":undefined}}>
    {layout==="Translation"?page.verses.map(v=><section key={v.key} className="q2-verse" data-q2-verse={v.key}>
      {v.number===1&&<>{surahStrip(v.chapter)}{v.chapter!==1&&v.chapter!==9&&<div className="q2-basmala" data-q2-basmala={v.chapter} dir="rtl">{(dv?BASMALA_QPC:BASMALA_WORDS).map((w,i)=><span key={i} className="q2-basmala-word" data-q2-basmala-word={i}>{w}</span>)}</div>}</>}
      <small>{chapters.find(c=>c.id===v.chapter)?.name_simple} · ayah {v.number}</small>
      {arabic&&<div dir="rtl" className="q2-arabic-row">{v.words.filter(w => !w.end).map(word)}</div>}
      {translit&&<p className="q2-translit" style={{fontSize:translitSize}}>{v.words.filter(w=>!w.end).map(w=>w.transliteration).join(" ")}</p>}
      {translation&&<p style={{fontSize:translationSize}}>{translations?.[v.key]??v.translation}</p>}
    </section>):number<=2?<>
      {surahStrip(page.verses[0]?.chapter??1)}
      {number===2&&<div className="q2-basmala" data-q2-basmala={2} dir="rtl">{(dv?BASMALA_QPC:BASMALA_WORDS).map((w,i)=><span key={i} className="q2-basmala-word" data-q2-basmala-word={i}>{w}</span>)}</div>}
      {[...new Set(page.verses.flatMap(v=>v.words).map(w=>w.line))].sort((a,b)=>a-b).map(line=><div className={`q2-line q2-short-line ${number===1&&line===2?"q2-opening-basmala":""}`} key={line} dir="rtl">{run(page.verses.flatMap(v=>v.words).filter(w=>w.line===line))}</div>)}
    </>:flow?flowRows(page):mushafRows(page).map((row,i,rows)=>{
      if(row.chapter)return <div key={row.line} className="q2-cartouche" data-q2-surah={row.chapter}>{surahStrip(row.chapter)}</div>;
      if(row.basmala)return <div key={row.line} className="q2-basmala" data-q2-basmala={rows[i-1]?.chapter||rows[i+1]?.words[0]?.key.split(":")[0]} dir="rtl">{(dv?BASMALA_QPC:BASMALA_WORDS).map((w,i)=><span key={i} className="q2-basmala-word" data-q2-basmala-word={i}>{w}</span>)}</div>;
      return <div className="q2-line" key={row.line} dir="rtl" data-dv-surah-end={surahEnds(row.words)||undefined}>{run(row.words)}</div>;
    })}
  </div>;
  return <article ref={root} className={`q2-page ${flow?"dv-flow-page":""} ${number<=2&&layout!=="Translation"?"q2-opening":""} ${layout==="Framed mushaf"?"q2-framed":""} ${preview?"q2-preview":""} ${dv?"dv-page":""}`} data-q2-page={number}>
      {query.isError?<div className="q2-loading"><p>Couldn’t load this page.</p><Button variant="outline" onClick={()=>void query.refetch()}>Retry page</Button></div>:!page||(smooth?false:(!font&&!failed&&layout!=="Translation"))?<div className="q2-loading" role="status">Loading mushaf…</div>:<>
      {failed&&!font&&layout!=="Translation"&&<div className="mx-3 flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-center text-[11px] text-muted-foreground" role="status"><span>Mushaf font unavailable; showing Quran.com text.</span><Button variant="outline" size="sm" onClick={()=>setRetry(n=>n+1)}>Retry font</Button></div>}
      {dv&&layout!=="Translation"?<div className="dv-page-frame">{content}</div>:layout==="Framed mushaf"?<MushafFrame scale={.5} className="q2-frame">{content}</MushafFrame>:content}
    </>}
    {dv?<footer className="dv-page-number"><span>{number}</span></footer>:<footer className="q2-page-divider">{number}</footer>}
  </article>;
});
