import { useEffect, useRef, useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { findReciter, reciterName, reciterPhoto } from "@/lib/quran";
import { localReciterPhoto } from "@/lib/reciter-photos";
import { quranPlayer, useQuranPlayer } from "@/lib/quran-player";
import { dismissDown, playerProgress } from "./quran-hub-rules";
import { stopHubPlayback, useHubPlaybackPending } from "./quran-hub-data";
import { NowPlaying, OPEN_LISTEN } from "./NowPlaying";

function FilledControl({ kind }: { kind: "play" | "pause" | "next" }) {
  return <svg viewBox="0 0 16 16" fill="currentColor" stroke="none" aria-hidden="true">{kind === "pause" ? <path d="M3 2h4v12H3zM9 2h4v12H9z"/> : kind === "next" ? <path d="M2 2v12l9-6zM12 2h2v12h-2z"/> : <path d="M3 2v12l11-6z"/>}</svg>;
}

export function NewQuranMiniPlayer() {
  const p = useQuranPlayer();
  const hydrated = useHydrated();
  const pending = useHubPlaybackPending();
  const [open,setOpen] = useState(false);
  const [tucked,setTucked] = useState(false);
  useEffect(() => { const show = () => setOpen(true); window.addEventListener(OPEN_LISTEN,show); return () => window.removeEventListener(OPEN_LISTEN,show); },[]);
  const start = useRef<{x:number;y:number} | null>(null);
  if (!hydrated || !p.chapter) return null;
  const reciter = findReciter(p.reciterId);
  const name = reciterName(reciter);
  const photo = localReciterPhoto(name) ?? reciterPhoto(reciter);
  const ayah = Number(p.pos.key?.split(":")[1]) || 1;
  return createPortal(<>{p.started && <section className={`qh-mini${tucked ? " is-tucked" : ""}`} aria-label="Quran mini player" onPointerDown={e => { start.current = {x:e.clientX,y:e.clientY}; }} onPointerUp={e => {
    const from = start.current; start.current = null;
    if (from && dismissDown(e.clientX-from.x,e.clientY-from.y)) { e.preventDefault(); stopHubPlayback(); }
  }} onPointerCancel={() => { start.current = null; }}>
    <button className="qh-mini-open" aria-label={`Now playing ${p.chapterName}, Ayah ${ayah}`} onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onClick={() => {if(tucked){setTucked(false);return;}if(quranPlayer.get().chapter)setOpen(true);}}>
      <span className="qh-mini-photo">{photo ? <img src={photo} width="36" height="36" alt="" onError={e => { e.currentTarget.style.display="none"; }}/>:null}<span>{name.split(" ").map(n=>n[0]).slice(0,2).join("")}</span></span>
      <span className="qh-mini-copy"><strong>{p.chapterName} · Ayah {ayah}</strong><small>{name}</small></span>
    </button>
    <button className="qh-mini-control" aria-label={p.playing ? "Pause recitation" : "Play recitation"} onClick={() => quranPlayer.toggle()} disabled={(p.loading&&!p.playing)||pending!==null}>{(p.loading&&!p.playing)||pending!==null ? <Loader2 className="qh-spin"/> : <FilledControl kind={p.playing ? "pause" : "play"}/>}</button>
    <button className="qh-mini-control qh-mini-tuck" aria-label="Make the player smaller" onClick={() => setTucked(true)}><X/></button>
    <span className="qh-mini-progress" aria-hidden="true"><i style={{width:`${playerProgress(p.cur,p.dur)}%`}}/></span>
  </section>}<NowPlaying open={open} close={()=>setOpen(false)}/></>,document.body);
}