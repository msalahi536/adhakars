import {useMemo,useState} from "react";
import {useQueries} from "@tanstack/react-query";
import {useNavigate} from "@tanstack/react-router";
import {ArrowUpDown,Check,X} from "lucide-react";
import {Button} from "@/components/ui/button";
import {HeaderBackButton} from "@/components/HeaderBackButton";
import {todayISO,type HifzState,type QuranIndex} from "@/lib/hifz";
import {drillPages} from "@/lib/hifz/program";
import {recitePageOptions} from "@/lib/recite/data";
import {triggerTick} from "@/lib/theme";
import {orderMarks,orderRound,type OrderRound} from "./practice-rules";
import {rangePages} from "./practice-rules";

const ROUNDS=5;
/** Line order quiz: a few lines from a memorized page come shuffled; tap them back into mushaf order. */
export function OrderQuiz({state,q,range}:{state:HifzState;q:QuranIndex;range?:[number,number]}) {
 const today=todayISO();const navigate=useNavigate();const pages=range?rangePages(range[0],range[1],ROUNDS,`${today}:${range.join("-")}`):drillPages(state,q,today,ROUNDS);
 const queries=useQueries({queries:pages.map(recitePageOptions)});
 const ready=queries.every((r)=>r.isSuccess);
 const rounds=useMemo(()=>{
  if(!ready)return [] as OrderRound[];
  const loaded=queries.flatMap((r)=>r.data?[r.data]:[]);
  const out:OrderRound[]=[];
  for(let i=0;loaded.length&&out.length<ROUNDS&&i<ROUNDS*3;i++){const r=orderRound(loaded[i%loaded.length],`${today}:${i}`,4);if(r)out.push(r);}
  return out;
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[today,ready]);
 const [index,setIndex]=useState(0);const [placed,setPlaced]=useState<number[]>([]);const [checked,setChecked]=useState(false);const [score,setScore]=useState(0);
 const round=rounds[index];
 const marks=round&&checked?orderMarks(placed,round.answer):null;
 const allRight=!!marks&&marks.every(Boolean);
 const textOf=(line:number)=>round?.answer.find((l)=>l.line===line)?.text??"";
 const place=(line:number)=>{if(checked)return;void triggerTick();setPlaced((p)=>p.includes(line)?p:[...p,line]);};
 const unplace=(line:number)=>{if(checked)return;setPlaced((p)=>p.filter((l)=>l!==line));};
 const check=()=>{const m=orderMarks(placed,round!.answer);setChecked(true);if(m.every(Boolean))setScore((s)=>s+1);};
 const next=()=>{setIndex((i)=>i+1);setPlaced([]);setChecked(false);};
 const done=!!rounds.length&&index>=rounds.length;
 return <main className="hp-page hp-order-page"><header className="hz-home-header"><HeaderBackButton onBack={()=>void navigate({to:"/app/hifz"})}/></header><div className="hp-content">
  {!!rounds.length&&!done&&<div className="hp-order-progress" aria-hidden="true"><i style={{width:`${(index+(checked?1:0))/rounds.length*100}%`}}/></div>}
  <div className="hp-heading"><ArrowUpDown/><h1>Put the lines in order</h1><p>{round&&!done?`Page ${round.page} · ${index+1} of ${rounds.length}`:"Tap each line in the order it comes on the page"}</p></div>
  {queries.some((r)=>r.isPending)?<p className="hp-empty">Loading your pages…</p>
  :done?<div className="hp-order-done"><strong>{score} of {rounds.length}</strong><p>{score===rounds.length?"Every set in order. Your page map is strong.":"Lines you mixed up are worth one slow read of that page today."}</p><div className="hp-practice-actions"><Button variant="outline" onClick={()=>{setIndex(0);setScore(0);setPlaced([]);setChecked(false);}}>Again</Button><Button onClick={()=>void navigate({to:"/app/hifz"})}>Done</Button></div></div>
  :!round?<p className="hp-empty">{pages.length?"No page with enough lines yet.":"Memorize a page to begin."}</p>
  :<>
   <ol className="hp-order-slots" aria-label="Your order">
    {round.answer.map((_,i)=>{const line=placed[i];const mark=marks?.[i];
     return <li key={i} className={line===undefined?"is-empty":mark===true?"is-right":mark===false?"is-wrong":""}>
      {line===undefined?<span className="hp-order-slot-num">{i+1}</span>:<button type="button" dir="rtl" onClick={()=>unplace(line)} disabled={checked}>{textOf(line)}</button>}
      {mark===true&&<Check aria-label="Right place"/>}{mark===false&&<X aria-label="Wrong place"/>}
     </li>;})}
   </ol>
   {!checked&&<div className="hp-order-bank" role="group" aria-label="Lines to place">
    {round.shuffled.map((l)=><button type="button" key={l.line} dir="rtl" className={placed.includes(l.line)?"is-used":""} disabled={placed.includes(l.line)} onClick={()=>place(l.line)}>{l.text}</button>)}
   </div>}
   {checked&&!allRight&&<div className="hp-order-answer"><p>The right order</p><ol>{round.answer.map((l)=><li key={l.line} dir="rtl">{l.text}</li>)}</ol></div>}
   <p className="hp-status">{!checked?(placed.length<round.answer.length?"Tap the lines from first to last. Tap a placed line to take it back.":"Ready when you are."):allRight?"In order. Well done.":"Not quite. Compare with the right order above."}</p>
   <div className="hp-practice-actions">{!checked?<Button disabled={placed.length<round.answer.length} onClick={check}>Check</Button>:<Button onClick={next}>{index+1<rounds.length?"Continue":"See result"}</Button>}</div>
  </>}
 </div></main>;
}
