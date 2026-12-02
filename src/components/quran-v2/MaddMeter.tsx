import {useEffect,useRef,useState,type RefObject} from "react";
import {Check} from "lucide-react";
import {maddMeterState,type MaddMeterHold} from "./madd-meter-state";

export function MaddMeter({hold,root}:{hold:MaddMeterHold|null;root:RefObject<HTMLDivElement|null>}){
  const meter=useRef<HTMLDivElement|null>(null);
  const anchor=useRef<HTMLElement|null>(null);
  const [expired,setExpired]=useState(false);
  const state=maddMeterState(hold);
  const short=state?.short??false;
  useEffect(()=>{
    setExpired(false);
    if(!short)return;
    const timer=setTimeout(()=>setExpired(true),1100);
    return()=>clearTimeout(timer);
  },[short]);
  useEffect(()=>{
    if(!hold){anchor.current=null;return;}
    if(expired)return;
    let frame=0;
    const position=()=>{
      const node=meter.current,container=root.current;
      if(node&&container){
        // the engine names the held word (it may not be "current" yet: only its madd was heard)
        const current=(hold.key?container.querySelector<HTMLElement>(`[data-q2-page]:not(.q2-preview) [data-q2-word="${hold.key}"]`):null)??container.querySelector<HTMLElement>(".q2-word.q2-current, .q2-basmala-word.q2-current");
        // Keep the held word as the anchor when the engine ends the hold.
        if(current&&(!hold.done||!anchor.current))anchor.current=current;
        const word=anchor.current;
        const bounds=container.querySelector<HTMLElement>(".q2-scroll")?.getBoundingClientRect();
        const rect=word?.isConnected?word.getBoundingClientRect():null;
        const bottom=container.querySelector<HTMLElement>(".q2-bottom")?.getBoundingClientRect().top??window.innerHeight;
        if(rect&&bounds&&rect.top>=bounds.top&&rect.bottom+node.offsetHeight+5<Math.min(bounds.bottom,bottom)){
          node.style.left=`${Math.max(8,Math.min(window.innerWidth-node.offsetWidth-8,rect.left+rect.width/2-node.offsetWidth/2))}px`;
          node.style.top=`${rect.bottom+3}px`;
          node.style.visibility="visible";
        }else node.style.visibility="hidden";
      }
      frame=requestAnimationFrame(position);
    };
    position();return()=>cancelAnimationFrame(frame);
  },[hold,root,expired]);
  if(!state||expired)return null;
  return <div ref={meter} className={`q2-madd-meter ${state.success?"is-done":""} ${state.short?"is-short":""}`} dir="ltr">
    <div className="q2-madd-label">{state.success&&<Check size={12} aria-label="Hold complete"/>}{state.short?`Too short, hold it to ${state.need}`:`Hold · ${state.counts.toFixed(0)}/${state.need} counts`}</div>
    <div className="q2-madd-track" role="progressbar" aria-label="Madd hold" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.fill*100)}><div style={{transform:`scaleX(${state.fill})`}}/></div>
  </div>;
}