import { useRef } from "react";
import { useHydrated, useNavigate } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { Loader2, Pause, Play, SkipForward } from "lucide-react";
import { findReciter, reciterName } from "@/lib/quran";
import { localReciterPhoto } from "@/lib/reciter-photos";
import { quranPlayer, useQuranPlayer } from "@/lib/quran-player";
import { dismissDown, playerProgress } from "./quran-hub-rules";
import { stopHubPlayback, useHubPlaybackPending } from "./quran-hub-data";

export function NewQuranMiniPlayer() {
  const p = useQuranPlayer();
  const hydrated = useHydrated();
  const pending = useHubPlaybackPending();
  const navigate = useNavigate();
  const start = useRef<{x:number;y:number} | null>(null);
  if (!hydrated || !p.chapter) return null;
  const reciter = findReciter(p.reciterId);
  const name = reciterName(reciter);
  const photo = localReciterPhoto(reciter.name);
  const ayah = Number(p.pos.key?.split(":")[1]) || 1;
  return createPortal(<section className="qh-mini" aria-label="Quran mini player" onPointerDown={e => { start.current = {x:e.clientX,y:e.clientY}; }} onPointerUp={e => {
    const from = start.current; start.current = null;
    if (from && dismissDown(e.clientX-from.x,e.clientY-from.y)) { e.preventDefault(); stopHubPlayback(); }
  }} onPointerCancel={() => { start.current = null; }}>
    <button className="qh-mini-open" aria-label={`Read ${p.chapterName}, Ayah ${ayah}`} onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onClick={() => {if(quranPlayer.get().chapter)void navigate({to:"/app/quran",search:{s:p.chapter!,v:ayah}});}}>
      <span className="qh-mini-photo">{photo ? <img src={photo} width="44" height="44" alt="" onError={e => { e.currentTarget.style.display="none"; }}/>:null}<span>{name.split(" ").map(n=>n[0]).slice(0,2).join("")}</span></span>
      <span className="qh-mini-copy"><strong>{p.chapterName} · Ayah {ayah}</strong><small>{name}</small></span>
    </button>
    <button className="qh-mini-control" aria-label={p.playing ? "Pause recitation" : "Play recitation"} onClick={() => quranPlayer.toggle()} disabled={p.loading||pending!==null}>{p.loading||pending!==null ? <Loader2 className="qh-spin"/> : p.playing ? <Pause/> : <Play/>}</button>
    <button className="qh-mini-control" aria-label="Next ayah" onClick={() => quranPlayer.step(1)} disabled={!p.audio}><SkipForward/></button>
    <span className="qh-mini-progress" aria-hidden="true"><i style={{width:`${playerProgress(p.cur,p.dur)}%`}}/></span>
  </section>,document.body);
}