import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, BookOpen, Check, ChevronRight, Search, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import verseArt from "@/assets/home-verse-mountains.png.asset.json";
import alignmentReference from "@/assets/home-alignment-reference.png.asset.json";
import { addDays, fetchDay, formatCountdown, getPrayerSettings, nextSlot, slotsForDay, type Slot } from "@/lib/prayer-times";
import { isSectionComplete, todayKey } from "@/lib/storage";
import { getVerseByKey, stripTags } from "@/lib/quran";
import { EMPTY_GOALS, readPersonalGoals, type PersonalGoals } from "./goals";

type DailyVerse = { arabic: string; translation: string; reference: string | null };
const GOALS_KEY = "adhkar:home-goals";

function Mosque() {
  return <svg viewBox="0 0 28 28" aria-hidden="true" fill="currentColor"><path d="M13.3 2h1.4v4h-1.4zM14 6C8 10 5.5 13 5.5 20h17C22.5 13 20 10 14 6ZM4 21h20v2H4zM2 25h24v1.5H2z"/></svg>;
}

function DuaHands() {
  return <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M5 14V7a1.2 1.2 0 0 1 2.4 0v6V4.5a1.2 1.2 0 0 1 2.4 0V12 3.5a1.2 1.2 0 0 1 2.4 0V14l-1.8-2a1.4 1.4 0 0 0-2 2l3 4V24H6v-6l-2-3a1.3 1.3 0 0 1 1-2ZM23 14V7a1.2 1.2 0 0 0-2.4 0v6V4.5a1.2 1.2 0 0 0-2.4 0V12 3.5a1.2 1.2 0 0 0-2.4 0V14l1.8-2a1.4 1.4 0 0 1 2 2l-3 4V24H22v-6l2-3a1.3 1.3 0 0 0-1-2Z"/></svg>;
}

function AdhkarBeads() {
  return <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">{Array.from({ length: 10 }, (_, index) => { const angle = (155 + index * 27) * Math.PI / 180; return <circle key={index} cx={14 + 8 * Math.cos(angle)} cy={13 + 8 * Math.sin(angle)} r="1.15" />; })}<path d="m7 19-3 5m3-5 1 4M3 25l2 1"/></svg>;
}

function TasbihCircle() {
  return <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor">{Array.from({ length: 14 }, (_, index) => <circle key={index} cx={14 + 9 * Math.cos(index * Math.PI / 7)} cy={14 + 9 * Math.sin(index * Math.PI / 7)} r=".75" />)}</svg>;
}

function MoreSquares() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>;
}

function ReferenceOverlay() {
  const [visible, setVisible] = useState(false);
  useEffect(() => { if (import.meta.env.DEV) setVisible(new URLSearchParams(window.location.search).get("ref") === "1"); }, []);
  return import.meta.env.DEV && visible ? <img src={alignmentReference.url} className="home-reference-overlay" alt="" aria-hidden="true" /> : null;
}

function VerseArabic({ text }: { text: string }) {
  const element = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const node = element.current;
    if (!node) return;
    const fit = () => {
      node.style.whiteSpace = "nowrap";
      let size = 22;
      node.style.fontSize = `${size}px`;
      while (node.scrollWidth > node.clientWidth && size > 17) {
        size -= 1;
        node.style.fontSize = `${size}px`;
      }
      if (node.scrollWidth > node.clientWidth) node.style.whiteSpace = "normal";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    let active = true;
    void document.fonts.ready.then(() => { if (active) fit(); });
    fit();
    return () => { active = false; observer.disconnect(); };
  }, [text]);
  return <p ref={element} className="home-verse-arabic" lang="ar" dir="rtl">{text}</p>;
}

export function HomeDashboard() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [now, setNow] = useState<Date | null>(null);
  const [located, setLocated] = useState(false);
  const [verse, setVerse] = useState<DailyVerse | null>(null);
  const [verseError, setVerseError] = useState(false);
  const [verseAttempt, setVerseAttempt] = useState(0);
  const [adhkarOpen, setAdhkarOpen] = useState(false);
  const [manual, setManual] = useState<PersonalGoals>(EMPTY_GOALS);
  const [morning, setMorning] = useState(false);
  const [evening, setEvening] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setNow(new Date());
      setMorning(isSectionComplete("morning"));
      setEvening(isSectionComplete("evening"));
      try { setManual(readPersonalGoals(localStorage.getItem(GOALS_KEY), todayKey())); } catch { setManual(EMPTY_GOALS); }
    };
    refresh();
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener("adhkar:streak-update", refresh);
    window.addEventListener("storage", refresh);
    return () => { clearInterval(timer); window.removeEventListener("adhkar:streak-update", refresh); window.removeEventListener("storage", refresh); };
  }, []);

  useEffect(() => {
    let alive = true;
    let generation = 0;
    const load = async () => {
      const request = ++generation;
      const settings = getPrayerSettings();
      setLocated(Boolean(settings.location));
      if (!settings.location) { setSlots([]); return; }
      const date = new Date();
      const days = await Promise.all([fetchDay(date, settings), fetchDay(addDays(date, 1), settings)]);
      if (alive && request === generation) setSlots(days.flatMap(day => day ? slotsForDay(day).filter(slot => slot.id !== "sunrise") : []));
    };
    void load();
    const visible = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("adhkar:prayer-settings", load);
    document.addEventListener("visibilitychange", visible);
    return () => { alive = false; window.removeEventListener("adhkar:prayer-settings", load); document.removeEventListener("visibilitychange", visible); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setVerseError(false);
    const load = async () => {
      try {
        const response = await fetch("/api/widgets", { signal: controller.signal });
        if (response.ok) {
          const data = await response.json() as { quran_verse?: DailyVerse };
          if (data.quran_verse?.arabic && data.quran_verse.translation) {
            if (!controller.signal.aborted) setVerse(data.quran_verse);
            return;
          }
        }
      } catch { if (controller.signal.aborted) return; }
      try {
        const item = await getVerseByKey("33:41");
        if (!controller.signal.aborted) setVerse({ arabic: item.text, translation: item.translation, reference: "Surah Al-Ahzab · 33:41" });
      } catch { if (!controller.signal.aborted) setVerseError(true); }
    };
    void load();
    return () => controller.abort();
  }, [verseAttempt]);

  const next = now ? nextSlot(slots, now) : null;
  const completed = Number(morning) + Number(evening) + Number(manual.quran) + Number(manual.prayer);
  const toggle = (key: keyof PersonalGoals) => {
    const updated = { ...manual, [key]: !manual[key] };
    setManual(updated);
    try { localStorage.setItem(GOALS_KEY, JSON.stringify({ day: todayKey(), ...updated })); } catch { /* device storage unavailable */ }
  };

  return <>
    <main className="scroll-area home-scroll">
      <div className="home-inner">
        <header className="home-top">
          <div className="home-top-actions">
            <Button asChild variant="ghost" size="icon" className="glass-tile home-circle" aria-label="Search Quran" title="Search Quran"><Link to="/app/quran"><Search /></Link></Button>
            <Button asChild variant="ghost" size="icon" className="glass-tile home-circle" aria-label="Prayer alerts" title="Prayer alerts"><Link to="/app/salah"><Bell /></Link></Button>
          </div>
        </header>
        <div className="home-greeting">
          <h1>Assalamu Alaikum</h1>
          <p>A companion for your daily deen.</p>
        </div>
        <Button asChild variant="ghost" className="glass-milk home-prayer">
          <Link to="/app/salah">
            <span className="glass-tile home-prayer-icon"><Mosque /></span>
            <span className="home-prayer-name"><span>Next Prayer</span><strong>{next?.label ?? "Fajr"}</strong></span>
            <span className="home-prayer-time">{next && now ? <><span>in</span><span className="home-countdown">{formatCountdown(next.at.getTime() - now.getTime())}</span></> : <small>{located ? "View prayer times" : "Set your location"}</small>}<ChevronRight className="home-chevron" /></span>
          </Link>
        </Button>
        <div className="home-shortcuts">
          <Button asChild variant="ghost" className="glass-tile home-shortcut"><Link to="/app/quran"><BookOpen /><span>Quran</span></Link></Button>
          <Button variant="ghost" className="glass-tile home-shortcut" onClick={() => setAdhkarOpen(true)}><AdhkarBeads /><span>Adhkar</span></Button>
          <Button asChild variant="ghost" className="glass-tile home-shortcut"><Link to="/app/duas"><DuaHands /><span>Duas</span></Link></Button>
          <Button asChild variant="ghost" className="glass-tile home-shortcut"><Link to="/app/tasbih"><TasbihCircle /><span>Tasbih</span></Link></Button>
          <Button asChild variant="ghost" className="glass-tile home-shortcut"><Link to="/app/more"><MoreSquares /><span>More</span></Link></Button>
        </div>
        <section className="glass-milk home-verse" style={{ "--home-verse-art": `url(${verseArt.url})` } as CSSProperties} aria-label="Verse of the day">
          <h2><BookOpen /><span>Verse of the Day</span></h2>
          {verse ? <>
            <VerseArabic text={stripTags(verse.arabic)} />
            <p className="home-verse-translation">“{stripTags(verse.translation)}”</p>
            <p className="home-verse-reference">{verse.reference}</p>
          </> : <div className="home-verse-loading">{verseError ? <Button variant="ghost" onClick={() => setVerseAttempt(value => value + 1)}>Retry daily verse</Button> : <span>Loading today’s verse…</span>}</div>}
        </section>
        <section className="home-goals" aria-labelledby="home-goals-title">
          <div className="home-goals-heading"><h2 id="home-goals-title">Today’s Goals</h2><span>{completed} of 4</span></div>
          <div className="glass-goals home-goal-list">
            <GoalRow label="Morning Adhkar" to="/app/morning" done={morning} />
            <GoalRow label="Quran Reading" to="/app/quran" done={manual.quran} onToggle={() => toggle("quran")} />
            <GoalRow label="Evening Adhkar" to="/app/evening" done={evening} />
            <GoalRow label="Prayer (All 5)" to="/app/salah" done={manual.prayer} onToggle={() => toggle("prayer")} />
          </div>
        </section>
      </div>
    </main>
    <ReferenceOverlay />
    <Dialog open={adhkarOpen} onOpenChange={setAdhkarOpen}>
      <DialogContent className="home-adhkar-dialog">
        <DialogHeader><DialogTitle>Daily Adhkar</DialogTitle><DialogDescription>Your morning and evening remembrance.</DialogDescription></DialogHeader>
        <Button asChild variant="outline" className="home-adhkar-choice"><Link to="/app/morning" onClick={() => setAdhkarOpen(false)}><Sun /><span>Morning Adhkar</span><ChevronRight /></Link></Button>
        <Button asChild variant="outline" className="home-adhkar-choice"><Link to="/app/evening" onClick={() => setAdhkarOpen(false)}><Moon /><span>Evening Adhkar</span><ChevronRight /></Link></Button>
      </DialogContent>
    </Dialog>
  </>;
}

function GoalRow({ label, to, done, onToggle }: { label: string; to: "/app/morning" | "/app/quran" | "/app/evening" | "/app/salah"; done: boolean; onToggle?: () => void }) {
  return <div className="home-goal-row">
    {onToggle ? <Button variant="ghost" size="icon" className={`home-goal-check ${done ? "is-done" : ""}`} onClick={onToggle} aria-label={`Mark ${label} ${done ? "incomplete" : "complete"}`} aria-pressed={done}>{done && <Check />}</Button> : <span className={`home-goal-check ${done ? "is-done" : ""}`} aria-label={done ? "Complete" : "Not complete"}>{done && <Check />}</span>}
    <Link to={to}><span>{label}</span><ChevronRight /></Link>
  </div>;
}