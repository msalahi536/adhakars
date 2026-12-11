/* New-design (dark) Period Companion: Today, Cycle and Learn on one page, measured from the owner's mockup.
   Every feature of the classic page is kept; logic lives in src/lib/period and the shared period pieces. */
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen, Check, ChevronLeft, ChevronRight, Droplet, HandHeart, Hourglass, Info, Layers, Leaf, Lock, Plus, Shield,
  Sparkles, Sprout,
} from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { triggerHaptic } from "@/lib/theme";
import {
  addK, deleteCycle, diffDays, endPeriod, fertilityDay, getChecklist, getCycles, getFertility, getFertilitySettings,
  getStats, getSymptoms, isPeriodDay, isPredictedPeriodDay, keyOf, openCycle, parseK, startPeriod, todayK,
  toggleChecklist, toggleSymptom, type Cycle, type Symptom,
} from "@/lib/period";
import { EARNING_HADITH, SUNNAH_SECTIONS } from "@/data/period-sunnah";
import { FertilityDayCard, FertilityLearn, FertilityNotes, FertilitySettingsCard } from "@/components/period/Fertility";
import {
  CHECK_ITEMS, Gratitude, PeriodEditor, ReliefDuasDialog, SYMPTOM_META, SalahDue, SunnahCard, fmt, saw, useTick,
  type EditorState,
} from "@/components/period/shared";
import { LibraryTop } from "./NewLibrary";
import "./library.css";
import "./period-v2.css";

type Tab = "today" | "cycle" | "learn";

const LEARN_ROWS: Record<string, { sub: string; Icon: typeof BookOpen }> = {
  framed: { sub: "His guidance, language and compassion", Icon: BookOpen },
  pauses: { sub: "Prayer, fasting, tawaf and what is made up", Icon: Hourglass },
  continues: { sub: "Dhikr, dua, listening to Quran and daily life", Icon: Sprout },
  differ: { sub: "Reciting the Quran and staying in the masjid", Icon: Layers },
  duas: { sub: "Authentic supplications for relief and ease", Icon: HandHeart },
  earning: { sub: "Her reward is still being written", Icon: Leaf },
  ends: { sub: "A clear, step by step guide to ghusl", Icon: Droplet },
  myths: { sub: "Common misconceptions, corrected", Icon: Shield },
};
/** The three short daily acts shown before "See all". */
const PREVIEW = ["morning", "dua", "salawat"];
const LEARN_ORDER = ["framed", "pauses", "continues", "differ", "duas", "earning", "ends", "myths"];

export function NewPeriod() {
  useTick();
  const [tab, setTab] = useState<Tab>("today");
  const [section, setSection] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState(false);
  const pick = (t: Tab) => { setTab(t); setSection(null); void triggerHaptic("light"); };
  const goLearn = (id: string | null) => { setTab("learn"); setSection(id); document.querySelector(".np-page")?.scrollTo({ top: 0 }); };

  return <><HomeSky tone="quran"/><main className="new-library np-page" data-testid="new-period">
    <LibraryTop right={<button type="button" className="nl-circle" aria-label="Privacy" aria-expanded={privacy} onClick={() => setPrivacy(p => !p)}><Lock/></button>}/>
    {privacy && <p className="np-privacy-pop" role="status">Private. Everything here is stored only on your device and never shared.</p>}
    <h1 className="nl-title">Period Companion</h1>
    <div className="np-tabs" role="tablist" style={{ ["--i" as string]: ["today", "cycle", "learn"].indexOf(tab) }}>
      <span className="np-tab-pill" aria-hidden="true"/>
      {(["today", "cycle", "learn"] as Tab[]).map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "is-on" : ""} onClick={() => pick(t)}>
        {t === "today" ? "Today" : t === "cycle" ? "Cycle" : "Learn"}
      </button>)}
    </div>
    {tab === "today" && <TodayTab goLearn={goLearn} goCycle={() => pick("cycle")}/>}
    {tab === "cycle" && <CycleTab/>}
    {tab === "learn" && <LearnTab section={section} setSection={setSection}/>}
    <p className="np-foot"><Lock/> Private · Stored only on your device · Never shared</p>
  </main></>;
}

/* ---------------- Today ---------------- */

function TodayTab({ goLearn, goCycle }: { goLearn: (id: string | null) => void; goCycle: () => void }) {
  const today = todayK();
  const stats = getStats();
  const onPeriod = isPeriodDay(today);
  const open = openCycle();
  const cycles = getCycles();
  const endedToday = cycles.find(c => c.end === today && c.endedAt);
  const daysToNext = stats.nextStart ? diffDays(today, stats.nextStart) : null;
  const soon = !onPeriod && daysToNext !== null && daysToNext >= 1 && daysToNext <= 2;
  const ending = open && diffDays(open.start, today) + 1 >= stats.avgPeriod;
  const lastEnded = [...cycles].reverse().find(c => c.end);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [info, setInfo] = useState(false);

  const big = open ? `Day ${diffDays(open.start, today) + 1}` : stats.currentDay ? `Cycle day ${stats.currentDay}` : "Welcome";
  const sub = open
    ? `Period in progress · ${open.start === today ? "Started today" : `Started ${fmt(open.start)}`}`
    : endedToday ? `Period ended today${stats.nextStart ? ` · Next expected ${fmt(stats.nextStart)}` : ""}`
      : lastEnded ? `Last period ${fmt(lastEnded.start)} to ${fmt(lastEnded.end!)}${stats.nextStart ? ` · Next ${fmt(stats.nextStart)}` : ""}`
        : "No periods logged yet";

  return <div className="np-stack">
    {soon && <Notice text="Your period may be starting soon. Here is how to prepare spiritually." link="What continues" onClick={() => goLearn("continues")}/>}
    {ending && <Notice text="Your period may be ending. Here is your ghusl guide." link="Open ghusl guide" onClick={() => goLearn("ends")}/>}
    {endedToday && <div className="np-legacy"><SalahDue cycle={endedToday} onReadAftercare={() => goLearn("ends")}/></div>}

    <section className="np-card np-status">
      <button type="button" className="np-info" aria-label="How predictions work" aria-expanded={info} onClick={() => setInfo(v => !v)}><Info/></button>
      <p className="np-day">{big}</p>
      <p className="np-sub">{sub}</p>
      {info && <p className="np-note">{stats.cyclesLogged < 2
        ? "Add at least two past periods for predictions based on your cycle. Until then, estimates use a 28 day cycle."
        : `Predictions use your last ${Math.min(stats.cyclesLogged, 6)} logged cycles and update automatically.`}</p>}
      {open ? <>
        <button type="button" className="np-main-btn" onClick={() => { endPeriod(today); void triggerHaptic("medium"); }}><Check/> My period has ended</button>
        <div className="np-pills">
          <button type="button" onClick={() => setEditor({ cycle: open, start: open.start, end: today, ongoing: false })}>Ended on an earlier day</button>
          <button type="button" onClick={() => setEditor({ cycle: open, start: open.start, end: today, ongoing: true })}>Wrong start date</button>
        </div>
      </> : <>
        <button type="button" className="np-main-btn" onClick={() => { startPeriod(today); void triggerHaptic("medium"); }}><Droplet/> It started today</button>
        <div className="np-pills">
          <button type="button" onClick={() => setEditor({ start: addK(today, -1), end: today, ongoing: true })}>Started on an earlier day</button>
          <button type="button" onClick={goCycle}>Past periods</button>
        </div>
      </>}
    </section>
    <PeriodEditor editor={editor} setEditor={setEditor}/>

    <Symptoms/>

    {onPeriod ? <>
      <Checklist goLearn={goLearn}/>
      <Earning/>
    </> : <p className="np-hint">On days you log your period, a daily “Stay close to Allah” checklist appears here.</p>}
  </div>;
}

function Notice({ text, link, onClick }: { text: string; link: string; onClick: () => void }) {
  return <section className="np-card np-notice"><p>{text}</p><button type="button" className="np-link" onClick={onClick}>{link} <ChevronRight/></button></section>;
}

function Symptoms() {
  const s = getSymptoms();
  const [dua, setDua] = useState(false);
  return <div>
    <h2 className="np-h2">How are you feeling?</h2>
    <div className="np-chips">
      {(Object.keys(SYMPTOM_META) as Symptom[]).map(k => {
        const on = s.includes(k);
        return <button key={k} type="button" aria-pressed={on} className={on ? "is-on" : ""} onClick={() => { toggleSymptom(k); void triggerHaptic("light"); }}>{SYMPTOM_META[k].label}</button>;
      })}
    </div>
    {s.length > 0 && <button type="button" className="np-card np-relief" onClick={() => setDua(true)}>
      <Sparkles/><span><strong>Relief duas</strong><small>Six authentic duas for pain, illness and hardship</small></span><ChevronRight className="nl-chev"/>
    </button>}
    <ReliefDuasDialog open={dua} onOpenChange={setDua}/>
  </div>;
}

function Checklist({ goLearn }: { goLearn: (id: string) => void }) {
  const done = new Set(getChecklist());
  const [all, setAll] = useState(false);
  const [gratitude, setGratitude] = useState(false);
  const count = CHECK_ITEMS.filter(i => done.has(i.id)).length;
  const items = all ? CHECK_ITEMS : CHECK_ITEMS.filter(i => PREVIEW.includes(i.id));
  return <section className="np-card np-check">
    <h2>Stay close to Allah</h2>
    <p className="np-sub">{count} of {CHECK_ITEMS.length} today</p>
    <div className="np-bar" aria-hidden="true"><i style={{ width: `${(count / CHECK_ITEMS.length) * 100}%` }}/></div>
    {count === CHECK_ITEMS.length && <p className="np-done">Every item done today. May Allah accept it from you.</p>}
    <ul>
      {items.map(it => {
        const on = done.has(it.id);
        return <li key={it.id}>
          <button type="button" className="np-tick" aria-pressed={on} onClick={() => { toggleChecklist(it.id); void triggerHaptic("light"); }}>
            <span className={on ? "is-on" : ""}>{on && <Check/>}</span>{saw(it.label)}
          </button>
          {it.info && <button type="button" className="np-row-act" aria-label="Scholars differ on reciting" onClick={() => goLearn("differ")}><Info/></button>}
          {it.to && <Link to={it.to} className="np-row-act" aria-label={`Open ${it.label}`}><ChevronRight/></Link>}
          {it.gratitude && <button type="button" className="np-row-act" aria-label="Open gratitude notes" aria-expanded={gratitude} onClick={() => setGratitude(v => !v)}>
            <ChevronRight style={{ transform: gratitude ? "rotate(90deg)" : undefined }}/>
          </button>}
        </li>;
      })}
    </ul>
    {all && gratitude && <div className="np-legacy"><Gratitude/></div>}
    <button type="button" className="np-link" onClick={() => setAll(v => !v)}>{all ? "Show less" : `See all ${CHECK_ITEMS.length}`} <ChevronRight style={{ transform: all ? "rotate(-90deg)" : undefined }}/></button>
  </section>;
}

function Earning() {
  const [open, setOpen] = useState(false);
  return <section className="np-card np-earning">
    <h2>You're still earning</h2>
    {!open ? <div className="np-earning-row">
      <p>{EARNING_HADITH.translation}</p>
      <button type="button" className="np-link" onClick={() => setOpen(true)}>Read <ChevronRight/></button>
    </div> : <>
      <p className="arabic np-ar" lang="ar" dir="rtl">{EARNING_HADITH.arabic}</p>
      <p className="np-quote">“{EARNING_HADITH.translation}”</p>
      <p className="np-src">{EARNING_HADITH.source}</p>
      <p className="np-strong">Your regular worship is still being recorded. Nothing is missing from your record.</p>
      <button type="button" className="np-link" onClick={() => setOpen(false)}>Show less</button>
    </>}
  </section>;
}

/* ---------------- Cycle ---------------- */

function CycleTab() {
  const today = todayK();
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [selected, setSelected] = useState(today);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const stats = getStats();
  const cycles = getCycles();
  const fert = getFertilitySettings();
  const fertInfo = fert.enabled ? getFertility() : ({ status: "none" } as const);
  const open = openCycle();

  const cells = useMemo(() => {
    const first = new Date(month);
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (string | null)[] = Array(first.getDay()).fill(null);
    for (let d = 1; d <= days; d++) out.push(keyOf(new Date(month.getFullYear(), month.getMonth(), d)));
    return out;
  }, [month]);
  const shift = (n: number) => { setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1)); void triggerHaptic("light"); };

  const openEditor = (cycle?: Cycle) => {
    const start = cycle?.start ?? (selected > today ? today : selected);
    setEditor({ cycle, start, end: cycle?.end ?? start, ongoing: cycle ? !cycle.end : start === today });
  };
  const run = (k: string, i: number, test: (k: string) => boolean) => {
    if (!test(k)) return "";
    const col = i % 7;
    const l = col === 0 || !test(addK(k, -1)) || parseK(addK(k, -1)).getMonth() !== month.getMonth();
    const r = col === 6 || !test(addK(k, 1)) || parseK(addK(k, 1)).getMonth() !== month.getMonth();
    return `${l ? " is-l" : ""}${r ? " is-r" : ""}`;
  };
  const dot = (k: string) => {
    if (!fert.enabled) return stats.ovulation === k ? "is-ov" : "";
    const kind = fertilityDay(k, fertInfo);
    return kind === "ovulation" ? "is-ov" : kind === "peak" ? "is-peak" : kind === "fertile" ? "is-fertile" : "";
  };
  const nextIn = stats.nextStart ? diffDays(today, stats.nextStart) : null;

  return <div className="np-stack">
    <section className="np-card np-cal">
      <div className="np-cal-head">
        <button type="button" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft/></button>
        <strong>{month.toLocaleString(undefined, { month: "long", year: "numeric" })}</strong>
        <button type="button" aria-label="Next month" onClick={() => shift(1)}><ChevronRight/></button>
      </div>
      <div className="np-grid">
        {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => <span key={i} className="np-wd">{w}</span>)}
        {cells.map((k, i) => {
          if (!k) return <span key={i}/>;
          const period = isPeriodDay(k);
          const cls = [
            "np-dayc",
            period ? `is-period${run(k, i, isPeriodDay)}` : "",
            !period && isPredictedPeriodDay(k) ? `is-predicted${run(k, i, d => !isPeriodDay(d) && isPredictedPeriodDay(d))}` : "",
            k === today ? "is-today" : "",
            k === selected && k !== today ? "is-selected" : "",
          ].join(" ");
          const d = dot(k);
          return <button key={k} type="button" className={cls} aria-pressed={k === selected} onClick={() => setSelected(k)}>
            <span>{parseK(k).getDate()}</span>{d && <i className={`np-dot ${d}`}/>}
          </button>;
        })}
      </div>
      <div className="np-legend">
        <span><i className="is-period"/>Period</span>
        <span><i className="is-predicted"/>Predicted</span>
        <span><i className="is-fertile"/>{fert.enabled ? "Fertile (est.)" : "Ovulation (est.)"}</span>
        <span><i className="is-today"/>Today</span>
      </div>
    </section>

    <section className="np-card np-stats">
      <div><small>{open ? "Period day" : "Cycle day"}</small><strong className="is-rose">{stats.currentDay ?? "Not yet"}</strong></div>
      <div><small>Avg. cycle</small><strong>{stats.avgCycle} days</strong></div>
      <div><small>Next period</small><strong>{stats.nextStart ? fmt(stats.nextStart) : "Not yet"}</strong>{nextIn !== null && nextIn > 0 && <small>in {nextIn} days</small>}</div>
    </section>
    <p className="np-note np-note-out">{stats.cyclesLogged < 2
      ? "Add at least two past periods for predictions based on your cycle. Until then, estimates use a 28 day cycle."
      : `Predictions use your last ${Math.min(stats.cyclesLogged, 6)} logged cycles and update automatically.`}</p>

    <div className="np-legacy"><FertilitySettingsCard settings={fert} variant="dv"/></div>
    {fert.enabled && <div className="np-legacy"><FertilityNotes info={fertInfo}/></div>}
    {fert.enabled && <div className="np-legacy"><FertilityDayCard date={selected} info={fertInfo} settings={fert}/></div>}

    <section className="np-card np-history">
      <h2>History</h2>
      <ul>
        {[...cycles].reverse().map((c, i, arr) => {
          const prev = arr[i + 1];
          return <li key={c.start}><button type="button" onClick={() => openEditor(c)}>
            <span>{fmt(c.start)} to {c.end ? fmt(c.end) : "still going"}{c.end && ` · ${diffDays(c.start, c.end) + 1} days`}
              {prev && <small> · {diffDays(prev.start, c.start)} day cycle</small>}</span>
            <ChevronRight className="nl-chev"/>
          </button></li>;
        })}
        <li><button type="button" className="np-add" onClick={() => openEditor()} disabled={selected > today}>
          <Plus/><span>{selected !== today && selected < today && !isPeriodDay(selected) ? `Add a period from ${fmt(selected)}` : "Add a past period"}</span>
        </button></li>
      </ul>
    </section>
    {fert.enabled && <div className="np-legacy"><FertilityLearn/></div>}
    <PeriodEditor editor={editor} setEditor={setEditor} onDelete={start => { deleteCycle(start); void triggerHaptic("medium"); }}/>
  </div>;
}

/* ---------------- Learn ---------------- */

function LearnTab({ section, setSection }: { section: string | null; setSection: (id: string | null) => void }) {
  const s = section ? SUNNAH_SECTIONS.find(x => x.id === section) : null;
  if (s) {
    const Icon = LEARN_ROWS[s.id]?.Icon ?? BookOpen;
    return <div className="np-stack np-read">
      <button type="button" className="np-link np-back" onClick={() => setSection(null)}><ChevronLeft/> All topics</button>
      <div className="np-read-head"><Icon/><h2>{saw(s.title)}</h2></div>
      {s.intro && <p className="np-sub np-intro">{s.intro}</p>}
      <div className="np-legacy np-items">{s.items.map(it => <SunnahCard key={it.id} item={it}/>)}</div>
    </div>;
  }
  const rows = LEARN_ORDER.map(id => SUNNAH_SECTIONS.find(x => x.id === id)).filter(Boolean) as typeof SUNNAH_SECTIONS;
  const extra = SUNNAH_SECTIONS.filter(x => !LEARN_ORDER.includes(x.id));
  return <div className="np-stack">
    <p className="np-sub np-lead">Islamic guidance for your cycle</p>
    <section className="np-card np-learn">
      {[...rows, ...extra].map(x => {
        const meta = LEARN_ROWS[x.id] ?? { sub: "", Icon: BookOpen };
        return <button key={x.id} type="button" onClick={() => { setSection(x.id); void triggerHaptic("light"); document.querySelector(".np-page")?.scrollTo({ top: 0 }); }}>
          <meta.Icon className="np-learn-ic"/>
          <span><strong>{saw(x.title)}</strong>{meta.sub && <small>{meta.sub}</small>}</span>
          <ChevronRight className="nl-chev"/>
        </button>;
      })}
    </section>
  </div>;
}
