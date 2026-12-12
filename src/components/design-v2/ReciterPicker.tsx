import "./sheets";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Play, Search, Square } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getChapterAudio, POPULAR_RECITERS, RECITERS, reciterHasSurah, reciterName, reciterPhoto, reciterSubtitle, searchReciters, type Reciter } from "@/lib/quran";
import { quranPlayer } from "@/lib/quran-player";
import { localReciterPhoto } from "@/lib/reciter-photos";
import "./reciter-picker.css";

const GROUPS: { group: Reciter["group"]; title: string }[] = [
  { group: 1, title: "All reciters" },
  { group: 2, title: "Haramain Taraweeh" },
  { group: 3, title: "Other qira’at" },
  { group: 4, title: "With translation" },
];

function Portrait({ r }: { r: Reciter }) {
  const name = reciterName(r);
  const src = localReciterPhoto(name) ?? reciterPhoto(r);
  const [failed, setFailed] = useState(false);
  const initials = name.replace(/^(Al-|As-|Ash-|Abu |Abd)/i, "").split(/[\s-]+/).filter(Boolean).map(n => n[0]).slice(0, 2).join("").toUpperCase();
  return <span className="rp-photo" aria-hidden="true">{src && !failed ? <img src={src} alt="" width="44" height="44" loading="lazy" onError={() => setFailed(true)}/> : <span>{initials}</span>}</span>;
}

type Preview = { id: number; state: "loading" | "playing"; progress: number };
const PREVIEW_MAX = 25; // seconds: Al-Fatihah's opening ayat, enough to hear the voice

/** Plays the opening of Al-Fatihah by a reciter. Pauses the main recitation while it plays and
 *  resumes it after; only one preview at a time. */
function usePreview() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null), resume = useRef(false), token = useRef(0);
  const stop = () => {
    token.current++;
    const a = audio.current; audio.current = null;
    if (a) { a.onended = a.ontimeupdate = a.onerror = null; a.pause(); a.removeAttribute("src"); a.load(); }
    setPreview(null);
    if (resume.current) { resume.current = false; quranPlayer.toggle(true); }
  };
  const start = async (r: Reciter) => {
    stop();
    const t = ++token.current;
    if (quranPlayer.get().playing) { quranPlayer.pause(); resume.current = true; }
    setPreview({ id: r.id, state: "loading", progress: 0 });
    // created inside the tap so iOS lets it play
    const a = new Audio(); a.preload = "auto"; a.setAttribute("playsinline", ""); audio.current = a;
    try {
      const { url, timings } = await getChapterAudio(r.id, 1);
      if (t !== token.current) return;
      // stop after the second or third ayah, whichever lands nearest the limit
      const end = Math.min(PREVIEW_MAX, ((timings.find(x => x.key === "1:3")?.to ?? timings[1]?.to ?? PREVIEW_MAX * 1000) / 1000) || PREVIEW_MAX);
      a.src = url;
      a.ontimeupdate = () => { if (t !== token.current) return; if (a.currentTime >= end) { stop(); return; } setPreview({ id: r.id, state: "playing", progress: a.currentTime / end }); };
      a.onended = () => { if (t === token.current) stop(); };
      a.onerror = () => { if (t === token.current) stop(); };
      await a.play();
      if (t === token.current) setPreview({ id: r.id, state: "playing", progress: 0 });
    } catch { if (t === token.current) stop(); }
  };
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return { preview, start, stop };
}

function Row({ r, selected, pick, preview, play }: { r: Reciter; selected: boolean; pick: (id: number) => void; preview: Preview | null; play: (r: Reciter) => void }) {
  const mine = preview?.id === r.id;
  const can = reciterHasSurah(r, 1);
  return <div className={`rp-row${selected ? " is-selected" : ""}`}>
    <button type="button" className="rp-pick" aria-pressed={selected} onClick={() => pick(r.id)}>
      <Portrait r={r}/>
      <span className="rp-copy"><strong>{reciterName(r)}</strong><small>{reciterSubtitle(r)}</small></span>
      {selected && <Check className="rp-check" size={18} strokeWidth={2.2} aria-label="Selected"/>}
    </button>
    {can && <button type="button" className={`rp-preview${mine ? " is-on" : ""}`} style={{ ["--p" as string]: mine ? preview!.progress : 0 }}
      aria-label={mine ? `Stop ${reciterName(r)}` : `Hear ${reciterName(r)} recite Al-Fatihah`} onClick={() => play(r)}>
      {mine && preview!.state === "loading" ? <Loader2 size={15} className="rp-spin"/> : mine ? <Square size={11} fill="currentColor"/> : <Play size={13} fill="currentColor" className="rp-play"/>}
    </button>}
  </div>;
}

/** Reciter picker for the new design: portraits, the usual picks first, then everyone grouped. */
export function ReciterPicker({ selected, select, close, busy = false }: { selected: number; select: (id: number) => void; close: () => void; busy?: boolean }) {
  const [q, setQ] = useState("");
  const results = useMemo(() => (q.trim() ? searchReciters(q, 40) : null), [q]);
  const popular = useMemo(() => POPULAR_RECITERS.map(id => RECITERS.find(r => r.id === id)).filter((r): r is Reciter => !!r), []);
  const { preview, start, stop } = usePreview();
  const pick = (id: number) => { if (!busy) { stop(); select(id); } };
  const play = (r: Reciter) => { if (preview?.id === r.id) stop(); else void start(r); };
  return <Dialog open onOpenChange={v => { if (!v) { stop(); close(); } }}>
    <DialogContent className="rp-sheet" aria-describedby={undefined} onOpenAutoFocus={e => e.preventDefault()}>
      <span className="rp-grabber" aria-hidden="true"/>
      <DialogTitle className="rp-title">Reciter</DialogTitle>
      <label className="rp-search"><Search size={17} aria-hidden="true"/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search reciters" aria-label="Search reciters" autoComplete="off"/></label>
      <div className="rp-list" aria-busy={busy}>
        {results ? (results.length ? <section><div className="rp-card">{results.map(r => <Row key={r.id} r={r} selected={r.id === selected} pick={pick} preview={preview} play={play}/>)}</div></section> : <p className="rp-empty">No reciter matches “{q}”.</p>) : <>
          <section><h3>Popular</h3><div className="rp-card">{popular.map(r => <Row key={r.id} r={r} selected={r.id === selected} pick={pick} preview={preview} play={play}/>)}</div></section>
          {GROUPS.map(g => { const list = RECITERS.filter(r => r.group === g.group && !(g.group === 1 && POPULAR_RECITERS.includes(r.id))); return list.length ? <section key={g.group}><h3>{g.title}</h3><div className="rp-card">{list.map(r => <Row key={r.id} r={r} selected={r.id === selected} pick={pick} preview={preview} play={play}/>)}</div></section> : null; })}
        </>}
      </div>
    </DialogContent>
  </Dialog>;
}
