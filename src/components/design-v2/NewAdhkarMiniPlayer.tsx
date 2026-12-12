/* New-design mini player for adhkar audio: the same bar as the Qur'an mini player (glass, play / next,
   thin progress), with the Husn mark as its artwork. Tap opens the adhkar player; swipe down stops it. */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { useHydrated } from "@tanstack/react-router";
import { recitationPlayer, usePlayer } from "@/lib/recitation-player";
import { getLastSection, setPopupOpen, usePopupOpen } from "@/lib/recitation-popup";
import { HusnLogo } from "./HusnLogo";
import { dismissDown, playerProgress } from "./quran-hub-rules";
import { triggerTick } from "@/lib/theme";
import "./quran-hub.css";

function FilledControl({ kind }: { kind: "play" | "pause" | "next" }) {
  return <svg viewBox="0 0 16 16" fill="currentColor" stroke="none" aria-hidden="true">{kind === "pause" ? <path d="M3 2h4v12H3zM9 2h4v12H9z"/> : kind === "next" ? <path d="M2 2v12l9-6zM12 2h2v12h-2z"/> : <path d="M3 2v12l11-6z"/>}</svg>;
}

export function NewAdhkarMiniPlayer() {
  const player = usePlayer();
  const open = usePopupOpen();
  const hydrated = useHydrated();
  const start = useRef<{ x: number; y: number } | null>(null);
  const [tucked, setTucked] = useState(false);
  const shown = hydrated && !!player.track && !open;
  useEffect(() => {
    document.body.classList.toggle("has-adhkar-mini", shown);
    return () => document.body.classList.remove("has-adhkar-mini");
  }, [shown]);
  if (!shown || !player.track) return null;
  const track = player.track;
  const openPopup = () => {
    void triggerTick();
    const sec = getLastSection();
    const fromSection = sec && sec.tracks.some(t => t.dhikrId === track.dhikrId) ? sec : null;
    setPopupOpen({ openerId: track.dhikrId, title: track.title, tracks: player.queue.length ? player.queue : fromSection?.tracks ?? [track], label: player.queueLabel ?? fromSection?.label ?? null, track });
  };
  return createPortal(<section className={`qh-mini is-adhkar${tucked ? " is-tucked" : ""}`} aria-label="Adhkar mini player"
    onPointerDown={e => { start.current = { x: e.clientX, y: e.clientY }; }}
    onPointerUp={e => { const from = start.current; start.current = null; if (from && dismissDown(e.clientX - from.x, e.clientY - from.y)) { e.preventDefault(); recitationPlayer.stop(); } }}
    onPointerCancel={() => { start.current = null; }}>
    <button className="qh-mini-open" aria-label={`Now playing ${track.title}`} onClick={() => { if (tucked) { setTucked(false); return; } openPopup(); }}>
      <span className="qh-mini-photo qh-mini-husn"><HusnLogo/></span>
      <span className="qh-mini-copy"><strong>{player.queueLabel ?? track.title}</strong><small>{player.queueLabel ? track.title : "Imam Taha Hassane"}</small></span>
    </button>
    <button className="qh-mini-control" aria-label={player.playing ? "Pause recitation" : "Play recitation"} onClick={() => recitationPlayer.toggle()}><FilledControl kind={player.playing ? "pause" : "play"}/></button>
    <button className="qh-mini-control qh-mini-tuck" aria-label="Make the player smaller" onClick={() => setTucked(true)}><X/></button>
    <span className="qh-mini-progress" aria-hidden="true"><i style={{ width: `${playerProgress(player.current, player.duration)}%` }}/></span>
  </section>, document.body);
}
