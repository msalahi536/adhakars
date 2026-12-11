/* New-design (dark) Ruqyah Companion, measured from the owner's mockup: a home where the two guides are the
   heroes, a step-by-step guide screen, Daily protection, Verses and Learn. Content and checklist state are the
   classic page's (src/data/ruqyah.ts, src/lib/ruqyah.ts, src/components/ruqyah/shared.tsx). */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Hand, LibraryBig,
  Shield, Stethoscope, Users,
} from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { ListenButton } from "@/components/ListenButton";
import { triggerHaptic } from "@/lib/theme";
import { toggleRuqyahCheck } from "@/lib/ruqyah";
import type { SunnahItem } from "@/data/period-sunnah";
import type { Dhikr } from "@/data/adhkar";
import { OTHERS_STEPS, RUQYAH_CHECKLIST, RUQYAH_SECTIONS, SELF_STEPS, VERSES, type RuqyahStep } from "@/data/ruqyah";
import {
  CHECKLIST_RECITATIONS, GROUP_ICONS, LearnArticle, SECTION_META, STORED_VERSES, saw, stepRecitations, useChecklist,
} from "@/components/ruqyah/shared";
import { LibraryTop } from "./NewLibrary";
import "./library.css";
import "./period-v2.css";
import "./ruqyah-v2.css";

type View = "home" | "self" | "others" | "daily" | "verses" | "learn";

const MEDICAL = "Ruqyah accompanies medical treatment, it does not replace it.";

export function NewRuqyah() {
  const [view, setView] = useState<View>("home");
  const [section, setSection] = useState<string | null>(null);
  const go = (v: View) => { setView(v); setSection(null); void triggerHaptic("light"); document.querySelector(".nr-page")?.scrollTo({ top: 0 }); };
  const label = view === "self" ? "Self Ruqyah" : view === "others" ? "Ruqyah for Others" : null;
  const back = () => { if (view === "learn" && section) { setSection(null); void triggerHaptic("light"); } else go("home"); };

  return <><HomeSky tone="quran"/><main className="new-library np-page nr-page" data-testid="new-ruqyah">
    {view === "home" ? <LibraryTop/> : <div className="nl-top nr-top">
      <button type="button" className="nl-circle" aria-label="Back" onClick={back}><ChevronLeft/></button>
      {label && <span className="nr-top-label">{label}</span>}
    </div>}
    {view === "home" && <Home go={go}/>}
    {view === "self" && <Guide key="self" steps={SELF_STEPS} self/>}
    {view === "others" && <Guide key="others" steps={OTHERS_STEPS}/>}
    {view === "daily" && <Daily/>}
    {view === "verses" && <Verses/>}
    {view === "learn" && <Learn section={section} open={id => { setSection(id); void triggerHaptic("light"); document.querySelector(".nr-page")?.scrollTo({ top: 0 }); }}/>}
  </main></>;
}

/* ---------------- Home ---------------- */

function Home({ go }: { go: (v: View) => void }) {
  const { total, count } = useChecklist();
  return <>
    <h1 className="nl-title">Ruqyah</h1>
    <p className="nl-subtitle">Qur'an and Sunnah based protection and healing</p>
    <div className="np-stack nr-home">
      <Hero Icon={Shield} title="Self Ruqyah" sub="A step by step guide to recite over yourself" pill={`${SELF_STEPS.length} steps`} primary onClick={() => go("self")}/>
      <Hero Icon={Users} title="Ruqyah for Others" sub="For a family member or friend who is unwell" pill={`${OTHERS_STEPS.length} steps`} onClick={() => go("others")}/>
      <button type="button" className="np-card nr-today" onClick={() => go("daily")}>
        <CalendarDays className="nr-ic"/>
        <span className="nr-today-main">
          <span className="nr-today-row"><strong>Today's protection</strong><small>{count === total ? "All done" : `${count} of ${total} done`}</small></span>
          <span className="np-bar"><i style={{ width: `${(count / total) * 100}%` }}/></span>
        </span>
        <ChevronRight className="nl-chev"/>
      </button>
      <section className="np-card np-learn nr-list">
        <button type="button" onClick={() => go("verses")}><BookOpen className="np-learn-ic"/><span><strong>Verses for Ruqyah</strong><small>The verses the Sunnah names</small></span><ChevronRight className="nl-chev"/></button>
        <button type="button" onClick={() => go("learn")}><LibraryBig className="np-learn-ic"/><span><strong>Learn</strong><small>Conditions, the evil eye, myths and more</small></span><ChevronRight className="nl-chev"/></button>
      </section>
      <p className="np-card nr-medical"><Stethoscope/>{MEDICAL}</p>
    </div>
  </>;
}

function Hero({ Icon, title, sub, pill, primary, onClick }: { Icon: typeof Shield; title: string; sub: string; pill: string; primary?: boolean; onClick: () => void }) {
  return <section className="np-card nr-hero">
    <div className="nr-hero-top">
      <span className="nr-hero-ic"><Icon/></span>
      <span className="nr-hero-copy"><h2>{title}</h2><p>{sub}</p><span className="nr-pill">{pill}</span></span>
    </div>
    <button type="button" className={primary ? "nr-btn is-primary" : "nr-btn"} onClick={onClick}>Begin guide <ArrowRight/></button>
  </section>;
}

/* ---------------- Guide ---------------- */

function Guide({ steps, self = false }: { steps: RuqyahStep[]; self?: boolean }) {
  const [step, setStep] = useState(0);
  const cur = steps[step];
  const last = steps.length - 1;
  const recs = stepRecitations(cur);
  const goTo = (n: number) => { setStep(n); void triggerHaptic("light"); document.querySelector(".nr-page")?.scrollTo({ top: 0 }); };
  const warn = cur.note?.toLowerCase().includes("weak");
  return <div className="nr-guide">
    <p className="nr-step-count">Step {step + 1} of {steps.length}</p>
    <div className="nr-segs">{steps.map((_, i) => <button key={i} type="button" aria-label={`Step ${i + 1}`} className={i <= step ? "is-on" : ""} onClick={() => goTo(i)}/>)}</div>
    <div key={step} className="nr-step animate-in fade-in slide-in-from-right-2 duration-300">
      <p className="nr-tag">{cur.tag}</p>
      <h2 className="nr-step-title">{saw(cur.title)}</h2>
      {cur.note && <div className={`np-card nr-note${warn ? " is-warn" : ""}`}>{warn ? <CircleAlert/> : <Hand/>}<p>{saw(cur.note)}</p></div>}
      {recs.map(r => <Recitation key={r.id} dhikr={r} source={cur.source} narration={r.details?.narration}/>)}
      {!recs.length && cur.item && <Recitation item={cur.item} source={cur.source} narration={cur.item.narration ?? undefined}/>}
      {!recs.length && !cur.item && <SourcePill source={cur.source}/>}
    </div>
    <div className="nr-actions">
      <button type="button" className="nr-btn" disabled={step === 0} onClick={() => goTo(step - 1)}>Back</button>
      <button type="button" className="nr-btn is-primary" onClick={() => goTo(step === last ? 0 : step + 1)}>{step === last ? "Start again" : "Next step"}</button>
    </div>
    {self && <p className="np-hint nr-after">Repeat as often as you wish. No upper limit is set in the Sunnah.</p>}
    <p className="np-card nr-medical"><Stethoscope/>{MEDICAL}</p>
  </div>;
}

/** A recitation (stored dhikr) or a Sunnah dua, with listen, transliteration, translation and a source pill. */
export function Recitation({ dhikr, item, source, narration, compact }: { dhikr?: Dhikr; item?: SunnahItem; source?: string; narration?: string; compact?: boolean }) {
  const parts = dhikr?.arabicMulti ?? [{ label: "", arabic: dhikr?.arabic ?? item?.arabic ?? "", transliteration: dhikr?.transliteration ?? item?.transliteration ?? "", translation: dhikr?.translation ?? item?.translation ?? "" }];
  const title = dhikr?.title ?? item?.title;
  return <article className={`np-card nr-rec${compact ? " is-compact" : ""}`}>
    <div className="nr-rec-head">
      {title && <h3>{saw(title)}</h3>}
      {dhikr && <ListenButton dhikrId={dhikr.id} size={32} section="Ruqyah"/>}
    </div>
    {parts.map((p, i) => <div key={i} className="nr-rec-part">
      {p.label && <p className="nr-rec-label">{p.label}</p>}
      {p.arabic && <p className="arabic nr-ar" lang="ar" dir="rtl">{p.arabic}</p>}
      {p.arabic && (p.transliteration || p.translation) && <hr/>}
      {p.transliteration && <p className="nr-translit">{p.transliteration}</p>}
      {p.translation && <p className="nr-trans">{saw(p.translation)}</p>}
    </div>)}
    {!compact && item?.notes?.map((n, i) => <p key={i} className="nr-note-text">{saw(n)}</p>)}
    {!compact && item?.callout && <p className="nr-callout"><strong>{item.callout.label}.</strong> {saw(item.callout.text)}</p>}
    {source && <SourcePill source={source} narration={narration}/>}
  </article>;
}

export function SourcePill({ source, narration }: { source: string; narration?: string }) {
  const [open, setOpen] = useState(false);
  return <div className="nr-src">
    <button type="button" className="nr-pill" aria-expanded={open} onClick={() => setOpen(o => !o)}><BookOpen/>{source.replace(/\s+·\s+/g, " · ")}<ChevronDown style={{ transform: open ? "rotate(180deg)" : undefined }}/></button>
    {open && narration && <p className="nr-src-text">{saw(narration)}</p>}
  </div>;
}

/* ---------------- Daily protection ---------------- */

function Daily() {
  const { done, total, count } = useChecklist();
  const [group, setGroup] = useState<string | null>(RUQYAH_CHECKLIST[0].group);
  const [rec, setRec] = useState<string | null>(null);
  const R = 24, C = 2 * Math.PI * R;
  return <>
    <h1 className="nl-title">Daily protection</h1>
    <p className="nl-subtitle">What the Prophet ﷺ did every day</p>
    <div className="np-stack">
      <section className="np-card nr-sum">
        <span><h2>{count === total ? "All done today" : "Today"}</h2><p className="np-sub">{count === total ? "May Allah keep you and your loved ones protected always." : count ? `${count} of ${total} done` : "Begin with one small act of protection today."}</p></span>
        <span className="nr-ring" aria-label={`${count} of ${total} done`}>
          <svg viewBox="0 0 60 60"><circle cx="30" cy="30" r={R}/><circle className="is-arc" cx="30" cy="30" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - count / total)}/></svg>
          <b>{count}/{total}</b>
        </span>
      </section>
      <section className="np-card nr-groups">
        {RUQYAH_CHECKLIST.map((g, gi) => {
          const Icon = GROUP_ICONS[gi] ?? GROUP_ICONS[0];
          const gDone = g.items.filter(i => done.has(i.id)).length;
          const open = group === g.group;
          return <div key={g.group} className={`nr-group${open ? " is-open" : ""}`}>
            <button type="button" className="nr-group-head" aria-expanded={open} onClick={() => { setGroup(open ? null : g.group); void triggerHaptic("light"); }}>
              <span className="nr-group-ic"><Icon/></span>
              <span className="nr-group-copy"><strong>{g.group === "After each obligatory prayer" ? "After each Salah" : g.group}</strong><small>{gDone} of {g.items.length} done</small>
                {open && <span className="np-bar"><i style={{ width: `${(gDone / g.items.length) * 100}%` }}/></span>}</span>
              {open ? <ChevronDown className="nl-chev"/> : <ChevronRight className="nl-chev"/>}
            </button>
            {open && <ul className="np-check nr-items">
              {g.items.map(it => {
                const on = done.has(it.id);
                const r = CHECKLIST_RECITATIONS[it.id];
                const ro = rec === it.id;
                return <li key={it.id} className="nr-item">
                  <div className="nr-item-row">
                    <button type="button" className="np-tick" aria-pressed={on} onClick={() => { toggleRuqyahCheck(it.id); void triggerHaptic("light"); }}>
                      <span className={on ? "is-on" : ""}>{on && <Check/>}</span>{saw(it.label)}
                    </button>
                    {r && <button type="button" className="np-row-act" aria-label={`${ro ? "Close" : "Read"} ${it.label}`} aria-expanded={ro} onClick={() => { setRec(ro ? null : it.id); void triggerHaptic("light"); }}>
                      <ChevronRight style={{ transform: ro ? "rotate(90deg)" : undefined }}/>
                    </button>}
                  </div>
                  {r && ro && <Recitation dhikr={r} compact/>}
                </li>;
              })}
            </ul>}
          </div>;
        })}
      </section>
      <p className="np-hint">Every item on this list is authentic and requires no specialist. This is what was transmitted, and it is simple enough to do yourself.</p>
    </div>
  </>;
}

/* ---------------- Verses ---------------- */

function Verses() {
  const [open, setOpen] = useState<number | null>(null);
  return <>
    <h1 className="nl-title">Verses for Ruqyah</h1>
    <p className="nl-subtitle">No fixed sequence is reported. These are what the Sunnah names, in the order most commonly used.</p>
    <div className="np-stack">
      <section className="np-card nr-groups">
        {VERSES.map((v, i) => {
          const stored = STORED_VERSES[i];
          const item = stored ?? v.item;
          const isOpen = open === i;
          return <div key={v.title} className={`nr-group${isOpen ? " is-open" : ""}`}>
            <button type="button" className="nr-group-head" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : i); void triggerHaptic("light"); }}>
              <span className="nr-group-ic nr-num">{i + 1}</span>
              <span className="nr-group-copy"><strong>{saw(v.title)}</strong><small>{v.source.replace(/\s+·\s+/g, " · ")} · {v.tag}</small></span>
              {isOpen ? <ChevronDown className="nl-chev"/> : <ChevronRight className="nl-chev"/>}
            </button>
            {isOpen && <div className="nr-verse-body">
              {item?.arabic ? (stored ? <Recitation dhikr={stored} compact/> : <Recitation item={v.item} compact/>) : <p className="np-sub">{saw(v.note)}</p>}
              {stored?.commentary && <p className="nr-callout">{saw(stored.commentary)}</p>}
              {!stored && v.item?.notes?.map((n, k) => <p key={k} className="np-sub">{saw(n)}</p>)}
              {v.to && <Link to={v.to} className="np-link">Open in Morning Adhkar <ChevronRight/></Link>}
            </div>}
          </div>;
        })}
      </section>
      <p className="np-hint">Any of the Qur'an, in truth. Allah says of it that it is shifāʾ, a healing.</p>
      <p className="nr-callout"><strong>On fixed counts.</strong> Only the counts actually reported are prescribed: three times for the Mu‘awwidhat at night, three and seven for the pain du‘a, seven for the du‘a over the sick. Counts such as “Surah al-Baqarah 7 times” or “313 repetitions” have no basis. Restricting a dhikr to a number not reported is itself an innovation.</p>
    </div>
  </>;
}

/* ---------------- Learn ---------------- */

function Learn({ section, open }: { section: string | null; open: (id: string) => void }) {
  const s = section ? RUQYAH_SECTIONS.find(x => x.id === section) : null;
  if (s) return <div className="np-legacy nr-article"><LearnArticle section={s}/></div>;
  return <>
    <h1 className="nl-title">Learn</h1>
    <p className="nl-subtitle">Authentic knowledge about ruqyah and what the Sunnah teaches</p>
    <div className="np-stack">
      <section className="np-card np-learn">
        {RUQYAH_SECTIONS.map(x => {
          const meta = SECTION_META[x.id] ?? { icon: BookOpen, sub: "" };
          return <button key={x.id} type="button" onClick={() => open(x.id)}>
            <meta.icon className="np-learn-ic"/>
            <span><strong>{saw(x.title.replace(" — ", ": "))}</strong>{meta.sub && <small>{meta.sub}</small>}</span>
            <ChevronRight className="nl-chev"/>
          </button>;
        })}
      </section>
    </div>
  </>;
}
