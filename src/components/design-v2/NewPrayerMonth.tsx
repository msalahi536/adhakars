/* New-design (dark) full prayer timetable: a calm full-screen month (no dock), one row per day with all six
   times, today highlighted and scrolled into view, month by month. Times come from fetchMonth (same source and
   settings as the Salah page, memory only, so alerts and widgets are untouched). */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Portal } from "@/components/Portal";
import { triggerHaptic } from "@/lib/theme";
import { PRAYER_ORDER, dateKey, fetchMonth, getPrayerSettings, peekMonth, type DayTimes } from "@/lib/prayer-times";
import "./prayer-month.css";

const COLS: { id: (typeof PRAYER_ORDER)[number]; label: string }[] = [
  { id: "fajr", label: "Fajr" }, { id: "sunrise", label: "Sunrise" }, { id: "dhuhr", label: "Dhuhr" },
  { id: "asr", label: "Asr" }, { id: "maghrib", label: "Maghrib" }, { id: "isha", label: "Isha" },
];
const hm = (mins: number) => { const m = ((mins % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")}`; };

export function NewPrayerMonth({ trigger }: { trigger: (open: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  // load this month quietly while the Salah page is open, so the timetable opens already filled in
  useEffect(() => {
    const t = setTimeout(() => { const d = new Date(); void fetchMonth(d.getFullYear(), d.getMonth() + 1, getPrayerSettings()).catch(() => null); }, 900);
    return () => clearTimeout(t);
  }, []);
  return <>
    {trigger(() => { setOpen(true); void triggerHaptic("light"); })}
    {open && <Portal><Month onClose={() => setOpen(false)}/></Portal>}
  </>;
}

function Month({ onClose }: { onClose: () => void }) {
  const today = new Date();
  const todayKey = dateKey(today);
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() + 1 });
  const settings = getPrayerSettings();
  const [days, setDays] = useState<DayTimes[] | null>(() => peekMonth(today.getFullYear(), today.getMonth() + 1, settings));
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    setFailed(false);
    const ready = peekMonth(ym.y, ym.m, settings);
    if (ready) { setDays(ready); setLoading(false); return; }
    setLoading(true); // the previous month stays on screen, dimmed, until this one arrives
    void fetchMonth(ym.y, ym.m, settings).then(d => { if (!live) return; setLoading(false); if (d) setDays(d); else { setDays(null); setFailed(true); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ym.y, ym.m]);

  useEffect(() => {
    if (days && todayRef.current && scrollRef.current) {
      const box = scrollRef.current;
      box.scrollTop = Math.max(0, todayRef.current.offsetTop - box.clientHeight / 3);
    }
  }, [days]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("npm-open");
    return () => { window.removeEventListener("keydown", onKey); document.body.classList.remove("npm-open"); };
  }, [onClose]);

  const shift = (n: number) => { setYm(({ y, m }) => { const d = new Date(y, m - 1 + n, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; }); void triggerHaptic("light"); };
  const title = new Date(ym.y, ym.m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return <div className="npm" role="dialog" aria-modal="true" aria-label="Prayer times for the month">
    <div className="npm-top">
      <button type="button" className="npm-circle" aria-label="Close" onClick={onClose}><X/></button>
    </div>
    <h1 className="npm-title">Prayer times</h1>
    <div className="npm-month">
      <button type="button" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft/></button>
      <strong>{title}</strong>
      <button type="button" aria-label="Next month" onClick={() => shift(1)}><ChevronRight/></button>
    </div>
    {settings.location && <p className="npm-place">{settings.location.label}</p>}
    <div className="npm-card">
      <div className="npm-row npm-head" aria-hidden="true">
        <span/>{COLS.map(c => <span key={c.id} className={c.id === "sunrise" ? "is-dim" : ""}>{c.label}</span>)}
      </div>
      <div className={`npm-scroll${loading ? " is-loading" : ""}`} ref={scrollRef}>
        {!settings.location ? <p className="npm-note">Set your location on the Salah page to see the month.</p>
          : failed ? <p className="npm-note">Could not load this month. Check your connection and try again.</p>
          : !days ? <div className="npm-skeleton" aria-label="Loading">{Array.from({ length: 10 }, (_, i) => <i key={i}/>)}</div>
          : days.map(d => {
            const [y, m, dd] = d.key.split("-").map(Number);
            const date = new Date(y, m - 1, dd);
            const isToday = d.key === todayKey;
            return <div key={d.key} ref={isToday ? todayRef : undefined} className={`npm-row${isToday ? " is-today" : ""}${d.key < todayKey ? " is-past" : ""}${date.getDay() === 5 ? " is-friday" : ""}`}>
              <span className="npm-date"><b>{dd}</b><small>{date.toLocaleDateString(undefined, { weekday: "short" })}</small></span>
              {COLS.map(c => <span key={c.id} className={c.id === "sunrise" ? "is-dim" : ""}>{hm(d.times[c.id])}</span>)}
            </div>;
          })}
      </div>
    </div>
  </div>;
}
