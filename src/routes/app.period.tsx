import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen, CalendarIcon, Check, ChevronLeft, ChevronRight, Droplets, Info, Lock, Pencil, Sparkles, Trash2,
} from "lucide-react";
import { HeaderBackButton } from "@/components/HeaderBackButton";
import { triggerHaptic } from "@/lib/theme";
import {
  addK, deleteCycle, diffDays, endPeriod, getChecklist, getCycles, getStats,
  getSymptoms, isPeriodDay, isPredictedPeriodDay, keyOf, openCycle, parseK,
  startPeriod, todayK, toggleChecklist, toggleSymptom, type Cycle, type Stats, type Symptom,
} from "@/lib/period";
import { EARNING_HADITH, SUNNAH_SECTIONS } from "@/data/period-sunnah";
import { Button } from "@/components/ui/button";
import { FertilityDayCard, FertilityLearn, FertilityNotes, FertilitySettingsCard } from "@/components/period/Fertility";
import { fertilityDay, getFertility, getFertilitySettings } from "@/lib/period";
import {
  CHECK_ITEMS, Gratitude, PeriodEditor, ReliefDuasDialog, SYMPTOM_META, SalahDue, SunnahCard, fmt, saw, useTick, type EditorState,
} from "@/components/period/shared";
import { useDesignV2 } from "@/components/design-v2/design-gate";
import { NewPeriod } from "@/components/design-v2/NewPeriod";

export const Route = createFileRoute("/app/period")({
  head: () => ({
    meta: [
      { title: "Period Companion, Sahih Al-Adhkar" },
      { name: "description", content: "A private cycle tracker with authentic guidance on what pauses and what continues during the period." },
      { property: "og:title", content: "Period Companion, Sahih Al-Adhkar" },
      { property: "og:description", content: "Private cycle tracking and verified Sunnah guidance for staying close to Allah." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PeriodCompanion,
});

type Tab = "today" | "cycle" | "learn";


function PeriodCompanion() {
  useTick();
  const design = useDesignV2();
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<Tab>("today");
  const [openSection, setOpenSection] = useState<string | null>(null);
  useEffect(() => setMounted(true), []);
  if (design.enabled) return mounted ? <NewPeriod /> : null;

  const goLearn = (id: string) => {
    setOpenSection(id);
    setTab("learn");
    setTimeout(() => document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  return (
    <>
      <header className="page-header period-header relative overflow-hidden" style={{ background: "var(--grad-header)", color: "var(--header-fg)" }}>
        <HeaderBackButton />
        <div className="relative mx-auto max-w-md px-16 pb-4 pt-7 text-center">
          <div className="label-caps" style={{ color: "var(--header-sub)", opacity: 1 }}>Period Companion</div>
          <h1 className="app-page-title mt-2">Stay Close</h1>
        </div>
        <div className="period-tabs mx-auto max-w-md" role="tablist">
          {(["today", "cycle", "learn"] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "is-active" : ""}
              onClick={() => { setTab(t); void triggerHaptic("light"); }}>
              {t === "today" ? "Today" : t === "cycle" ? "Cycle" : "Learn"}
            </button>
          ))}
        </div>
      </header>
      <main className="scroll-area period-scroll-area">
        <div className="mx-auto max-w-md space-y-4 px-5 pb-8 pt-4">
          {mounted && tab === "today" && <TodayView goLearn={goLearn} goCycle={() => setTab("cycle")} />}
          {mounted && tab === "cycle" && <CycleView />}
          {mounted && tab === "learn" && <LearnView open={openSection} setOpen={setOpenSection} />}
          {mounted && <p className="period-muted flex items-center justify-center gap-1 pt-2 text-[11px]"><Lock size={11} /> Private — stored only on your device</p>}
        </div>
      </main>
    </>
  );
}

// ================= TODAY =================

function TodayView({ goLearn, goCycle }: { goLearn: (id: string) => void; goCycle: () => void }) {
  const today = todayK();
  const stats = getStats();
  const onPeriod = isPeriodDay(today);
  const open = openCycle();
  const symptoms = getSymptoms();
  const cycles = getCycles();
  const endedToday = cycles.find((c) => c.end === today && c.endedAt);
  const daysToNext = stats.nextStart ? diffDays(today, stats.nextStart) : null;
  const soon = !onPeriod && daysToNext !== null && daysToNext >= 1 && daysToNext <= 2;
  const ending = open && diffDays(open.start, today) + 1 >= stats.avgPeriod;
  const lastEnded = [...cycles].reverse().find((c) => c.end);
  const [editor, setEditor] = useState<EditorState | null>(null);

  return (
    <div className="period-today space-y-4">
      {soon && (
        <div className="period-card period-soft">
          <p className="font-semibold">Your period may be starting soon. Here's how to prepare spiritually.</p>
          <button className="period-link mt-2" onClick={() => goLearn("continues")}>What continues <ChevronRight size={14} /></button>
        </div>
      )}

      {ending && (
        <div className="period-card period-soft">
          <p className="font-semibold">Your period may be ending. Here's your ghusl guide.</p>
          <button className="period-link mt-2" onClick={() => goLearn("ends")}>Open ghusl guide <ChevronRight size={14} /></button>
        </div>
      )}

      {endedToday && <SalahDue cycle={endedToday} onReadAftercare={() => goLearn("ends")} />}

      <div className="period-card period-status-card">
        <div className="period-status-title">
          {open ? "Period in progress" : endedToday ? "Period ended today" : "Your cycle"}
        </div>
        <div className="period-status-day">
          {open
            ? `Day ${diffDays(open.start, today) + 1}`
            : stats.currentDay ? `Cycle day ${stats.currentDay}` : "Welcome"}
        </div>
        <div className="period-status-note">
          <Droplets size={15} />
          {open
            ? (open.start === today ? "Started today" : `Started ${fmt(open.start)}`)
            : lastEnded
              ? `Last period ${fmt(lastEnded.start)} – ${fmt(lastEnded.end!)}${stats.nextStart ? ` · next expected ${fmt(stats.nextStart)}` : ""}`
              : "No periods logged yet"}
        </div>
        {open ? (
          <>
            <p className="period-muted mt-2 text-center text-xs">Tap below once your period has finished.</p>
            <button className="period-btn period-status-action" onClick={() => { endPeriod(today); void triggerHaptic("medium"); }}>Mark as ended today</button>
            <button className="period-calendar-link" onClick={() => setEditor({ cycle: open, start: open.start, end: today, ongoing: false })}>
              Ended on an earlier day, or wrong start date? <ChevronRight size={15} />
            </button>
          </>
        ) : (
          <>
            <p className="period-muted mt-2 text-center text-xs">Did your period start? Log it here — even if it began a few days ago.</p>
            <button className="period-btn period-status-action" onClick={() => { startPeriod(today); void triggerHaptic("medium"); }}>It started today</button>
            <button className="period-calendar-link" onClick={() => setEditor({ start: addK(today, -1), end: today, ongoing: true })}>
              It started on an earlier day <ChevronRight size={15} />
            </button>
          </>
        )}
        <button className="period-calendar-link" onClick={goCycle}>Add past periods &amp; history <ChevronRight size={15} /></button>
      </div>
      <PeriodEditor editor={editor} setEditor={setEditor} />

      <SymptomsCard />

      {onPeriod ? (
        <>
          <Checklist goLearn={goLearn} />
          <div className="period-card">
            <div className="period-eyebrow">You're Still Earning</div>
            <p className="arabic mt-2 text-right text-[20px] leading-[1.9]" lang="ar" dir="rtl">{EARNING_HADITH.arabic}</p>
            <p className="mt-2 text-sm italic">“{EARNING_HADITH.translation}”</p>
            <p className="period-muted mt-1 text-[11px]">{EARNING_HADITH.source}</p>
            <p className="mt-3 text-sm font-semibold">Your regular worship is still being recorded. Nothing is missing from your record.</p>
          </div>
        </>
      ) : (
        <p className="period-muted px-2 text-center text-xs">
          On days you log your period, a daily “Stay Close to Allah” checklist appears here.
        </p>
      )}
    </div>
  );
}


function SymptomsCard() {
  const s = getSymptoms();
  const [showDua, setShowDua] = useState(false);
  const selectSymptom = (symptom: Symptom) => {
    toggleSymptom(symptom);
    void triggerHaptic("light");
  };
  return (
    <>
      <div className="period-card period-symptoms-card">
        <div className="period-section-title">How are you feeling today?</div>
        <p className="period-symptom-intro">Choose all that apply. Your selections are saved for today.</p>
        <div className="period-symptom-grid mt-3">
          {(Object.keys(SYMPTOM_META) as Symptom[]).map((k) => {
            const { label, Icon } = SYMPTOM_META[k];
            const on = s.includes(k);
            return (
              <button key={k} className={`period-chip ${on ? "is-on" : ""}`} aria-pressed={on}
                onClick={() => selectSymptom(k)}>
                <span className="period-chip-icon"><Icon size={19} />{on && <Check size={11} strokeWidth={3} />}</span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        {s.length > 0 && (
          <button className="period-relief-row" onClick={() => setShowDua(true)}>
            <span className="period-relief-icon"><Sparkles size={17} /></span>
            <span><strong>Relief duas</strong><small>Six authentic duas for pain, illness, and hardship</small></span>
            <ChevronRight size={17} />
          </button>
        )}
      </div>
      <ReliefDuasDialog open={showDua} onOpenChange={setShowDua} />
    </>
  );
}

function Checklist({ goLearn }: { goLearn: (id: string) => void }) {
  const done = new Set(getChecklist());
  const [showGratitude, setShowGratitude] = useState(false);
  const count = CHECK_ITEMS.filter((i) => done.has(i.id)).length;
  return (
    <div className="period-card">
      <div className="flex items-center justify-between">
        <div className="period-eyebrow">Stay Close to Allah</div>
        <span className="period-muted text-xs font-semibold">{count} of {CHECK_ITEMS.length} done today</span>
      </div>
      {count === CHECK_ITEMS.length && (
        <p className="period-banner mt-3 text-sm">Every item done today. May Allah accept it from you.</p>
      )}
      <ul className="mt-2">
        {CHECK_ITEMS.map((it) => {
          const on = done.has(it.id);
          return (
            <li key={it.id} className="period-check-row">
              <button className={`period-check ${on ? "is-on" : ""}`} aria-pressed={on} aria-label={it.label}
                onClick={() => { toggleChecklist(it.id); void triggerHaptic("light"); }}>
                {on && <Check size={14} strokeWidth={2.6} />}
              </button>
              <span className="flex-1 text-sm">{it.label}</span>
              {it.info && (
                <button className="period-icon-btn" aria-label="Scholars differ on reciting" onClick={() => goLearn("differ")}>
                  <Info size={16} />
                </button>
              )}
              {it.to && (
                <Link to={it.to} className="period-icon-btn" aria-label={`Open ${it.label}`}><ChevronRight size={16} /></Link>
              )}
              {it.gratitude && (
                <button className="period-icon-btn" aria-label="Open gratitude notes" onClick={() => setShowGratitude((v) => !v)}>
                  <ChevronRight size={16} style={{ transform: showGratitude ? "rotate(90deg)" : undefined }} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {showGratitude && <Gratitude />}
    </div>
  );
}


// ================= CYCLE =================

function CycleView() {
  const today = todayK();
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [selected, setSelected] = useState(today);
  const stats: Stats = getStats();
  const cycles = getCycles();
  const fert = getFertilitySettings();
  const fertInfo = fert.enabled ? getFertility() : ({ status: "none" } as const);
  const [editor, setEditor] = useState<EditorState | null>(null);

  const cells = useMemo(() => {
    const first = new Date(month);
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (string | null)[] = Array(first.getDay()).fill(null);
    for (let d = 1; d <= days; d++) out.push(keyOf(new Date(month.getFullYear(), month.getMonth(), d)));
    return out;
  }, [month]);

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const future = selected > today;
  const openEditor = (cycle?: Cycle) => {
    const start = cycle?.start ?? selected;
    const isToday = start === today;
    setEditor({ cycle, start, end: cycle?.end ?? start, ongoing: cycle ? !cycle.end : isToday });
  };

  return (
    <div className="period-cycle-view space-y-3">
      <div className="period-card period-calendar-card">
        <div className="period-calendar-heading">
          <Button variant="ghost" size="icon" className="period-icon-btn" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={20} /></Button>
          <div className="period-calendar-month">{month.toLocaleString(undefined, { month: "long", year: "numeric" })}</div>
          <Button variant="ghost" size="icon" className="period-icon-btn" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={20} /></Button>
        </div>
        <div className="period-calendar-grid">
          {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => <div key={i} className="period-weekday">{w}</div>)}
          {cells.map((k, i) => {
            if (!k) return <div key={i} />;
            const cls = [
              "period-day",
              isPeriodDay(k) ? "is-period" : "",
              isPredictedPeriodDay(k) ? "is-predicted" : "",
              !fert.enabled && stats.ovulation === k ? "is-ovulation" : "",
              fert.enabled ? ({ fertile: "is-fertile", peak: "is-fertile is-peak", ovulation: "is-fertile is-peak is-ov", wait: "" } as const)[fertilityDay(k, fertInfo) ?? "wait"] : "",
              k === today ? "is-today" : "",
              k === selected ? "is-selected" : "",
            ].join(" ");
            return <button key={k} className={cls} onClick={() => setSelected(k)}>{parseK(k).getDate()}</button>;
          })}
        </div>
        <div className="period-legend">
          <span><i className="is-period" /> Period</span>
          <span><i className="is-predicted" /> Predicted</span>
          {!fert.enabled && <span><i className="is-ovulation" /> Ovulation</span>}
        </div>
        {fert.enabled && fertInfo.status === "ok" && (
          <div className="period-legend fert-legend">
            <span><i className="is-fertile" /> Fertile window</span>
            <span><i className="is-peak" /> Peak</span>
            <span><i className="is-ov" /> Est. ovulation</span>
          </div>
        )}
        <div className="period-calendar-actions">
          <Button className="period-btn period-calendar-primary" disabled={future} onClick={() => openEditor()}>
            <CalendarIcon size={16} /> Log a period
          </Button>
          <p>Started a few days ago, or have past periods? Tap a day, then log it — past dates are fine.</p>
        </div>
      </div>

      <div className="period-cycle-stats">
        <Stat label={openCycle() ? "Period day" : "Cycle day"} value={stats.currentDay ? `Day ${stats.currentDay}` : "—"} />
        <Stat label="Avg cycle" value={`${stats.avgCycle} days`} />
        <Stat label="Next period" value={stats.nextStart ? fmt(stats.nextStart) : "—"} />
      </div>
      <p className="period-prediction-note">
        {stats.cyclesLogged < 2
          ? "Add at least two past periods for predictions based on your cycle. Until then, estimates use a 28-day cycle."
          : `Predictions use your last ${Math.min(stats.cyclesLogged, 6)} logged cycles and update automatically.`}
      </p>

      {fert.enabled && <FertilityNotes info={fertInfo} />}
      {fert.enabled && <FertilityDayCard date={selected} info={fertInfo} settings={fert} />}

      {cycles.length > 0 && (
        <div className="period-card">
          <div className="period-eyebrow">History</div>
          <ul className="mt-2">
            {[...cycles].reverse().map((c, i, arr) => {
              const prev = arr[i + 1];
              return (
                <li key={c.start} className="period-check-row">
                  <Droplets size={15} className="period-accent" />
                  <span className="flex-1 text-sm">
                    {fmt(c.start)} – {c.end ? fmt(c.end) : "still going"}
                    {c.end && <span className="period-muted"> · {diffDays(c.start, c.end) + 1} days</span>}
                    {prev && <span className="period-muted"> · cycle {diffDays(prev.start, c.start)}d</span>}
                  </span>
                  <button className="period-icon-btn" aria-label="Edit period" onClick={() => openEditor(c)}><Pencil size={14} /></button>
                  <button className="period-icon-btn" aria-label="Delete period" onClick={() => deleteCycle(c.start)}><Trash2 size={15} /></button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <FertilitySettingsCard settings={fert} />
      {fert.enabled && <FertilityLearn />}
      <PeriodEditor editor={editor} setEditor={setEditor} />
    </div>
  );
}


function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="period-card period-stat-card">
      <div className="period-stat-label">{label}</div>
      <div className="period-stat-value">{value}</div>
    </div>
  );
}

// ================= LEARN =================

function LearnView({ open, setOpen }: { open: string | null; setOpen: (id: string | null) => void }) {
  const aftercare = SUNNAH_SECTIONS.find((section) => section.id === "ends");
  const mainSections = SUNNAH_SECTIONS.filter((section) => section.id !== "ends");
  return (
    <div className="period-learn-view">
      <div className="period-card period-learn-intro">
        <span className="period-learn-book" aria-hidden="true"><BookOpen size={25} strokeWidth={1.7} /></span>
        <span>
          <strong>The Period in the Sunnah</strong>
          <small>What pauses, what continues, and what was actually taught — every source verified.</small>
        </span>
      </div>
      <div className="period-card period-learn-list">
        {mainSections.map((s, idx) => {
          const isOpen = open === s.id;
          return (
            <section key={s.id} id={`sec-${s.id}`} className={`period-learn-section scroll-mt-4 ${isOpen ? "is-open" : ""}`}>
              <button className="period-acc-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)}>
                <span className="period-acc-num">{idx + 1}</span>
                <span className="flex-1 text-left text-[15px] font-semibold">{saw(s.title)}</span>
                <ChevronRight size={17} strokeWidth={1.8} />
              </button>
              {isOpen && (
                <div className="period-learn-body space-y-4">
                  {s.intro && <p className={s.id === "duas" ? "period-callout is-grey" : "period-muted text-sm"}>{s.intro}</p>}
                  {s.items.map((it) => <SunnahCard key={it.id} item={it} />)}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {aftercare && (
        <div className="period-aftercare-group">
          <div className="period-aftercare-label">When your period ends</div>
          <section id={`sec-${aftercare.id}`} className={`period-card period-learn-section period-aftercare-section scroll-mt-4 ${open === aftercare.id ? "is-open" : ""}`}>
            <button className="period-acc-head" aria-expanded={open === aftercare.id} onClick={() => setOpen(open === aftercare.id ? null : aftercare.id)}>
              <span className="period-aftercare-icon"><Droplets size={17} /></span>
              <span className="flex-1 text-left text-[15px] font-semibold">{aftercare.title}</span>
              <ChevronRight size={17} strokeWidth={1.8} />
            </button>
            {open === aftercare.id && (
              <div className="period-learn-body space-y-4">
                {aftercare.intro && <p className="period-muted text-sm">{aftercare.intro}</p>}
                {aftercare.items.map((item) => <SunnahCard key={item.id} item={item} />)}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

