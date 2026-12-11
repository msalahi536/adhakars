/* New-design (dark) Tasbih. Presentation only: app.tasbih owns the count, target, haptics, widget sync
   and reset confirmation. Tapping anywhere on the ring counts; the dhikr card swipes or steps through phrases. */
import { useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, RotateCcw, Undo2 } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { LibraryTop } from "./NewLibrary";
import "./library.css";
import "./tasbih-v2.css";

export const TASBIH_DHIKR = [
  { ar: "سُبْحَانَ ٱللَّٰهِ", name: "SubhanAllah", en: "Glory be to Allah" },
  { ar: "ٱلْحَمْدُ لِلَّٰهِ", name: "Alhamdulillah", en: "All praise is for Allah" },
  { ar: "ٱللَّٰهُ أَكْبَرُ", name: "Allahu Akbar", en: "Allah is the Greatest" },
  { ar: "لَا إِلَٰهَ إِلَّا ٱللَّٰهُ", name: "La ilaha illallah", en: "There is no god but Allah" },
  { ar: "أَسْتَغْفِرُ ٱللَّٰهَ", name: "Astaghfirullah", en: "I seek Allah's forgiveness" },
] as const;

const R = 140; // ring radius in the 310 viewBox, stroke 20
const C = 2 * Math.PI * R;

export function NewTasbih({ total, milestone, milestones, onTap, onUndo, onReset, onMilestone, dhikr, onDhikr, overlay }: {
  total: number; milestone: number; milestones: readonly number[];
  onTap: () => void; onUndo: () => void; onReset: () => void; onMilestone: (m: number) => void;
  dhikr: number; onDhikr: (i: number) => void; overlay?: ReactNode;
}) {
  const [picker, setPicker] = useState(false);
  const [pressed, setPressed] = useState(false);
  const swipe = useRef<number | null>(null);
  const has = milestone > 0;
  const round = has ? Math.floor(total / milestone) + 1 : 1;
  const inRound = has ? total % milestone : 0;
  const progress = has ? (inRound === 0 && total > 0 ? 1 : inRound / milestone) : 0;
  const d = TASBIH_DHIKR[dhikr] ?? TASBIH_DHIKR[0];
  const step = (n: number) => onDhikr((dhikr + n + TASBIH_DHIKR.length) % TASBIH_DHIKR.length);

  return <><HomeSky tone="quran"/><main className="new-library nt-page" data-testid="new-tasbih">
    <LibraryTop/>
    <div className="nt-ring-wrap">
      <div role="button" tabIndex={0} aria-label={`Count ${d.name}. ${total} so far`} className={`nt-ring${pressed ? " is-pressed" : ""}`}
        onPointerDown={() => { setPressed(true); setPicker(false); onTap(); }} onPointerUp={() => setPressed(false)} onPointerLeave={() => setPressed(false)} onPointerCancel={() => setPressed(false)}
        onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); onTap(); } }}>
        <svg viewBox="0 0 310 310" aria-hidden="true">
          <defs><linearGradient id="nt-arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6f818a"/><stop offset="1" stopColor="#b8c6ce"/></linearGradient></defs>
          <circle className="nt-track" cx="155" cy="155" r={R}/>
          <circle className="nt-arc" cx="155" cy="155" r={R} stroke="url(#nt-arc)" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ opacity: progress > 0 ? 1 : 0 }}/>
        </svg>
        <span className="nt-count">{total}</span>
      </div>
      <button type="button" className="nt-target" onClick={() => setPicker(p => !p)} aria-expanded={picker}>
        {has ? (round > 1 ? `Round ${round} · of ${milestone}` : `of ${milestone}`) : "No limit"}<ChevronDown/>
      </button>
      {picker && <div className="nt-picker" role="menu">
        {milestones.map(m => <button key={m} role="menuitemradio" aria-checked={m === milestone} className={m === milestone ? "is-on" : ""} onClick={() => { onMilestone(m); setPicker(false); }}>{m === 0 ? "No limit" : m}</button>)}
      </div>}
    </div>

    <div className="nt-controls">
      <button type="button" onClick={onUndo} aria-label="Undo one"><Undo2/></button>
      <span aria-hidden="true"/>
      <button type="button" onClick={onReset} aria-label="Reset counter"><RotateCcw/></button>
    </div>

    <div className="nl-card nt-dhikr"
      onPointerDown={e => { swipe.current = e.clientX; }}
      onPointerUp={e => { if (swipe.current !== null && Math.abs(e.clientX - swipe.current) > 40) step(e.clientX < swipe.current ? 1 : -1); swipe.current = null; }}>
      <button type="button" className="nt-step" onClick={() => step(-1)} aria-label="Previous dhikr"><ChevronLeft/></button>
      <div className="nt-dhikr-copy" aria-live="polite">
        <p dir="rtl" lang="ar">{d.ar}</p>
        <small>{d.name} · {d.en}</small>
      </div>
      <button type="button" className="nt-step" onClick={() => step(1)} aria-label="Next dhikr"><ChevronRight/></button>
    </div>
    <div className="nt-dots" aria-hidden="true">{TASBIH_DHIKR.map((_, i) => <i key={i} className={i === dhikr ? "is-on" : ""}/>)}</div>
    {overlay}
  </main></>;
}
