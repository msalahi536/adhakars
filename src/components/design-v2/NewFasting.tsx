/* New-design (dark) Fasting, from the owner's mockup: one screen that answers "am I fasting today, and when is
   the next fast?". Ramadan swaps the hero for the day count and iftar countdown. The calendar opens a day sheet;
   anything that needs a choice or a warning (fast type, excuses, intention, Friday, the day of doubt) still goes
   through the classic day dialog, so every rule is kept. History, settings and Learn reuse the classic views. */
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, History, Library, Moon, Settings, Star } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { triggerHaptic } from "@/lib/theme";
import {
  ARAFAH, ASHURA, BEED, DAWUD, EXCUSED_NOTE, HIJRI_MONTHS, MON_THU, MUHARRAM, SHAWWAL,
} from "@/data/fasting";
import type { SunnahItem } from "@/data/period-sunnah";
import {
  FAST_TYPE_LABELS, addDaysKey, clearLog, dayInfo, effectiveLog, excuseDay, keyOf, localHijri, logFast, logWarnings,
  parseKey, qadaOwed, ramadanInfo, shawwalProgress, stats, suggestedType, todayKey,
  type DayInfo, type ExcuseReason, type FastingState,
} from "@/lib/fasting";
import { formatCountdown } from "@/lib/prayer-times";
import { rescheduleFastingNotifications } from "@/lib/fasting-notifications";
import {
  DayDialog, LogView, MoonPrompt, ReminderSettings, TAG_TEXT, fastingLearnSections, fmtTime, hijriLabel, niceDate,
  useFasting, usePrayerDay,
} from "@/components/fasting/views";
import { LibraryTop } from "./NewLibrary";
import { Recitation } from "./NewRuqyah";
import "./library.css";
import "./period-v2.css";
import "./ruqyah-v2.css";
import "./fasting-v2.css";

type View = "home" | "calendar" | "history" | "settings" | "learn";

/** Short headline and the hadith for the day's main reason to fast. */
function headline(info: DayInfo): { title: string; item?: SunnahItem } | null {
  const wd = parseKey(info.key).toLocaleDateString(undefined, { weekday: "long" });
  const t = info.tags;
  if (t.includes("arafah")) return { title: "The Day of ‘Arafah", item: ARAFAH };
  if (t.includes("arafah-local")) return { title: "Your local 9 Dhul-Hijjah", item: ARAFAH };
  if (t.includes("ashura")) return { title: "‘Ashura", item: ASHURA };
  if (t.includes("ashura-9")) return { title: "9 Muharram, with ‘Ashura", item: ASHURA };
  if (t.includes("shawwal")) return { title: "A day of Shawwal", item: SHAWWAL };
  if (t.includes("beed")) return { title: "A white day", item: BEED };
  if (t.includes("dawud")) return { title: "Your fast of Dawud day", item: DAWUD };
  if (t.includes("monthu")) return { title: `${wd} is a Sunnah fast`, item: MON_THU };
  if (t.includes("muharram")) return { title: "A day of Muharram", item: MUHARRAM };
  return null;
}
const plain = (t?: string) => (t ?? "").replace(/\s+—\s+/g, ": ");

/** Log straight away when nothing needs a choice; otherwise the classic dialog handles it. */
function quickLog(k: string, s: FastingState, openDialog: (k: string) => void) {
  const info = dayInfo(k, s);
  const type = suggestedType(info);
  const needsChoice = logWarnings(k, s).length > 0 || type === "ramadan" || type === "qada";
  if (info.blocked || needsChoice) { openDialog(k); return; }
  logFast(k, type);
  void triggerHaptic("medium");
}

export function NewFasting() {
  const s = useFasting();
  const [view, setView] = useState<View>("home");
  const [dialog, setDialog] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [learn, setLearn] = useState<string | null>(null);
  useEffect(() => { void rescheduleFastingNotifications(); }, [s]);
  const top = () => document.querySelector(".nf-page")?.scrollTo({ top: 0 });
  const go = (v: View, day?: string) => { setView(v); setSelected(day ?? null); setLearn(null); void triggerHaptic("light"); top(); };
  const back = () => { if (view === "learn" && learn) { setLearn(null); top(); } else go("home"); };
  const today = todayKey();
  const h = localHijri(today, s.offset);
  const ramadan = h.m === 9;

  return <><HomeSky tone="quran"/><main className="new-library np-page nr-page nf-page" data-testid="new-fasting">
    {view === "home" ? <LibraryTop right={<button type="button" className="nl-circle" aria-label="Fasting settings" onClick={() => go("settings")}><Settings/></button>}/>
      : <div className="nl-top"><button type="button" className="nl-circle" aria-label="Back" onClick={back}><ChevronLeft/></button>
        {view !== "settings" && <button type="button" className="nl-circle" aria-label="Fasting settings" onClick={() => go("settings")}><Settings/></button>}</div>}

    {view === "home" && <>
      <h1 className="nl-title">Fasting</h1>
      <p className="nl-subtitle">{ramadan ? `Ramadan ${h.y} · expected` : `${parseKey(today).toLocaleDateString(undefined, { weekday: "long" })}, ${hijriLabel(h.d, h.m)} ${h.y} · expected`}</p>
      <div className="np-stack">
        <div className="np-legacy nf-moon"><MoonPrompt s={s}/></div>
        {ramadan ? <RamadanHome s={s} openLearn={id => { setView("learn"); setLearn(id); top(); }}/> : <TodayHome s={s} openDialog={setDialog} go={go}/>}
        <section className="np-card np-learn">
          <button type="button" onClick={() => go("calendar")}><CalendarDays className="np-learn-ic"/><span><strong>Calendar</strong><small>Every recommended and forbidden day</small></span><ChevronRight className="nl-chev"/></button>
          <button type="button" onClick={() => go("history")}><History className="np-learn-ic"/><span><strong>History</strong><small>Every fast you logged, and what is owed</small></span><ChevronRight className="nl-chev"/></button>
          <button type="button" onClick={() => go("learn")}><Library className="np-learn-ic"/><span><strong>Learn</strong><small>Suhoor, iftar, intention and more</small></span><ChevronRight className="nl-chev"/></button>
        </section>
      </div>
    </>}

    {view === "calendar" && <Calendar s={s} initial={selected} openDialog={setDialog}/>}

    {view === "history" && <>
      <h1 className="nl-title">History</h1>
      <p className="nl-subtitle">Tap a day to change it</p>
      <div className="np-stack np-legacy nf-legacy"><LogView s={s}/></div>
    </>}

    {view === "settings" && <>
      <h1 className="nl-title">Settings</h1>
      <p className="nl-subtitle">Reminders, local sighting and your fasting pattern</p>
      <div className="np-stack np-legacy nf-legacy nf-settings"><ReminderSettings s={s}/></div>
    </>}

    {view === "learn" && <Learn open={learn} setOpen={id => { setLearn(id); void triggerHaptic("light"); top(); }}/>}

    {dialog && <DayDialog k={dialog} s={s} onClose={() => setDialog(null)}/>}
  </main></>;
}

/* ---------------- Today (normal month) ---------------- */

function TodayHome({ s, openDialog, go }: { s: FastingState; openDialog: (k: string) => void; go: (v: View, day?: string) => void }) {
  const today = todayKey();
  const info = dayInfo(today, s);
  const log = effectiveLog(today, s);
  const head = headline(info);
  const owed = qadaOwed(s);
  const st = stats(s);
  const inShawwal = localHijri(today, s.offset).m === 10;
  const coming = useMemo(() => upcoming(s), [s]);
  const blockedText = info.tags.includes("eid-fitr") ? "‘Eid al-Fitr" : info.tags.includes("eid-adha") ? "‘Eid al-Adha" : "A day of Tashriq";

  return <>
    <section className="np-card nf-hero">
      <p className="nf-eyebrow">Today</p>
      {info.blocked ? <>
        <h2>Fasting is forbidden today</h2>
        <p className="np-sub">{blockedText}. Tap to read why.</p>
        <button type="button" className="nr-btn" onClick={() => openDialog(today)}>Read more</button>
      </> : log ? <>
        <h2>{log.status === "fasted" ? "You're fasting today" : "Today is excused"}</h2>
        <p className="np-sub">{log.status === "fasted" ? `Logged as ${FAST_TYPE_LABELS[log.type]}. May Allah accept it.` : `Excused · ${log.reason}`}</p>
        <button type="button" className="nr-btn" onClick={() => openDialog(today)}>View or change</button>
      </> : <>
        <h2>{head?.title ?? "No set fast today"}</h2>
        <p className="np-sub">{head?.item ? plain(head.item.title) : "A voluntary fast is still rewarded on any permitted day."}</p>
        <button type="button" className="nr-btn is-primary" onClick={() => quickLog(today, s, openDialog)}>I'm fasting today</button>
      </>}
      <button type="button" className="nf-link" onClick={() => go("calendar")}>I fasted on another day</button>
    </section>

    {coming.length > 0 && <div>
      <h2 className="np-h2 nf-h2">Coming up</h2>
      <section className="np-card nf-coming">
        {coming.map(c => <button key={c.key} type="button" onClick={() => go("calendar", c.key)}>
          <span className="nf-date"><b>{parseKey(c.key).getDate()}</b><small>{parseKey(c.key).toLocaleDateString(undefined, { weekday: "short" })}</small></span>
          <span className="nf-coming-copy"><strong>{c.title}</strong><small>{c.sub}</small></span>
          <ChevronRight className="nl-chev"/>
        </button>)}
      </section>
    </div>}

    <div className="nf-stats">
      <div className="np-card"><b>{st.totalYear}</b><small>Fasted this year</small></div>
      <div className="np-card"><b>{owed}</b><small>To make up</small></div>
      {inShawwal ? <div className="np-card"><b>{shawwalProgress(s)}/6</b><small>Shawwal</small></div>
        : <div className="np-card"><b>{st.streak}</b><small>Streak</small></div>}
    </div>
  </>;
}

/** The next three fasting opportunities, with runs (the white days, Shawwal) folded into one row. */
function upcoming(s: FastingState) {
  const out: { key: string; title: string; sub: string }[] = [];
  const today = todayKey();
  let i = 1;
  while (out.length < 3 && i <= 120) {
    const k = addDaysKey(today, i);
    const info = dayInfo(k, s);
    if ((info.kind === "recommended" || info.kind === "special") && !info.tags.includes("ramadan")) {
      const head = headline(info);
      const wd = parseKey(k).toLocaleDateString(undefined, { weekday: "long" });
      if (info.tags.includes("beed")) {
        const end = addDaysKey(k, Math.max(0, 15 - info.hijri.d));
        out.push({ key: k, title: `${info.hijri.d === 15 ? "15" : `${info.hijri.d} to 15`} ${HIJRI_MONTHS[info.hijri.m - 1]} · The white days`, sub: "Ayyam al-Beed" });
        i += diff(k, end) + 1; continue;
      }
      if (info.tags.includes("arafah") || info.tags.includes("ashura")) out.push({ key: k, title: `${head?.title} · in ${i} ${i === 1 ? "day" : "days"}`, sub: plain(TAG_TEXT[info.tags.includes("arafah") ? "arafah" : "ashura"]) });
      else out.push({ key: k, title: `${wd} · ${info.tags.includes("monthu") ? "Sunnah fast" : head?.title ?? "Recommended fast"}`, sub: info.tags.includes("monthu") ? "Weekly Sunnah fast" : plain(head?.item?.title) });
    }
    i++;
  }
  return out;
}
const diff = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);

/* ---------------- Today (Ramadan) ---------------- */

function RamadanHome({ s, openLearn }: { s: FastingState; openLearn: (id: string) => void }) {
  const r = ramadanInfo(s);
  const owed = qadaOwed(s);
  const { times, noLoc } = usePrayerDay();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const today = todayKey();
  const log = effectiveLog(today, s);
  const toIftar = times ? times.maghrib.getTime() - now.getTime() : 0;
  const suhoorEnd = times ? new Date(times.fajr.getTime() - s.buffer * 60000) : null;
  return <>
    <section className="np-card nf-ram">
      <h2>Day {r.day} of Ramadan</h2>
      {noLoc ? <p className="np-sub">Set your location on the <Link to="/app/salah" className="nf-inline">Salah</Link> page to see suhoor and iftar times.</p>
        : times && <>
          {toIftar > 0 ? <p className="nf-count">Iftar in {formatCountdown(toIftar)}</p> : <p className="nf-count is-done">Iftar time has passed</p>}
          <div className="nf-times"><span>Suhoor ends {fmtTime(suhoorEnd!)}</span><span>Iftar {fmtTime(times.maghrib)}</span></div>
          {s.buffer > 0 && <p className="nf-buffer">Includes your {s.buffer} minute personal buffer (not from the Sunnah)</p>}
        </>}
      {!log ? <>
        <button type="button" className="nr-btn is-primary" onClick={() => { logFast(today, "ramadan"); void triggerHaptic("medium"); }}>I'm fasting today</button>
        <div className="nf-excuse"><span>Excused:</span>{(["illness", "travel", "menstruation"] as ExcuseReason[]).map(x =>
          <button key={x} type="button" onClick={() => { excuseDay(today, x); void triggerHaptic("light"); }}>{x === "menstruation" ? "Period" : x[0].toUpperCase() + x.slice(1)}</button>)}</div>
      </> : <p className="nf-logged"><Check/>{log.status === "fasted" ? "Today is logged as fasted" : "Today is excused, added to days to make up"}
        <button type="button" onClick={() => { clearLog(today); void triggerHaptic("light"); }}>Undo</button></p>}
    </section>
    {r.active && r.excused > 0 && <p className="nr-callout">{EXCUSED_NOTE}</p>}
    <div className="nf-stats">
      <div className="np-card"><b>{r.fasted}</b><small>Fasted</small></div>
      <div className="np-card"><b>{r.remaining}</b><small>Remaining</small></div>
      <div className="np-card"><b>{owed}</b><small>To make up</small></div>
    </div>
    <section className="np-card np-learn nf-ram-rows">
      <button type="button" onClick={() => openLearn("dua")}><Moon className="np-learn-ic"/><span><strong>Du'a at iftar</strong></span><ChevronRight className="nl-chev"/></button>
      <button type="button" onClick={() => openLearn("suhoor")}><Moon className="np-learn-ic"/><span><strong>Suhoor and prep</strong></span><ChevronRight className="nl-chev"/></button>
    </section>
    {r.lastTen && <button type="button" className="np-card nf-qadr" onClick={() => openLearn("earns")}>
      <Star/><span><strong>The last ten nights</strong> · Seek Laylat al-Qadr</span><ChevronRight className="nl-chev"/>
    </button>}
  </>;
}

/* ---------------- Calendar ---------------- */

function Calendar({ s, initial, openDialog }: { s: FastingState; initial: string | null; openDialog: (k: string) => void }) {
  const today = todayKey();
  const start = initial ?? today;
  const [month, setMonth] = useState(() => { const d = parseKey(start); return new Date(d.getFullYear(), d.getMonth(), 1, 12); });
  const [sel, setSel] = useState<string | null>(initial);
  const cells = useMemo(() => {
    const y = month.getFullYear(), m = month.getMonth();
    const out: (DayInfo | null)[] = Array.from({ length: new Date(y, m, 1, 12).getDay() }, () => null);
    for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) out.push(dayInfo(keyOf(new Date(y, m, d, 12)), s));
    return out;
  }, [month, s]);
  const first = cells.find(Boolean)!, last = cells[cells.length - 1]!;
  const hm = (x: DayInfo) => HIJRI_MONTHS[x.hijri.m - 1];
  const hijriRange = hm(first) === hm(last) ? `${hm(first)} ${first.hijri.y}` : `${hm(first)} to ${hm(last)} ${last.hijri.y}`;
  const shift = (n: number) => { setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1, 12)); setSel(null); void triggerHaptic("light"); };

  return <>
    <div className="nf-cal-title">
      <h1 className="nl-title">Calendar</h1>
      <span><button type="button" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft/></button><button type="button" aria-label="Next month" onClick={() => shift(1)}><ChevronRight/></button></span>
    </div>
    <p className="nl-subtitle">{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })} · {hijriRange}</p>
    <div className="np-stack">
      <section className="np-card nf-cal">
        <div className="nf-grid">
          {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => <span key={i} className="nf-wd">{w}</span>)}
          {cells.map((c, i) => {
            if (!c) return <span key={`b${i}`}/>;
            const log = effectiveLog(c.key, s);
            const cls = ["nf-day", `is-${c.kind}`, c.key === today ? "is-today" : "", c.key === sel ? "is-sel" : "", log?.status === "fasted" ? "is-done" : "", log?.status === "excused" ? "is-excused" : ""].join(" ");
            return <button key={c.key} type="button" className={cls} aria-pressed={c.key === sel} aria-label={`${niceDate(c.key)}, ${hijriLabel(c.hijri.d, c.hijri.m)}`}
              onClick={() => { setSel(c.key === sel ? null : c.key); void triggerHaptic("light"); }}>
              <b>{parseKey(c.key).getDate()}</b>
              <small>{log?.status === "fasted" ? <Check/> : c.hijri.d}</small>
            </button>;
          })}
        </div>
        <div className="nf-legend"><span><i className="is-recommended"/>Recommended</span><span><i className="is-special"/>Special</span><span><i className="is-forbidden"/>Forbidden</span></div>
      </section>
      {sel ? <DaySheet k={sel} s={s} openDialog={openDialog}/> : <p className="np-hint">Tap a day to see it, or to log a fast. Dates are expected, based on the Umm al-Qura calendar until your community confirms them.</p>}
    </div>
  </>;
}

function DaySheet({ k, s, openDialog }: { k: string; s: FastingState; openDialog: (k: string) => void }) {
  const info = dayInfo(k, s);
  const log = effectiveLog(k, s);
  const head = headline(info);
  const [read, setRead] = useState(false);
  const future = k > todayKey();
  const tags = info.tags.filter(t => TAG_TEXT[t]);
  return <section key={k} className="np-card nf-sheet">
    <i className="nf-handle" aria-hidden="true"/>
    <h2>{niceDate(k, { weekday: "long", day: "numeric", month: "long" })}</h2>
    <p className="np-sub">{hijriLabel(info.hijri.d, info.hijri.m)} {info.hijri.y} · expected</p>
    {info.blocked ? <p className="nf-pill is-forbidden">Fasting is forbidden</p>
      : tags.length > 0 && <div className="nf-pills">{tags.map(t => <span key={t} className="nf-pill">{plain(TAG_TEXT[t])}</span>)}</div>}
    {head?.item && <>
      <button type="button" className="nf-link nf-read" aria-expanded={read} onClick={() => setRead(r => !r)}>Read the hadith <ChevronDown style={{ transform: read ? "rotate(180deg)" : undefined }}/></button>
      {read && <Recitation item={head.item} source={head.item.source} narration={head.item.narration} compact/>}
    </>}
    {log ? <p className="nf-logged"><Check/>{log.status === "fasted" ? `Fasted · ${FAST_TYPE_LABELS[log.type]}` : `Excused · ${log.reason}`}
      <button type="button" onClick={() => openDialog(k)}>Change</button></p>
      : info.blocked ? <button type="button" className="nr-btn" onClick={() => openDialog(k)}>Read why</button>
        : future ? <p className="np-hint nf-future">You can log this fast on the day.</p>
          : <>
            <button type="button" className="nr-btn is-primary" onClick={() => quickLog(k, s, openDialog)}>{k === todayKey() ? "I'm fasting today" : "I fasted this day"}</button>
            <button type="button" className="nf-link" onClick={() => openDialog(k)}>More options: type of fast, make up, excused</button>
          </>}
  </section>;
}

/* ---------------- Learn ---------------- */

function Learn({ open, setOpen }: { open: string | null; setOpen: (id: string | null) => void }) {
  const sections = fastingLearnSections();
  const sec = open ? sections.find(x => x.id === open) : null;
  if (sec) return <>
    <h1 className="nl-title">{plain(sec.title)}</h1>
    <p className="nl-subtitle">{sec.subtitle}</p>
    <div className="np-stack np-legacy nf-legacy">{sec.body}</div>
  </>;
  return <>
    <h1 className="nl-title">Learn</h1>
    <p className="nl-subtitle">Fasting in the Sunnah, every source verified</p>
    <div className="np-stack">
      <section className="np-card np-learn">
        {sections.map((x, i) => <button key={x.id} type="button" onClick={() => setOpen(x.id)}>
          <span className="nr-group-ic nr-num">{i + 1}</span><span><strong>{plain(x.title)}</strong><small>{x.subtitle}</small></span><ChevronRight className="nl-chev"/>
        </button>)}
      </section>
    </div>
  </>;
}
