/* New-design (dark) Hajj & Umrah, from the owner's mockup. Built for low distraction: the home shows one
   "next step", a station shows what to do and its du'as, and Tawaf/Sa'i open a focus counter (tap anywhere).
   State is the classic page's (src/lib/hajj.ts); content is src/data/hajj.ts. */
import { useState } from "react";
import {
  ArrowRight, BookOpen, Briefcase, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Compass, MapPin, RotateCcw, Sparkles,
  Undo2,
} from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { triggerHaptic } from "@/lib/theme";
import {
  BUKHARI_1521, BUKHARI_1773, MIQAT, MIQAT_LIST, PREP_CHECKLIST, QUICK_DUAS, QURAN_2_197, RETURN_DUA, STATIONS, TRAVEL_DUA,
  type Station,
} from "@/data/hajj";
import { hajjLearnSections, saw, useHajj } from "@/components/hajj/shared";
import { LibraryTop } from "./NewLibrary";
import { Recitation } from "./NewRuqyah";
import "./library.css";
import "./period-v2.css";
import "./ruqyah-v2.css";
import "./tasbih-v2.css";
import "./hajj-v2.css";

type View = "home" | "station" | "counter" | "prepare" | "duas" | "learn";

export function NewHajj() {
  const [s, update] = useHajj();
  const [view, setView] = useState<View>("home");
  const [learn, setLearn] = useState<string | null>(null);
  const mode = s.mode === "hajj" ? "hajj" : s.mode === "umrah" ? "umrah" : null;
  const list = mode === "hajj" ? STATIONS : STATIONS.filter(x => !x.hajj);
  const idx = Math.min(s.station, list.length - 1);
  const st = list[idx];
  const top = () => document.querySelector(".nh-page")?.scrollTo({ top: 0 });
  const go = (v: View) => { setView(v); setLearn(null); void triggerHaptic("light"); top(); };
  const goStation = (i: number) => { update({ station: i }); top(); void triggerHaptic("light"); };
  const toggle = (id: string) => {
    const set = new Set(s.checks);
    if (set.has(id)) set.delete(id); else set.add(id);
    update({ checks: [...set] });
    void triggerHaptic("light");
  };
  const done = (x: Station) => x.checklist.every((_, i) => s.checks.includes(`${x.id}-${i}`));
  const back = () => {
    if (view === "counter") { setView("station"); void triggerHaptic("light"); }
    else if (view === "learn" && learn) { setLearn(null); void triggerHaptic("light"); }
    else go("home");
    top();
  };
  const prepDone = PREP_CHECKLIST.filter((_, i) => s.checks.includes(`prep-${i}`)).length;

  return <><HomeSky tone="quran"/><main className="new-library np-page nr-page nh-page" data-testid="new-hajj">
    {view === "home" ? <LibraryTop/> : <div className="nl-top nr-top">
      <button type="button" className="nl-circle" aria-label="Back" onClick={back}><ChevronLeft/></button>
      {view === "station" && <span className="nh-top-progress"><small>Station {idx + 1} of {list.length}</small><i><b style={{ width: `${((idx + 1) / list.length) * 100}%` }}/></i></span>}
      {view === "counter" && <span className="nr-top-label nh-top-center">{st.name} · Station {idx + 1} of {list.length}</span>}
    </div>}

    {view === "home" && <>
      <h1 className="nl-title">Hajj & Umrah</h1>
      <p className="nl-subtitle">One step at a time</p>
      <div className="np-tabs nh-mode" style={{ ["--i" as string]: mode === "hajj" ? 1 : 0 }}>
        {mode && <span className="np-tab-pill" aria-hidden="true"/>}
        {(["umrah", "hajj"] as const).map(m => <button key={m} type="button" className={mode === m ? "is-on" : ""} aria-pressed={mode === m}
          onClick={() => { update({ mode: m, station: mode === m ? s.station : 0 }); void triggerHaptic("light"); }}>{m === "hajj" ? "Hajj" : "Umrah"}</button>)}
      </div>
      <div className="np-stack">
        {mode ? <section className="np-card nh-next">
          <h2>Your next step</h2>
          <p className="nh-of">Station {idx + 1} of {list.length}{st.day ? ` · ${st.day}` : ""}</p>
          <p className="nh-name">{st.name}</p>
          <p className="np-sub">{saw(st.subtitle)}</p>
          <span className="nr-pill"><MapPin/>{st.location}</span>
          <button type="button" className="nr-btn is-primary" onClick={() => go("station")}>Continue <ArrowRight/></button>
        </section> : <section className="np-card nh-next">
          <h2>What are you preparing for?</h2>
          <p className="np-sub">Pick Umrah or Hajj above to start the guide. You can change this any time.</p>
        </section>}
        {mode && <Journey list={list} idx={idx} done={done} onPick={i => goStation(i)}/>}
        <section className="np-card np-learn">
          <button type="button" onClick={() => go("prepare")}><Briefcase className="np-learn-ic"/><span><strong>Prepare</strong><small>Checklist before you depart, {prepDone} of {PREP_CHECKLIST.length} done</small></span><ChevronRight className="nl-chev"/></button>
          <button type="button" onClick={() => go("duas")}><BookOpen className="np-learn-ic"/><span><strong>Duas</strong><small>Every du'a for the journey</small></span><ChevronRight className="nl-chev"/></button>
          <button type="button" onClick={() => go("learn")}><Compass className="np-learn-ic"/><span><strong>Learn</strong><small>Women, Madinah, what is not from the Sunnah</small></span><ChevronRight className="nl-chev"/></button>
        </section>
      </div>
    </>}

    {view === "station" && <StationView st={st} idx={idx} last={idx === list.length - 1} hajj={mode === "hajj"} checks={s.checks} toggle={toggle}
      count={s.counters[st.id] ?? 0} openCounter={() => go("counter")}
      prev={() => goStation(idx - 1)} next={() => goStation(idx === list.length - 1 ? 0 : idx + 1)}/>}

    {view === "counter" && st.counter && <Counter st={st} value={s.counters[st.id] ?? 0} set={v => update({ counters: { ...s.counters, [st.id]: v } })}/>}

    {view === "prepare" && <>
      <h1 className="nl-title">Prepare</h1>
      <p className="nl-subtitle">Before you depart</p>
      <div className="np-stack">
        <section className="np-card nh-todo">
          <div className="nh-todo-head"><h2>Checklist</h2><span>{prepDone} of {PREP_CHECKLIST.length}</span></div>
          <ol>{PREP_CHECKLIST.map((l, i) => <Todo key={i} n={i + 1} label={l} on={s.checks.includes(`prep-${i}`)} onToggle={() => toggle(`prep-${i}`)}/>)}</ol>
        </section>
        <p className="np-hint">The single most useful preparation is learning the rites before you arrive.</p>
        <h2 className="np-h2">What Hajj erases, and what it earns</h2>
        <Recitation item={BUKHARI_1521} source={BUKHARI_1521.source} narration={BUKHARI_1521.narration}/>
        <Recitation item={BUKHARI_1773} source={BUKHARI_1773.source} narration={BUKHARI_1773.narration}/>
        <h2 className="np-h2">Conduct</h2>
        <Recitation item={QURAN_2_197} source={QURAN_2_197.source} narration={QURAN_2_197.narration}/>
        <h2 className="np-h2">For the journey</h2>
        <Recitation item={TRAVEL_DUA} source={TRAVEL_DUA.source} narration={TRAVEL_DUA.narration}/>
        <Recitation item={RETURN_DUA} source={RETURN_DUA.source} narration={RETURN_DUA.narration}/>
      </div>
    </>}

    {view === "duas" && <>
      <h1 className="nl-title">Duas</h1>
      <p className="nl-subtitle">Every du'a you need on the journey, in one place</p>
      <div className="np-stack">{QUICK_DUAS.map(d => <Recitation key={d.id} item={d} source={d.source} narration={d.narration}/>)}</div>
    </>}

    {view === "learn" && <LearnView open={learn} setOpen={id => { setLearn(id); void triggerHaptic("light"); top(); }}/>}
  </main></>;
}

function Journey({ list, idx, done, onPick }: { list: Station[]; idx: number; done: (x: Station) => boolean; onPick: (i: number) => void }) {
  return <div className="nh-journey" style={{ ["--n" as string]: list.length }}>
    <div className="nh-dots">
      {list.map((x, i) => <button key={x.id} type="button" aria-label={`${x.name}${i === idx ? ", current" : ""}`}
        className={`${i === idx ? "is-cur" : ""}${done(x) ? " is-done" : ""}`} onClick={() => onPick(i)}>
        {done(x) && i !== idx && <Check/>}
      </button>)}
    </div>
    <p className="nh-cur" style={{ ["--x" as string]: list.length > 1 ? idx / (list.length - 1) : 0 }}><strong>{list[idx].name}</strong><small>Current</small></p>
  </div>;
}

function Todo({ n, label, on, onToggle }: { n: number; label: string; on: boolean; onToggle: () => void }) {
  return <li><button type="button" aria-pressed={on} onClick={onToggle}>
    <span className="nh-n">{n}</span><span className="nh-todo-label">{saw(label)}</span><span className={`nh-box${on ? " is-on" : ""}`}>{on && <Check/>}</span>
  </button></li>;
}

function Fold({ title, warn, children }: { title: string; warn?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <section className={`np-card nh-fold${open ? " is-open" : ""}`}>
    <button type="button" aria-expanded={open} onClick={() => { setOpen(o => !o); void triggerHaptic("light"); }}>
      {warn && <CircleAlert className="nh-warn"/>}<span>{title}</span><ChevronDown/>
    </button>
    {open && <div className="nh-fold-body">{children}</div>}
  </section>;
}

function StationView({ st, idx, last, hajj, checks, toggle, count, openCounter, prev, next }: {
  st: Station; idx: number; last: boolean; hajj: boolean; checks: string[]; toggle: (id: string) => void;
  count: number; openCounter: () => void; prev: () => void; next: () => void;
}) {
  const umrahEnd = st.id === "halq";
  return <div key={st.id} className="nh-station">
    <h1 className="nl-title">{st.name}</h1>
    <p className="nl-subtitle">{saw(st.subtitle)}</p>
    <span className="nr-pill nh-loc"><MapPin/>{st.location}</span>
    <div className="np-stack">
      {st.intro && <p className="np-sub nh-intro">{saw(st.intro)}</p>}
      {st.counter && <button type="button" className="np-card nh-counter-row" onClick={openCounter}>
        <span className="nh-mini-ring" style={{ ["--p" as string]: Math.min(count, 7) / 7 }}><b>{Math.min(count, 7)}</b></span>
        <span><strong>{st.counter === "sai" ? "Sa'i counter" : "Tawaf counter"}</strong><small>{count >= 7 ? "Seven circuits complete" : `${count} of 7 · tap to open, then tap to count`}</small></span>
        <ArrowRight className="nl-chev"/>
      </button>}
      <section className="np-card nh-todo">
        <div className="nh-todo-head"><h2>What to do</h2></div>
        <ol>{st.checklist.map((l, i) => <Todo key={i} n={i + 1} label={l} on={checks.includes(`${st.id}-${i}`)} onToggle={() => toggle(`${st.id}-${i}`)}/>)}</ol>
      </section>
      {st.miqat && <section className="np-card nh-miqat">
        <h2>The five mawaqit</h2>
        <ul>{MIQAT_LIST.map(m => <li key={m.name}><strong>{m.name}</strong><span>{m.for}</span></li>)}</ul>
      </section>}
      {st.items.map(it => <Recitation key={it.id} item={it} source={it.source} narration={it.narration}/>)}
      {(st.notes?.length || st.miqat || st.source) && <Fold title="Details and evidence">
        {st.source && <p className="nh-src">Source: {st.source}</p>}
        {st.notes?.map((n, i) => <p key={i}>{saw(n)}</p>)}
        {st.miqat && <Recitation item={MIQAT} source={MIQAT.source} narration={MIQAT.narration} compact/>}
      </Fold>}
      {st.notSunnah && <Fold title="Not from the Sunnah" warn><p>{saw(st.notSunnah)}</p></Fold>}
      {umrahEnd && <section className="np-card nh-complete">
        <Sparkles/><h2>Your Umrah is complete</h2>
        <p className="np-sub">All prohibitions of ihram are now lifted. May Allah accept it from you.</p>
      </section>}
    </div>
    <div className="nh-nav">
      <button type="button" className="nl-circle" aria-label="Previous station" disabled={idx === 0} onClick={prev}><ChevronLeft/></button>
      <button type="button" className="nr-btn is-primary" onClick={next}>
        {last ? <><RotateCcw/> Start over</> : <>{umrahEnd && hajj ? "Continue to Hajj" : "Next station"} <ArrowRight/></>}
      </button>
    </div>
  </div>;
}

function Counter({ st, value, set }: { st: Station; value: number; set: (v: number) => void }) {
  const total = 7;
  const complete = value >= total;
  const sai = st.counter === "sai";
  const R = 140, C = 2 * Math.PI * R;
  const dir = sai ? (complete ? "Complete at Marwah" : value % 2 === 0 ? "Safa to Marwah" : "Marwah to Safa")
    : complete ? "Seven circuits complete" : "Anticlockwise from the Black Stone";
  const tap = () => {
    if (complete) return;
    const v = value + 1;
    set(v);
    void triggerHaptic(v >= total ? "heavy" : "medium");
  };
  const dua = sai ? st.items[1] ?? st.items[0] : st.items[0];
  return <div className="nh-counter">
    <div role="button" tabIndex={0} className="nh-ring" aria-label={complete ? "Seven circuits complete" : `Circuit ${value + 1} of 7. Tap when you finish it`}
      onClick={tap} onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); tap(); } }}>
      <svg viewBox="0 0 310 310" aria-hidden="true">
        <defs><linearGradient id="nh-arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6f818a"/><stop offset="1" stopColor="#c4d0d6"/></linearGradient></defs>
        <circle className="nh-track" cx="155" cy="155" r={R}/>
        <circle className="nh-arc" cx="155" cy="155" r={R} stroke="url(#nh-arc)" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(value, total) / total)} style={{ opacity: value > 0 ? 1 : 0 }}/>
      </svg>
      {complete ? <span className="nh-count"><Check className="nh-done"/></span> : <span className="nh-count">{value + 1}</span>}
      <span className="nh-of7">{complete ? "Done" : `of ${total}`}</span>
    </div>
    <p className="nh-dir">{dir}</p>
    <div className="nh-pips" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={i < value ? "is-on" : ""}/>)}</div>
    <div className="nt-controls nh-ctl">
      <button type="button" aria-label="Undo one" disabled={value === 0} onClick={() => { set(value - 1); void triggerHaptic("light"); }}><Undo2/></button>
      <span aria-hidden="true"/>
      <button type="button" aria-label="Reset" disabled={value === 0} onClick={() => { set(0); void triggerHaptic("light"); }}><RotateCcw/></button>
    </div>
    <p className="np-hint">Tap the circle as you finish each circuit.</p>
    {dua && <Recitation item={dua} source={dua.source} narration={dua.narration} compact/>}
  </div>;
}

function LearnView({ open, setOpen }: { open: string | null; setOpen: (id: string | null) => void }) {
  const sections = hajjLearnSections();
  const sec = open ? sections.find(x => x.id === open) : null;
  if (sec) return <>
    <h1 className="nl-title">{sec.title}</h1>
    <p className="nl-subtitle">{sec.sub}</p>
    <div className="np-legacy nr-article nh-learn-body">{sec.body}</div>
  </>;
  return <>
    <h1 className="nl-title">Learn</h1>
    <p className="nl-subtitle">The standard is simply what the Prophet ﷺ did</p>
    <div className="np-stack">
      <section className="np-card np-learn">
        {sections.map(x => <button key={x.id} type="button" onClick={() => setOpen(x.id)}>
          <x.Icon className="np-learn-ic"/><span><strong>{x.title}</strong><small>{x.sub}</small></span><ChevronRight className="nl-chev"/>
        </button>)}
      </section>
    </div>
  </>;
}
