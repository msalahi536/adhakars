import { useEffect, useRef } from "react";
import { MoreHorizontal, Pause, Play, Loader2 } from "lucide-react";

export function HubRow({ number, title, subtitle, arabic, playing, loading, read, listen, actions }: {
  number: string; title: string; subtitle: string; arabic: string; playing: boolean; loading: boolean;
  read: () => void; listen: () => void; actions: () => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const origin = useRef({x:0,y:0});
  const long = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <div className="qh-row" onPointerDown={e => {
      if (e.button !== 0 || (e.target as HTMLElement).closest('.qh-row-play,.qh-row-more')) return;
      long.current=false; origin.current={x:e.clientX,y:e.clientY};
      cancel(); timer.current=setTimeout(()=>{long.current=true;actions();},500);
    }} onPointerMove={e => { if (Math.hypot(e.clientX-origin.current.x,e.clientY-origin.current.y)>12) cancel(); }} onPointerUp={cancel} onPointerCancel={cancel} onContextMenu={e => { e.preventDefault();cancel();long.current=true;actions(); }} onClick={e => {if((e.target as HTMLElement).closest('button'))return;cancel();if(long.current){long.current=false;return;}read();}}>
    <button className="qh-row-read" aria-label={`Read ${title}`} onClick={() => {cancel();if(long.current){long.current=false;return;}read();}}>
      <span className="qh-row-number">{number}</span><span className="qh-row-copy"><strong>{title}</strong><small>{subtitle}</small></span>
    </button>
    <button className="qh-row-play" aria-label={`${playing ? "Pause" : "Listen to"} ${title}`} onClick={listen} disabled={loading}>{loading ? <Loader2 className="qh-spin"/> : playing ? <Pause/> : <Play/>}</button>
    <span className="qh-row-arabic" lang="ar" dir="rtl">{arabic}</span>
    <button className="qh-row-more" aria-label={`Actions for ${title}`} onClick={actions}><MoreHorizontal/></button>
  </div>;
}