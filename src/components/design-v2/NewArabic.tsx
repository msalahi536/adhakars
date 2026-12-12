/* New-design (dark) Arabic screens from the owner's approved mockups: welcome, placement, home, journey and
   the lesson-complete screen. All curriculum, scoring and review rules stay in src/lib/arabic; the lesson
   player and placement steps are shared with the classic design and skinned by arabic-v2.css. */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import {
  LESSONS, VOCAB_PLAN, PLACEMENT_INTRO, nextPart, applyPlacement, lessonStatus, understandOpen, localDay,
  type ArabicState, type PlacementAnswers, type LearnerType,
} from "@/lib/arabic";
import { PlacementPart } from "@/components/arabic/PlacementParts";
import { HomeSky } from "@/components/home/HomeSky";
import { triggerHaptic, triggerTick } from "@/lib/theme";
import { play } from "@/lib/hifzHaptics";
import "./library.css";
import "./arabic-v2.css";

const STAGES: { name: string; from: number; to: number }[] = [
  { name: "Letters", from: 1, to: 5 },
  { name: "Joining", from: 6, to: 8 },
  { name: "Vowels and tanween", from: 9, to: 15 },
  { name: "Long vowels and sukoon", from: 16, to: 21 },
  { name: "Shadda and ٱلْ", from: 22, to: 25 },
  { name: "Qur'an spelling", from: 26, to: 27 },
  { name: "Read your first surahs", from: 28, to: 30 },
];

function LetterArt() {
  return <svg className="ar2-art" viewBox="0 0 220 180" fill="none" aria-hidden="true">
    <path d="M150 34c26 8 44 30 46 56" stroke="currentColor" strokeWidth="1.3" strokeDasharray="3 5" strokeLinecap="round"/>
    <text x="104" y="128" textAnchor="middle" fontFamily="Amiri, serif" fontSize="120" stroke="currentColor" strokeWidth="1.4" fill="none">ب</text>
    <rect x="96" y="150" width="11" height="11" transform="rotate(45 101.5 155.5)" stroke="currentColor" strokeWidth="1.3"/>
  </svg>;
}

function useFlowBody() {
  useEffect(() => { document.body.classList.add("npm-open"); return () => document.body.classList.remove("npm-open"); }, []);
}

/* ---------------- welcome + placement ---------------- */

export function NewArabicPlacement({ state, onDone }: { state: ArabicState; onDone: (s: ArabicState) => void }) {
  const day = localDay();
  const [stage, setStage] = useState<"welcome" | "who" | "test" | "done">("welcome");
  const [who, setWho] = useState<LearnerType | null>(null);
  const [answers, setAnswers] = useState<PlacementAnswers | null>(null);
  const [start, setStart] = useState(1);
  useFlowBody();

  const finish = (a: PlacementAnswers) => { setStart(applyPlacement(state, a, day)); play("sessionComplete"); setStage("done"); };
  const part = answers ? nextPart(answers) : null;
  useEffect(() => { if (stage === "test" && answers && part === "done") finish(answers); }, [stage, answers, part]);
  const lesson = LESSONS.find(l => l.day === start);
  const back = () => { void triggerTick(); setStage(s => s === "who" ? "welcome" : s === "test" ? "who" : s); };

  return <div className="ar2-flow" role="dialog" aria-modal="true" aria-label="Arabic setup">
    <div className="ar2-flow-top">
      {stage === "welcome" ? <Link to="/app/more" className="ar2-circle" aria-label="Back to More"><ChevronLeft/></Link> : stage !== "done" ? <button type="button" className="ar2-circle" aria-label="Back" onClick={back}><ChevronLeft/></button> : <span/>}
      {stage === "who" && <span className="ar2-step">Step 1 of 3</span>}
      {stage === "test" && <span className="ar2-step">Step 2 of 3</span>}
    </div>

    {stage === "welcome" && <div className="ar2-flow-body" key="w">
      <div className="ar2-center"><LetterArt/>
        <h1 className="ar2-h1 is-center">Learn to read<br/>the Qur'an</h1>
        <p className="ar2-lead is-center">Letter by letter, then word by word.<br/>You say it, Husn listens.</p>
      </div>
      <div className="ar2-bottom"><button type="button" className="ar2-btn" onClick={() => { void triggerHaptic("light"); setStage("who"); }}>Get started</button></div>
    </div>}

    {stage === "who" && <div className="ar2-flow-body" key="who">
      <h1 className="ar2-h1">Where are you starting?</h1>
      <ul className="ar2-rows">{PLACEMENT_INTRO.map(o => <li key={o.id}>
        <button type="button" aria-pressed={who === o.id} className={who === o.id ? "is-on" : ""} onClick={() => { void triggerTick(); setWho(o.id); }}>
          <span><strong>{o.label}</strong><small>{o.hint}</small></span>{who === o.id && <Check className="ar2-tick"/>}
        </button></li>)}</ul>
      <div className="ar2-bottom">
        <button type="button" className="ar2-btn" disabled={!who} onClick={() => { if (!who) return; void triggerHaptic("light"); const a = { learner: who }; setAnswers(a); if (nextPart(a) === "done") finish(a); else setStage("test"); }}>Continue</button>
        <button type="button" className="ar2-link" onClick={() => finish({ learner: "beginner" })}>Skip, start from the first letter</button>
      </div>
    </div>}

    {stage === "test" && answers && part && part !== "done" && <div className="ar2-flow-body ar2-test" key={`t-${part}`}>
      <PlacementPart part={part} answers={answers} onPart={n => setAnswers({ ...answers, [part]: n })}/>
    </div>}

    {stage === "done" && <div className="ar2-flow-body" key="done">
      <div className="ar2-center">
        <span className="ar2-done-ring"><Check/></span>
        <h1 className="ar2-h1 is-center">You start at lesson {start}</h1>
        <p className="ar2-lead is-center">{lesson?.title}</p>
        <p className="ar2-foot is-center">Earlier lessons stay open to revisit.</p>
      </div>
      <div className="ar2-bottom"><button type="button" className="ar2-btn" onClick={() => onDone(state)}>Start learning</button></div>
    </div>}
  </div>;
}

/* ---------------- home + journey ---------------- */

export interface ArabicHomeProps {
  state: ArabicState;
  today: { lessonLabel?: string; minutes: number; reviews: number; canStart: boolean; doneToday: boolean; lessonDay?: number };
  fatiha: { readable: number; total: number };
  coverage: number;
  onStart: () => void;
  onLesson: (id: string) => void;
  onVocab: (day: number) => void;
  onSettings: () => void;
}

export function NewArabicHome(p: ArabicHomeProps) {
  const [journey, setJourney] = useState(false);
  if (journey) return <Journey {...p} back={() => { void triggerTick(); setJourney(false); }}/>;
  const passed = LESSONS.filter(l => lessonStatus(p.state, l) === "passed").length;
  const atLesson = p.today.lessonDay ?? Math.min(30, passed + 1);
  return <><HomeSky tone="quran"/><main className="new-library ar2-page" data-testid="new-arabic">
    <div className="nl-top"><Link to="/app/more" className="nl-circle" aria-label="Back to More"><ChevronLeft/></Link><button type="button" className="nl-circle" aria-label="Settings" onClick={p.onSettings}><Settings2/></button></div>
    <h1 className="nl-title">Arabic</h1>
    <p className="nl-subtitle">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</p>

    <section className="ar2-hero" aria-label="Today">
      <small>Today</small>
      <strong>{p.today.lessonLabel ?? (p.today.reviews ? "Review day" : "All done for today")}</strong>
      {p.today.minutes > 0 && <span className="ar2-hero-min">{p.today.minutes} min</span>}
      {p.today.canStart && <button type="button" className="ar2-btn" onClick={() => { void triggerHaptic("medium"); p.onStart(); }}>{p.today.doneToday ? "Practise again" : "Start"}</button>}
      {p.today.reviews > 0 && p.today.lessonLabel && <p className="ar2-hero-foot">{p.today.reviews} review{p.today.reviews === 1 ? "" : "s"} first</p>}
    </section>

    <div className="ar2-meters">
      <Meter label={`Al-Fatiha: you can read ${p.fatiha.readable} of ${p.fatiha.total} words`} value={p.fatiha.total ? p.fatiha.readable / p.fatiha.total : 0}/>
      <Meter label={`Qur'an words you understand: ${Math.round(p.coverage * 100)}%`} value={p.coverage}/>
    </div>

    <button type="button" className="ar2-path-row" onClick={() => { void triggerTick(); setJourney(true); }}>
      <span>Path · Lesson {atLesson} of 30</span><ChevronRight/>
    </button>
    <p className="ar2-teacher">Learning from a teacher is how the Qur'an has always been passed on. Use this alongside a teacher or masjid class when you can.</p>
  </main></>;
}

function Meter({ label, value }: { label: string; value: number }) {
  return <div className="ar2-meter"><span>{label}</span><i><b style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }}/></i></div>;
}

function Journey(p: ArabicHomeProps & { back: () => void }) {
  const open = understandOpen(p.state);
  return <><HomeSky tone="quran"/><main className="new-library ar2-page">
    <div className="nl-top"><button type="button" className="nl-circle" aria-label="Back" onClick={p.back}><ChevronLeft/></button></div>
    <h1 className="nl-title">Journey</h1>
    <p className="nl-subtitle">Your path through the Qur'an script</p>
    {STAGES.map(st => <section key={st.name} className="ar2-stage">
      <h2>{st.name}</h2>
      <ul className="ar2-lessons">{LESSONS.filter(l => l.day >= st.from && l.day <= st.to).map(l => {
        const s = lessonStatus(p.state, l);
        const now = p.today.lessonDay === l.day;
        return <li key={l.id} className={s === "locked" ? "is-locked" : ""}>
          <button type="button" disabled={s === "locked"} onClick={() => { void triggerTick(); p.onLesson(l.id); }}>
            <span>{l.day}. {l.title}</span>
            {s === "passed" ? <Check className="ar2-tick"/> : now ? <i className="ar2-dot"/> : null}
          </button></li>;
      })}</ul>
    </section>)}
    <section className="ar2-stage">
      <h2>Understanding · 60 days</h2>
      {!open && <p className="ar2-foot">Opens after lesson 26</p>}
      <ul className="ar2-lessons">{VOCAB_PLAN().map(d => {
        const done = !!p.state.vocabDone[d.day];
        return <li key={d.day} className={open ? "" : "is-locked"}>
          <button type="button" disabled={!open} onClick={() => { void triggerTick(); p.onVocab(d.day); }}>
            <span>Day {d.day}. {d.theme}</span>{done && <Check className="ar2-tick"/>}
          </button></li>;
      })}</ul>
    </section>
  </main></>;
}

/* ---------------- lesson complete ---------------- */

export function NewArabicResult({ result, onContinue, onRetry }: {
  result: { passed: boolean; score: number; label: string; unlocked?: string; fatihaGrew: boolean; minutes: number };
  onContinue: () => void; onRetry: () => void;
}) {
  useFlowBody();
  const line = result.passed
    ? [result.unlocked ? "The next lesson is open" : "", result.fatihaGrew ? "you can read more of Al-Fatiha" : ""].filter(Boolean).join(", ") || "It will come back for quick reviews"
    : "Practise again now or tomorrow. No penalty.";
  return <div className="ar2-flow" role="dialog" aria-modal="true" aria-label="Lesson complete">
    <div className="ar2-flow-top"><span/></div>
    <div className="ar2-flow-body">
      <div className="ar2-center">
        <span className="ar2-done-ring is-big"><Check/></span>
        <h1 className="ar2-h1 is-center">{result.passed ? `${result.label} complete` : "Almost there"}</h1>
        <p className="ar2-lead is-center">{line.charAt(0).toUpperCase() + line.slice(1)}</p>
        <div className="ar2-tiles">
          <div><b>{Math.round(result.score * 100)}%</b><small>accuracy</small></div>
          <div><b>{result.minutes} min</b><small>duration</small></div>
        </div>
      </div>
      <div className="ar2-bottom">
        <button type="button" className="ar2-btn" onClick={onContinue}>Continue</button>
        {!result.passed && <button type="button" className="ar2-link" onClick={onRetry}>Practise again</button>}
      </div>
    </div>
  </div>;
}
