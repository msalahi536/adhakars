/* New-design (dark) Hifz, from the owner's approved mockups: a calm 3-step setup (what you know, daily time
   on a dial, your plan), a home with one session card, and plain tool pages (My Mushaf by juz, weak spots,
   reminders, edit plan, why this works). All scheduling stays in the engine (src/lib/hifz): FSRS spaced
   review, review before new, honest grading. The session, quizzes and sleep practice keep their screens. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpDown, FlaskConical, BookOpen, Check, ChevronLeft, ChevronRight, Bell, ListOrdered, Mic, Moon, Search, SlidersHorizontal, Target, Lightbulb, MoonStar } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { Switch } from "@/components/ui/switch";
import { SurahBanner } from "@/components/quran-v2/SurahBanner";
import {
  buildSession, buildTimeline, createState, defaultPlan, juzOfPage, juzPages, memoryMap, memorySummary, memorizationSequence,
  monthYear, recordSalah, saveState, stats, todayISO, weakSpotList,
  type HifzPlan, type HifzState, type MemoryLevel, type QuranIndex, type Session,
} from "@/lib/hifz";
import { flattenSession, knownPages, quranIndexOptions, saveActiveSession } from "@/lib/hifz/program";
import { getHifzReminders, rescheduleHifzReminders, setHifzReminders, toggleHifzReminder, type HifzReminderPrefs } from "@/lib/hifz/reminders";
import { reciteChaptersOptions } from "@/lib/recite/data";
import { getVerses, type Chapter } from "@/lib/quran";
import { triggerHaptic, triggerTick } from "@/lib/theme";
import { bestAutomaticPace } from "@/components/hifz/automatic-pace";
import { pendingMilestones } from "@/components/hifz/MilestoneMoment";
import { milestoneKey } from "@/components/hifz/enhancement-rules";
import type { Milestone } from "@/lib/hifz/insights";
import "./library.css";
import "./hifz-v2.css";

const CELEBRATED_KEY = "hifz_celebrated_v1";
const MINUTE_CHOICES = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

/* ---------------- shared bits ---------------- */

function MushafArt() {
  return <img className="hz2-art" src="/hifz/mushaf-stand.png" alt="" aria-hidden="true" width={640} height={601}/>;
}

function Back({ onClick, label = "Back" }: { onClick: () => void; label?: string }) {
  return <button type="button" className="nl-circle hz2-back" aria-label={label} onClick={() => { void triggerTick(); onClick(); }}><ChevronLeft/></button>;
}

/** Daily time on a dial: drag around it (or tap a point) in 5-minute steps, with a tick under the finger. */
function TimeDial({ value, onChange, caption, small = false }: { value: number; onChange: (m: number) => void; caption?: string; small?: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const last = useRef(value);
  const angleOf = (m: number) => ((m - 15) / 60) * 360; // 15 at the top, a full turn = 60 minutes
  const fromPoint = (x: number, y: number) => {
    const r = ref.current!.getBoundingClientRect();
    const a = (Math.atan2(x - (r.left + r.width / 2), -(y - (r.top + r.height / 2))) * 180 / Math.PI + 360) % 360;
    const m = 15 + Math.round((a / 360) * 60 / 5) * 5;
    return Math.min(60, Math.max(15, m === 75 ? 15 : m));
  };
  const set = (m: number) => { if (m !== last.current) { last.current = m; void triggerTick(); onChange(m); } };
  const R = 46, C = 2 * Math.PI * R;
  const frac = Math.max(0.02, (value - 15) / 60 + 0.0001);
  const knob = angleOf(value) * Math.PI / 180;
  return <div className={`hz2-dial${small ? " is-small" : ""}`} ref={ref} role="slider" aria-label="Daily time" aria-valuemin={15} aria-valuemax={60} aria-valuenow={value} tabIndex={0}
    onKeyDown={e => { if (e.key === "ArrowRight" || e.key === "ArrowUp") set(Math.min(60, value + 5)); if (e.key === "ArrowLeft" || e.key === "ArrowDown") set(Math.max(15, value - 5)); }}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); set(fromPoint(e.clientX, e.clientY)); }}
    onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) set(fromPoint(e.clientX, e.clientY)); }}>
    <svg viewBox="0 0 120 120" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => { const a = i * 6 * Math.PI / 180, long = i % 5 === 0; return <line key={i} x1={60 + Math.sin(a) * 52} y1={60 - Math.cos(a) * 52} x2={60 + Math.sin(a) * (long ? 48 : 50)} y2={60 - Math.cos(a) * (long ? 48 : 50)} className={long ? "is-long" : ""}/>; })}
      <circle cx="60" cy="60" r={R} className="hz2-dial-track"/>
      <circle cx="60" cy="60" r={R} className="hz2-dial-arc" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 60 60)"/>
      <circle cx={60 + Math.sin(knob) * R} cy={60 - Math.cos(knob) * R} r="4.2" className="hz2-dial-knob"/>
    </svg>
    {!small && <>{[["15", "top"], ["30", "right"], ["45", "bottom"], ["60", "left"]].map(([t, p]) => <span key={t} className={`hz2-dial-label is-${p}`}>{t}</span>)}</>}
    <div className="hz2-dial-value"><b>{value}</b><span> min</span>{caption && <small>{caption}</small>}</div>
  </div>;
}

/* ---------------- setup ---------------- */

export function NewHifzSetup({ done }: { done: () => void }) {
  const q = useSuspenseQuery(quranIndexOptions).data;
  const chapters = useSuspenseQuery(reciteChaptersOptions).data;
  const navigate = useNavigate();
  const today = todayISO();
  const [step, setStep] = useState(0);
  const [tab, setTab] = useState<"surahs" | "juz">("surahs");
  const [search, setSearch] = useState("");
  const [surahs, setSurahs] = useState<number[]>([]);
  const [juz, setJuz] = useState<number[]>([]);
  const [minutes, setMinutes] = useState(30);
  const [settled, setSettled] = useState(30);
  const [why, setWhy] = useState(false);
  useEffect(() => { document.body.classList.add("npm-open"); return () => document.body.classList.remove("npm-open"); }, []);
  // the engine's estimate is worked out once the dial stops moving
  useEffect(() => { const t = setTimeout(() => setSettled(minutes), 180); return () => clearTimeout(t); }, [minutes]);

  const known = useMemo(() => knownPages(q, juz, surahs), [q, juz, surahs]);
  const base: HifzPlan = useMemo(() => ({ ...defaultPlan(today), alreadyMemorized: known }), [today, known]);
  const pace = useMemo(() => bestAutomaticPace(base, q, settled), [base, q, settled]);
  const plan: HifzPlan = { ...base, dailyMinutes: settled, newLinesPerDay: pace.lines };
  const timeline = pace.timeline;
  const firstPage = useMemo(() => memorizationSequence(q, plan.order).find(p => !known.includes(p)), [q, known]);
  const firstSurah = firstPage ? chapters.find(c => c.id === Number(q.pages[firstPage - 1]?.verseKeys[0]?.split(":")[0])) : undefined;
  const list = chapters.filter(c => !search.trim() || `${c.id} ${c.name_simple} ${c.translated_name.name}`.toLowerCase().includes(search.trim().toLowerCase()));

  const finish = () => {
    void triggerHaptic("medium");
    saveState(createState(plan));
    done();
  };
  const next = () => { void triggerHaptic("light"); setStep(s => s + 1); };

  return <div className="hz2-flow" role="dialog" aria-modal="true" aria-label="Set up your hifz plan">
    <div className="hz2-flow-top">
      <Back onClick={() => step === 0 ? void navigate({ to: "/app/more" }) : setStep(s => s - 1)}/>
      {step > 0 && <span className="hz2-step">Step {step} of 3</span>}
    </div>

    {step === 0 && <div className="hz2-flow-body hz2-intro" key="intro">
      <div className="hz2-center"><MushafArt/>
        <h1 className="hz2-h1 is-center">Memorize with active recall</h1>
        <p className="hz2-lead is-center">Husn asks you to recall before you look, and brings each page back just before you'd forget it.</p>
        <p className="hz2-foot is-center">Built on active recall and spaced repetition research</p>
      </div>
      <div className="hz2-bottom"><button type="button" className="hz2-btn" onClick={next}>Get started</button></div>
    </div>}

    {step === 1 && <div className="hz2-flow-body" key="know">
      <h1 className="hz2-h1">What do you already know?</h1>
      <div className="hz2-seg" role="tablist" style={{ ["--i" as string]: tab === "juz" ? 1 : 0 }}>
        <span aria-hidden="true"/>
        <button type="button" role="tab" aria-selected={tab === "surahs"} className={tab === "surahs" ? "is-on" : ""} onClick={() => { setTab("surahs"); void triggerTick(); }}>Surahs</button>
        <button type="button" role="tab" aria-selected={tab === "juz"} className={tab === "juz" ? "is-on" : ""} onClick={() => { setTab("juz"); void triggerTick(); }}>Juz</button>
      </div>
      {tab === "surahs" ? <>
        <label className="hz2-search"><Search/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search surahs" aria-label="Search surahs"/></label>
        <ul className="hz2-surahs">{list.map(c => { const on = surahs.includes(c.id); return <li key={c.id}>
          <button type="button" aria-pressed={on} className={on ? "is-on" : ""} onClick={() => { void triggerTick(); setSurahs(s => on ? s.filter(x => x !== c.id) : [...s, c.id]); }}>
            <i>{c.id}</i><span><strong>{c.name_simple}</strong><small>{c.verses_count} ayahs</small></span><em lang="ar" dir="rtl">{c.name_arabic}</em>{on ? <Check className="hz2-tick"/> : <span className="hz2-tick"/>}
          </button></li>; })}</ul>
      </> : <div className="hz2-juz-grid">{Array.from({ length: 30 }, (_, i) => i + 1).map(j => { const on = juz.includes(j); return <button key={j} type="button" aria-pressed={on} className={on ? "is-on" : ""} onClick={() => { void triggerTick(); setJuz(s => on ? s.filter(x => x !== j) : [...s, j]); }}>Juz {j}</button>; })}</div>}
      <div className="hz2-bottom">
        {known.length > 0 && <span className="hz2-chosen">{surahs.length ? `${surahs.length} surah${surahs.length === 1 ? "" : "s"}` : ""}{surahs.length && juz.length ? " · " : ""}{juz.length ? `${juz.length} juz` : ""} · {known.length} pages selected</span>}
        <button type="button" className="hz2-btn" onClick={next}>Continue</button>
        <button type="button" className="hz2-link" onClick={() => { setSurahs([]); setJuz([]); next(); }}>I'm starting fresh</button>
      </div>
    </div>}

    {step === 2 && <div className="hz2-flow-body" key="time">
      <h1 className="hz2-h1">How much time each day?</h1>
      <div className="hz2-center"><TimeDial value={minutes} onChange={setMinutes} caption={settled === minutes ? `About ${pace.lines} new lines a day, after review` : " "}/></div>
      <div className="hz2-bottom"><button type="button" className="hz2-btn" onClick={next}>Continue</button></div>
    </div>}

    {step === 3 && <div className="hz2-flow-body" key="plan">
      <h1 className="hz2-h1">Your plan</h1>
      <div className="hz2-center">
        <p className="hz2-foot is-center">Estimated finish date</p>
        <p className="hz2-big">{monthYear(timeline.shortOnTime?.realisticFinishDate ?? timeline.finishDate)}</p>
        <p className="hz2-lead is-center">{settled} min a day</p>
        <PlanPath milestones={timeline.juzMilestones.map(m => m.juz)} start={firstSurah?.name_simple}/>
      </div>
      <div className="hz2-bottom">
        <button type="button" className="hz2-link" onClick={() => setWhy(true)}>Why this works</button>
        <button type="button" className="hz2-btn" onClick={finish}>Start memorizing</button>
      </div>
    </div>}
    {why && <WhyPage close={() => setWhy(false)} overlay/>}
  </div>;
}

/** The curved path of juz milestones from where you start to the end of the plan. */
function PlanPath({ milestones, start }: { milestones: number[]; start?: string }) {
  const marks = milestones.length <= 4 ? milestones : [0, 1, 2, 3].map(i => milestones[Math.round(i * (milestones.length - 1) / 3)]);
  const pts = [[14, 78], [92, 40], [168, 52], [246, 70], [306, 24]];
  return <div className="hz2-path" aria-label={start ? `You start with Surah ${start}` : "Your plan"}>
    <svg viewBox="0 0 320 100" aria-hidden="true"><path d="M14 78C44 50 70 38 92 40S140 52 168 52 222 78 246 70 290 34 306 24" strokeDasharray="3 5"/>
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 0 ? 5 : 3.5} className={i === 0 ? "is-start" : ""}/>)}</svg>
    {marks.slice(-4).map((j, i) => <span key={i} className="hz2-path-label" style={{ left: `${(pts[i + 1][0] / 320) * 100}%`, top: `${(pts[i + 1][1] / 100) * 100 - 26}%` }}>Juz {j}</span>)}
    {start && <span className="hz2-path-start">You start with<br/><b>Surah {start}</b></span>}
  </div>;
}

/* ---------------- home ---------------- */

type View = "home" | "mushaf" | { juz: number } | "weak" | "reminders" | "plan" | "why" | "salah" | "test";

export function NewHifzHome({ state, update, reset }: { state: HifzState; update: (s: HifzState) => void; reset: () => void }) {
  const q = useSuspenseQuery(quranIndexOptions).data;
  const chapters = useSuspenseQuery(reciteChaptersOptions).data;
  const names = useMemo(() => Object.fromEntries(chapters.map(c => [c.id, c.name_simple])), [chapters]);
  const navigate = useNavigate();
  const [today, setToday] = useState(todayISO);
  useEffect(() => { const id = setInterval(() => setToday(todayISO()), 30000); return () => clearInterval(id); }, []);
  const [view, setView] = useState<View>("home");
  const session = useMemo(() => buildSession(state, q, today), [state, q, today]);
  const st = useMemo(() => stats(state, q, today), [state, q, today]);
  const map = useMemo(() => memoryMap(state, today), [state, today]);
  const summary = useMemo(() => memorySummary(state, today), [state, today]);
  const weak = useMemo(() => weakSpotList(state, today), [state, today]);
  const [moment, setMoment] = useState<Milestone | null>(null);
  useEffect(() => { setMoment(pendingMilestones(state, q, names)[0] ?? null); }, [state, q, names]);

  const start = (s: Session = session) => {
    const items = flattenSession(s);
    if (!items.length) return;
    void triggerHaptic("medium");
    saveActiveSession({ date: today, items, done: 0, seconds: 0 });
    void navigate({ to: "/app/hifz/recite", search: { session: today, item: 0 } as never });
  };
  const go = (v: View) => { void triggerTick(); setView(v); };

  if (moment) return <MilestonePage moment={moment} done={() => {
    try { const keys: string[] = JSON.parse(localStorage.getItem(CELEBRATED_KEY) || "[]"); localStorage.setItem(CELEBRATED_KEY, JSON.stringify([...new Set([...keys, milestoneKey(moment)])])); } catch { /* optional */ }
    setMoment(pendingMilestones(state, q, names).filter(m => milestoneKey(m) !== milestoneKey(moment))[0] ?? null);
  }}/>;
  if (view === "mushaf") return <MushafPage map={map} summary={summary} back={() => go("home")} openJuz={j => go({ juz: j })}/>;
  if (typeof view === "object") return <JuzPage juz={view.juz} q={q} chapters={chapters} map={map} back={() => go("mushaf")} review={pages => start({ date: today, steps: [{ type: "manzil", pages, minutes: Math.round(pages.length * 2) }], totalMinutes: Math.round(pages.length * 2), dueCount: pages.length, carriedOver: 0 })}/>;
  if (view === "weak") return <WeakPage weak={weak} names={names} back={() => go("home")}/>;
  if (view === "reminders") return <RemindersPage state={state} q={q} back={() => go("home")}/>;
  if (view === "plan") return <PlanPage state={state} q={q} update={update} reset={reset} back={() => go("home")}/>;
  if (view === "why") return <WhyPage close={() => go("home")}/>;
  if (view === "test") return <CustomTestPage q={q} chapters={chapters} back={() => go("home")}/>;
  if (view === "salah") return <SalahPage state={state} q={q} names={names} update={update} back={() => go("home")}/>;

  // today's task in plain words
  const sabaq = session.steps.find(s => s.type === "sabaq");
  const reviewPages = session.steps.reduce((n, s) => n + (s.type === "manzil" || s.type === "sabqi" ? s.pages.length : 0), 0);
  const sabaqSurah = sabaq && sabaq.type === "sabaq" ? names[Number(q.pages[sabaq.page - 1]?.verseKeys[0]?.split(":")[0])] : undefined;
  const task = sabaq && sabaq.type === "sabaq" ? `${sabaqSurah ?? `Page ${sabaq.page}`} · ${sabaq.lines} new lines` : reviewPages ? `${reviewPages} page${reviewPages === 1 ? "" : "s"} to review` : "";
  const plan = sabaq && sabaq.type === "sabaq" ? (reviewPages ? `Review first, then ${sabaq.lines} new lines` : `${sabaq.lines} new lines`) : session.newPaused ?? "Review only today";
  const dueSoon = map.filter(p => p.daysLeft !== undefined && p.daysLeft <= 3 && p.level !== "new" && p.level !== "learning").length;
  const nextJuz = sabaq && sabaq.type === "sabaq" ? juzOfPage(sabaq.page) : null;
  const byJuz = Array.from({ length: 30 }, (_, i) => { const [a, b] = juzPages(i + 1); const pages = map.slice(a - 1, b); const mem = pages.filter(p => p.level !== "new" && p.level !== "learning").length; return mem / pages.length; });

  return <><HomeSky tone="quran"/><main className="new-library hz2-page" data-testid="new-hifz">
    <div className="nl-top"><Link to="/app/more" className="nl-circle" aria-label="Back to More"><ChevronLeft/></Link></div>
    <h1 className="nl-title">Hifz</h1>
    <p className="nl-subtitle">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</p>

    <section className="hz2-hero" aria-label="Today's session">
      <div className="hz2-hero-head"><strong>Today's session</strong>{task && <small>{task}</small>}</div>
      <div className="hz2-ring" aria-label={`${Math.round(st.percentOfQuran * 100)}% of the Qur'an memorized`}>
        <svg viewBox="0 0 120 120" aria-hidden="true">{byJuz.map((f, i) => { const a0 = (i / 30) * 2 * Math.PI + 0.025, a1 = ((i + 1) / 30) * 2 * Math.PI - 0.025, r = 52; const p = (a: number) => `${60 + Math.sin(a) * r} ${60 - Math.cos(a) * r}`; return <path key={i} d={`M${p(a0)} A${r} ${r} 0 0 1 ${p(a1)}`} className={`${f >= 1 ? "is-full" : f > 0 ? "is-part" : ""}${nextJuz === i + 1 ? " is-now" : ""}`}/>; })}</svg>
        <div><b>{session.totalMinutes || 0}</b><span> min</span></div>
      </div>
      {session.steps.length ? <button type="button" className="hz2-btn" onClick={() => start()}>Start</button> : <p className="hz2-lead is-center">All done for today. Come back tomorrow.</p>}
      <p className="hz2-hero-foot">{plan}</p>
    </section>

    <button type="button" className="hz2-stat" onClick={() => go("mushaf")}>
      <BookOpen/><span><strong>{summary.pages} pages memorized</strong><small>{dueSoon ? `${dueSoon} page${dueSoon === 1 ? "" : "s"} to review soon` : "Every page is holding"}</small></span><ChevronRight className="hz2-chev"/>
    </button>
    {nextJuz && <p className="hz2-next">Next: Juz {nextJuz}</p>}

    <h2 className="hz2-section">Tools</h2>
    <ul className="hz2-list">
      <Row icon={<Target/>} label="Weak spots" value={weak.length ? String(weak.length) : undefined} onClick={() => go("weak")}/>
      <Row icon={<BookOpen/>} label="My Mushaf" value={`${summary.pages} pages`} onClick={() => go("mushaf")}/>
      <Row icon={<Mic/>} label="Voice quiz" onClick={() => void navigate({ to: "/app/hifz/drills" })}/>
      <Row icon={<ListOrdered/>} label="Line quiz" onClick={() => void navigate({ to: "/app/hifz/lines", search: {} })}/>
      <Row icon={<FlaskConical/>} label="Custom test" value="Any range" onClick={() => go("test")}/>
      <Row icon={<ArrowUpDown/>} label="Line order" onClick={() => void navigate({ to: "/app/hifz/order", search: {} })}/>
      <Row icon={<Moon/>} label="Sleep practice" onClick={() => void navigate({ to: "/app/hifz/sleep", search: { mode: "preview" } })}/>
      <Row icon={<MoonStar/>} label="Recited in salah" onClick={() => go("salah")}/>
      <Row icon={<Bell/>} label="Reminders" onClick={() => go("reminders")}/>
      <Row icon={<SlidersHorizontal/>} label="Edit plan" onClick={() => go("plan")}/>
      <Row icon={<Lightbulb/>} label="Why this works" onClick={() => go("why")}/>
    </ul>
  </main></>;
}

function Row({ icon, label, value, onClick }: { icon: ReactNode; label: string; value?: string; onClick: () => void }) {
  return <li><button type="button" onClick={() => { void triggerTick(); onClick(); }}>{icon}<span>{label}</span>{value && <small>{value}</small>}<ChevronRight className="hz2-chev"/></button></li>;
}

function Page({ title, subtitle, back, children, footer }: { title: string; subtitle?: string; back: () => void; children: ReactNode; footer?: ReactNode }) {
  return <><HomeSky tone="quran"/><main className={`new-library hz2-page${footer ? " has-footer" : ""}`}>
    <div className="nl-top"><Back onClick={back}/></div>
    <h1 className="nl-title">{title}</h1>
    {subtitle && <p className="nl-subtitle">{subtitle}</p>}
    {children}
    {footer && <div className="hz2-page-foot">{footer}</div>}
  </main></>;
}

/* ---------------- My Mushaf ---------------- */

type MapEntry = ReturnType<typeof memoryMap>[number];
const LEVEL_TONE = (l: MemoryLevel) => l === "strong" || l === "good" ? "strong" : l === "due" ? "due" : l === "slipping" || l === "weak" ? "slipping" : "none";

function MushafPage({ map, summary, back, openJuz }: { map: MapEntry[]; summary: ReturnType<typeof memorySummary>; back: () => void; openJuz: (j: number) => void }) {
  const soon = map.filter(p => p.daysLeft !== undefined && p.daysLeft <= 3).length;
  return <Page title="My Mushaf" subtitle={`${summary.pages} pages · ${soon} to review soon`} back={back}>
    <ul className="hz2-list hz2-juz-list">{Array.from({ length: 30 }, (_, i) => 30 - i).map(j => {
      const [a, b] = juzPages(j); const pages = map.slice(a - 1, b);
      const mem = pages.filter(p => p.level !== "new" && p.level !== "learning");
      const part = (t: string) => pages.filter(p => LEVEL_TONE(p.level) === t).length / pages.length * 100;
      return <li key={j} className={mem.length ? "" : "is-dim"}><button type="button" onClick={() => { void triggerTick(); openJuz(j); }}>
        <span className="hz2-juz-name">Juz {j}</span><small>{mem.length} of {pages.length} pages</small><ChevronRight className="hz2-chev"/>
        <i className="hz2-bar" aria-hidden="true"><b className="is-strong" style={{ width: `${part("strong")}%` }}/><b className="is-due" style={{ width: `${part("due")}%` }}/><b className="is-slipping" style={{ width: `${part("slipping")}%` }}/></i>
      </button></li>;
    })}</ul>
    <p className="hz2-legend"><i className="is-strong"/>Strong <i className="is-due"/>Due <i className="is-slipping"/>Slipping</p>
  </Page>;
}

function JuzPage({ juz, q, chapters, map, back, review }: { juz: number; q: QuranIndex; chapters: Chapter[]; map: MapEntry[]; back: () => void; review: (pages: number[]) => void }) {
  const [a, b] = juzPages(juz);
  const surahs = Object.entries(q.surahPages).map(([id, [f, l]]) => ({ id: Number(id), f, l })).filter(s => s.id > 0 && s.l >= a && s.f <= b).sort((x, y) => x.id - y.id);
  const memorized = map.slice(a - 1, b).filter(p => p.level !== "new" && p.level !== "learning").map(p => p.page);
  return <Page title={`Juz ${juz}`} subtitle={`${surahs.length} surah${surahs.length === 1 ? "" : "s"} · ${b - a + 1} pages`} back={back}
    footer={memorized.length ? <button type="button" className="hz2-btn" onClick={() => review(memorized)}>Review Juz {juz}</button> : undefined}>
    <ul className="hz2-list hz2-surah-rows">{surahs.map(s => {
      const c = chapters.find(x => x.id === s.id);
      const pages = map.slice(Math.max(a, s.f) - 1, Math.min(b, s.l));
      const mem = pages.filter(p => p.level !== "new" && p.level !== "learning");
      const tones = mem.map(p => LEVEL_TONE(p.level));
      const tone = !mem.length ? "none" : tones.includes("slipping") ? "slipping" : tones.includes("due") ? "due" : "strong";
      const days = Math.min(...mem.map(p => p.daysLeft ?? 99));
      const when = !mem.length ? "Not started" : days <= 0 ? "Review today" : days === 1 ? "Review tomorrow" : `Review in ${days} days`;
      return <li key={s.id}><div className="hz2-surah-row"><i className={`hz2-dot is-${tone}`}/><span><strong>{c?.name_simple ?? `Surah ${s.id}`}</strong><small>{c?.verses_count ?? ""} ayahs · {when}</small></span><em lang="ar" dir="rtl">{c?.name_arabic}</em></div></li>;
    })}</ul>
  </Page>;
}

/* ---------------- Weak spots ---------------- */

function WeakPage({ weak, names, back }: { weak: ReturnType<typeof weakSpotList>; names: Record<number, string>; back: () => void }) {
  const [filter, setFilter] = useState<"all" | "word" | "transition" | "mutashabih">("all");
  const shown = weak.filter(w => filter === "all" || w.kind === filter);
  return <Page title="Weak spots" back={back}>
    <div className="hz2-seg is-four" role="tablist" style={{ ["--i" as string]: ["all", "word", "transition", "mutashabih"].indexOf(filter), ["--n" as string]: 4 }}>
      <span aria-hidden="true"/>
      {([["all", "All"], ["word", "Words"], ["transition", "Ayah starts"], ["mutashabih", "Similar"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? "is-on" : ""} onClick={() => { setFilter(k); void triggerTick(); }}>{l}</button>)}
    </div>
    {shown.length ? <ul className="hz2-list hz2-weak">{shown.map(w => <WeakRow key={w.key} w={w} names={names}/>)}</ul> : <p className="hz2-empty">Nothing is slipping right now.</p>}
  </Page>;
}

function WeakRow({ w, names }: { w: ReturnType<typeof weakSpotList>[number]; names: Record<number, string> }) {
  const ref = w.word ?? w.ayah ?? w.mixUp?.from ?? "";
  const [sura, aya, word] = ref.split(":").map(Number);
  const verses = useQuery({ queryKey: ["verses", sura], queryFn: () => getVerses(sura), enabled: !!sura, staleTime: Infinity }).data;
  const v = verses?.find(x => x.number === aya);
  const words = v?.words.filter(x => !x.isEnd) ?? [];
  const at = w.word ? Math.max(0, word - 1) : 0;
  const from = Math.max(0, at - 2);
  const snippet = words.slice(from, from + 6);
  const navigate = useNavigate();
  const label = w.mixUp ? `${names[sura] ?? `Surah ${sura}`} ${aya} · mixed with ${names[Number(w.mixUp.to.split(":")[0])] ?? ""} ${w.mixUp.to.split(":")[1]}` : `${names[sura] ?? `Surah ${sura}`} ${aya}`;
  return <li><button type="button" onClick={() => { void triggerTick(); void navigate({ to: "/app/quran", search: { s: sura, v: aya, voice: "smart" } as never }); }}>
    <span className="hz2-weak-text">
      <span className="hz2-weak-ar" lang="ar" dir="rtl">{snippet.length ? snippet.map((x, i) => <span key={i} className={w.word && from + i === at ? "is-weak" : ""}>{x.text} </span>) : " "}</span>
      <small>{label} · slipped {w.fails} time{w.fails === 1 ? "" : "s"}{w.passes ? `, fixed ${w.passes}` : ""}</small>
    </span><ChevronRight className="hz2-chev"/>
  </button></li>;
}

/* ---------------- Reminders, plan, salah, why, milestone ---------------- */

function RemindersPage({ state, q, back }: { state: HifzState; q: QuranIndex; back: () => void }) {
  const [prefs, setPrefs] = useState<HifzReminderPrefs>(getHifzReminders);
  const [error, setError] = useState("");
  const toggle = async (which: "morning" | "sleep", on: boolean) => {
    setError(""); void triggerHaptic(on ? "medium" : "light");
    const r = await toggleHifzReminder(which, on, state, q);
    if (!r.ok) setError(r.error ?? "Could not update the reminder.");
    setPrefs(getHifzReminders());
  };
  const time = (which: "morning" | "sleep", value: string) => {
    const [hour, minute] = value.split(":").map(Number);
    const p = getHifzReminders(); p[which].hour = hour; p[which].minute = minute;
    setHifzReminders(p); setPrefs(p); void rescheduleHifzReminders(state, q);
  };
  const hm = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return <Page title="Reminders" back={back}>
    <div className="hz2-group">
      {(["morning", "sleep"] as const).map(k => <div key={k} className="hz2-set-row">
        <span><strong>{k === "morning" ? "Morning review" : "Before sleep"}</strong><input type="time" value={hm(prefs[k].hour, prefs[k].minute)} onChange={e => time(k, e.target.value)} aria-label={`${k === "morning" ? "Morning review" : "Before sleep"} time`}/></span>
        <Switch checked={prefs[k].enabled} onCheckedChange={v => void toggle(k, v)} aria-label={k === "morning" ? "Morning review" : "Before sleep"}/>
      </div>)}
    </div>
    <p className="hz2-note">{error || "Morning review lists what's due today. Before sleep runs only on days with new lines."}</p>
  </Page>;
}

function PlanPage({ state, q, update, reset, back }: { state: HifzState; q: QuranIndex; update: (s: HifzState) => void; reset: () => void; back: () => void }) {
  const [plan, setPlan] = useState<HifzPlan>(state.plan);
  const [sure, setSure] = useState(false);
  const [dial, setDial] = useState(false);
  const timeline = useMemo(() => buildTimeline(plan, q, plan.dailyMinutes), [JSON.stringify(plan), q]);
  const days = ["S", "M", "T", "W", "T", "F", "S"];
  const save = () => { void triggerHaptic("medium"); const next = { ...structuredClone(state), plan }; saveState(next); update(next); back(); };
  return <Page title="Edit plan" back={back} footer={<button type="button" className="hz2-btn" onClick={save}>Update plan</button>}>
    <div className="hz2-group">
      <button type="button" className="hz2-set-row" onClick={() => setDial(d => !d)}><span><strong>Daily time</strong></span><small>{plan.dailyMinutes} min</small><ChevronRight className="hz2-chev"/></button>
      {dial && <div className="hz2-dial-wrap"><TimeDial small value={Math.min(60, Math.max(15, plan.dailyMinutes))} onChange={m => setPlan(p => ({ ...p, dailyMinutes: m }))}/></div>}
      <div className="hz2-set-row"><span><strong>New lines a day</strong></span>
        <span className="hz2-stepper"><button type="button" aria-label="Fewer lines" onClick={() => { void triggerTick(); setPlan(p => ({ ...p, newLinesPerDay: Math.max(1, p.newLinesPerDay - 1) })); }}>−</button><b>{plan.newLinesPerDay}</b><button type="button" aria-label="More lines" onClick={() => { void triggerTick(); setPlan(p => ({ ...p, newLinesPerDay: Math.min(45, p.newLinesPerDay + 1) })); }}>+</button></span>
      </div>
      <div className="hz2-set-row"><span><strong>Study days</strong></span>
        <span className="hz2-days">{days.map((d, i) => { const on = plan.studyDays.includes(i); return <button key={i} type="button" aria-pressed={on} aria-label={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][i]} className={on ? "is-on" : ""} onClick={() => { void triggerTick(); setPlan(p => ({ ...p, studyDays: on ? p.studyDays.filter(x => x !== i) : [...p.studyDays, i].sort() })); }}>{d}</button>; })}</span>
      </div>
      <div className="hz2-set-row"><span><strong>Review only after each juz</strong><small>Three review days when a juz is done</small></span>
        <Switch checked={!!plan.consolidateEvery && !!plan.consolidateDays} onCheckedChange={v => setPlan(p => ({ ...p, consolidateEvery: v ? 20 : 0, consolidateDays: v ? 3 : 0 }))} aria-label="Review only after each juz"/>
      </div>
    </div>
    <p className="hz2-note">Estimated finish: {monthYear(timeline.shortOnTime?.realisticFinishDate ?? timeline.finishDate)}</p>
    <button type="button" className={`hz2-reset${sure ? " is-sure" : ""}`} onClick={() => { void triggerHaptic(sure ? "heavy" : "light"); if (sure) reset(); else setSure(true); }}>{sure ? "Tap again to erase your plan and progress" : "Start over"}</button>
  </Page>;
}

function SalahPage({ state, q, names, update, back }: { state: HifzState; q: QuranIndex; names: Record<number, string>; update: (s: HifzState) => void; back: () => void }) {
  const today = todayISO();
  const pages = Object.values(state.pages).filter(r => r.stage === "sabqi" || r.stage === "manzil").map(r => r.page).sort((x, y) => x - y);
  const [picked, setPicked] = useState<number[]>([]);
  const label = (p: number) => { const key = q.pages[p - 1]?.verseKeys[0]; const s = Number(key?.split(":")[0]); return `${names[s] ?? `Page ${p}`} · page ${p}`; };
  const save = () => { const next = structuredClone(state); recordSalah(next, picked, today); saveState(next); update(next); void triggerHaptic("medium"); back(); };
  return <Page title="Recited in salah" subtitle="Pick the pages you recited today. They count as review." back={back} footer={<button type="button" className="hz2-btn" disabled={!picked.length} onClick={save}>Save</button>}>
    {pages.length ? <ul className="hz2-list">{pages.map(p => { const on = picked.includes(p); return <li key={p}><button type="button" aria-pressed={on} onClick={() => { void triggerTick(); setPicked(s => on ? s.filter(x => x !== p) : [...s, p]); }}><span>{label(p)}</span>{on ? <Check className="hz2-tick"/> : <span className="hz2-tick"/>}</button></li>; })}</ul> : <p className="hz2-empty">Memorized pages appear here.</p>}
  </Page>;
}

const WHY: [string, string][] = [
  ["Active recall", "You try to recite from memory before you look. The effort of remembering is what makes it stick."],
  ["Spaced repetition", "Each page comes back just before you would naturally forget it, and the gap grows as the memory gets stronger."],
  ["Interleaving", "Old review is mixed across different juz, so you can recall any page, not only the next one in order."],
  ["Honest grading", "What the microphone hears decides how soon a page returns. You can grade yourself harder, never easier."],
  ["Review before new", "New lines pause on their own when review falls behind, so what you already know stays safe."],
];
/** Custom test: pick any surah, juz or page range (memorized or not) and a quiz; up to 5 pages are drawn from it. */
function CustomTestPage({ q, chapters, back }: { q: QuranIndex; chapters: { id: number; name_simple: string }[]; back: () => void }) {
  const navigate = useNavigate();
  const [by, setBy] = useState<"surah" | "juz" | "pages">("surah");
  const [surah, setSurah] = useState(67), [juz, setJuz] = useState(30), [from, setFrom] = useState(582), [to, setTo] = useState(604);
  const [kind, setKind] = useState<"order" | "lines">("order");
  const range: [number, number] = by === "surah" ? (q.surahPages[surah] ?? [1, 1])
    : by === "juz" ? [q.pages.find(p => p.juz === juz)?.page ?? 1, (q.pages.filter(p => p.juz === juz).pop()?.page) ?? 604]
    : [Math.max(1, Math.min(from, to)), Math.min(604, Math.max(from, to))];
  const count = range[1] - range[0] + 1;
  const begin = () => { void triggerHaptic("medium"); void navigate({ to: kind === "order" ? "/app/hifz/order" : "/app/hifz/lines", search: { from: range[0], to: range[1] } }); };
  const seg = (items: [string, string][], value: string, set: (v: string) => void) =>
    <div className="hz2-seg" style={{ ["--n" as string]: items.length, ["--i" as string]: Math.max(0, items.findIndex(([v]) => v === value)) }} role="radiogroup">
      <span aria-hidden="true"/>{items.map(([v, label]) => <button type="button" role="radio" aria-checked={v === value} key={v} className={v === value ? "is-on" : ""} onClick={() => set(v)}>{label}</button>)}
    </div>;
  return <Page title="Custom test" subtitle="Test yourself on any part of the Quran" back={back} footer={<button type="button" className="hz2-btn" onClick={begin}>Start test</button>}>
    <h2 className="hz2-section">Range</h2>
    {seg([["surah", "Surah"], ["juz", "Juz"], ["pages", "Pages"]], by, v => setBy(v as typeof by))}
    <div className="hz2-test-pick">
      {by === "surah" && <label>Surah<select value={surah} onChange={e => setSurah(Number(e.target.value))}>{chapters.map(c => <option key={c.id} value={c.id}>{c.id}. {c.name_simple}</option>)}</select></label>}
      {by === "juz" && <label>Juz<select value={juz} onChange={e => setJuz(Number(e.target.value))}>{Array.from({ length: 30 }, (_, i) => <option key={i + 1} value={i + 1}>Juz {i + 1}</option>)}</select></label>}
      {by === "pages" && <div className="hz2-test-pages"><label>From page<input type="number" inputMode="numeric" min={1} max={604} value={from} onChange={e => setFrom(Number(e.target.value) || 1)}/></label><label>To page<input type="number" inputMode="numeric" min={1} max={604} value={to} onChange={e => setTo(Number(e.target.value) || 1)}/></label></div>}
      <p className="hz2-test-note">Pages {range[0]}–{range[1]} · {count} page{count === 1 ? "" : "s"}{count > 5 ? ", 5 picked each time" : ""}</p>
    </div>
    <h2 className="hz2-section">Test</h2>
    {seg([["order", "Line order"], ["lines", "Where on the page"]], kind, v => setKind(v as typeof kind))}
  </Page>;
}

function WhyPage({ close, overlay = false }: { close: () => void; overlay?: boolean }) {
  const body = <>
    {WHY.map(([h, t]) => <section key={h} className="hz2-why"><h2>{h}</h2><p>{t}</p></section>)}
    <p className="hz2-foot">Built on active recall and spaced repetition research</p>
  </>;
  if (overlay) return <div className="hz2-flow is-over"><div className="hz2-flow-top"><Back onClick={close}/></div><div className="hz2-flow-body is-scroll"><h1 className="hz2-h1">Why this works</h1>{body}</div></div>;
  return <Page title="Why this works" back={close}>{body}</Page>;
}

function MilestonePage({ moment, done }: { moment: Milestone; done: () => void }) {
  useEffect(() => { void triggerHaptic("double"); }, []);
  return <div className="hz2-flow" role="dialog" aria-modal="true" aria-label="Milestone">
    <div className="hz2-flow-body hz2-milestone">
      <div className="hz2-center">
        {moment.kind === "surah" ? <SurahBanner chapter={moment.id}/> : <span className="hz2-milestone-mark"><BookOpen/></span>}
        <h1 className="hz2-h1 is-center">{moment.kind === "surah" ? `Surah ${moment.label}` : moment.label} memorized</h1>
        <p className="hz2-foot is-center">{new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</p>
        <p className="hz2-lead is-center">Alhamdulillah. May Allah preserve it in your heart.</p>
      </div>
      <div className="hz2-bottom"><button type="button" className="hz2-btn" onClick={done}>Continue</button></div>
    </div>
  </div>;
}
