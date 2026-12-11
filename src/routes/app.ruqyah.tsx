import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleAlert, Hand, ShieldCheck, Sparkles, Stethoscope, Sun, Users } from "lucide-react";
import { HeaderBackButton } from "@/components/HeaderBackButton";
import { triggerHaptic } from "@/lib/theme";
import { toggleRuqyahCheck } from "@/lib/ruqyah";
import { OTHERS_STEPS, RUQYAH_CHECKLIST, RUQYAH_SECTIONS, SELF_STEPS, VERSES, type RuqyahStep } from "@/data/ruqyah";
import { saw, Ring, useChecklist, GROUP_ICONS, CHECKLIST_RECITATIONS, GuideRecitation, VerseAccordion, stepRecitations, SECTION_META, LearnArticle, DuaCard } from "@/components/ruqyah/shared";
import { useDesignV2 } from "@/components/design-v2/design-gate";
import { NewRuqyah } from "@/components/design-v2/NewRuqyah";

export const Route = createFileRoute("/app/ruqyah")({
  head: () => ({
    meta: [
      { title: "Ruqyah Companion, Sahih Al-Adhkar" },
      { name: "description", content: "Daily protection checklist, a guided self-ruqyah and verified guidance on what ruqyah is and is not." },
      { property: "og:title", content: "Ruqyah Companion, Sahih Al-Adhkar" },
      { property: "og:description", content: "Authentic ruqyah as the Prophet ﷺ transmitted it — simple, self-performed, every source verified." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RuqyahCompanion,
});

type Tab = "daily" | "ruqyah" | "verses" | "learn";
const TABS: { id: Tab; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "ruqyah", label: "Ruqyah" },
  { id: "verses", label: "Verses" },
  { id: "learn", label: "Learn" },
];

function RuqyahCompanion() {
  const design = useDesignV2();
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<Tab>("ruqyah");
  useEffect(() => setMounted(true), []);
  if (design.enabled) return mounted ? <NewRuqyah /> : null;
  return (
    <>
      <header className="page-header period-header rq-header relative overflow-hidden" style={{ background: "var(--grad-header)", color: "var(--header-fg)" }}>
        <HeaderBackButton />
        <div className="relative mx-auto max-w-md px-16 pb-4 pt-7 text-center">
          <div className="label-caps" style={{ color: "var(--header-sub)", opacity: 1 }}>Ruqyah Companion</div>
          <h1 className="app-page-title mt-2">Protected</h1>
        </div>
        <div className="period-tabs mx-auto max-w-md" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "is-active" : ""}
              onClick={() => { setTab(t.id); void triggerHaptic("light"); document.querySelector(".period-scroll-area")?.scrollTo({ top: 0 }); }}>
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <main className="scroll-area period-scroll-area rq-scroll-area">
        <div className="mx-auto max-w-md space-y-4 px-5 pb-8 pt-4">
          {mounted && tab === "daily" && <DailyView />}
          {mounted && tab === "ruqyah" && <RuqyahView />}
          {mounted && tab === "verses" && <VersesView />}
          {mounted && tab === "learn" && <LearnView />}
        </div>
      </main>
    </>
  );
}

// ================= DAILY =================

function DailyView() {
  const { done, total, count } = useChecklist();
  const [openGroup, setOpenGroup] = useState<string | null>(RUQYAH_CHECKLIST[0].group);
  const [openRecitation, setOpenRecitation] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const complete = count === total;
  const started = count > 0;

  return (
    <>
      <div className="rq-intro-note">
        <span className="rq-intro-icon"><ShieldCheck size={20} /></span>
        <p>Protection is a daily practice, not a crisis response. Here’s what the Prophet <span className="period-saw">ﷺ</span> did every day.</p>
      </div>

      <div className="period-card rq-hero">
        {complete ? (
          <div className="rq-hero-done">
            <Sparkles size={20} className="rq-sparkle" />
            <Ring done={count} total={total} size={104} />
            <h2 className="rq-hero-title">All done today!</h2>
            <p className="period-muted text-sm">May Allah keep you and your loved ones protected always.</p>
            <button className="rq-btn-primary" onClick={() => { listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); void triggerHaptic("light"); }}>
              View checklist
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-4">
              <div className="flex-1">
                <h2 className="rq-hero-title text-left">Today’s protection</h2>
                <p className="period-muted mt-1 text-sm leading-relaxed">
                  {started
                    ? "Keep going! May Allah keep you protected always."
                    : "Begin with one small act of protection today."}
                </p>
              </div>
              <Ring done={count} total={total} />
            </div>
            {!started && (
              <button className="rq-btn-primary mt-4 w-full" onClick={() => { listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); void triggerHaptic("light"); }}>
                Start today
              </button>
            )}
          </>
        )}
      </div>

      <div ref={listRef} className="space-y-3 scroll-mt-4">
        {RUQYAH_CHECKLIST.map((g, gi) => {
          const groupDone = g.items.filter((i) => done.has(i.id)).length;
          const allDone = groupDone === g.items.length;
          const isOpen = openGroup === g.group;
          const Icon = GROUP_ICONS[gi] ?? Sun;
          return (
            <div key={g.group} className="period-card rq-group">
              <button className="rq-group-head" aria-expanded={isOpen}
                onClick={() => { setOpenGroup(isOpen ? null : g.group); void triggerHaptic("light"); }}>
                <span className={`rq-group-icon-wrap rq-group-icon-${gi}`}><Icon size={20} className="rq-group-icon" /></span>
                <span className="rq-group-copy">
                  <span className="rq-group-title">{g.group === "After each obligatory prayer" ? "After each Salah" : g.group}</span>
                  <span className="rq-group-meta">{groupDone} of {g.items.length} done</span>
                  <span className="rq-group-progress" aria-hidden="true"><i style={{ width: `${(groupDone / g.items.length) * 100}%` }} /></span>
                </span>
                <ChevronRight size={16} className={`rq-group-chevron ${isOpen ? "is-open" : ""}`} />
              </button>
              {isOpen && (
                <ul className="rq-group-items">
                  {g.items.map((it) => {
                    const on = done.has(it.id);
                    const recitation = CHECKLIST_RECITATIONS[it.id];
                    const recitationOpen = openRecitation === it.id;
                    return (
                      <li key={it.id} className={`rq-check-item ${recitationOpen ? "is-open" : ""}`}>
                        <div className="period-check-row">
                          <button className={`period-check ${on ? "is-on" : ""}`} aria-pressed={on} aria-label={it.label}
                            onClick={() => { toggleRuqyahCheck(it.id); void triggerHaptic("light"); }}>
                            {on && <Check size={14} strokeWidth={2.6} />}
                          </button>
                          <span className="flex-1 text-sm leading-snug">{saw(it.label)}</span>
                          {recitation && (
                            <button
                              className="period-icon-btn"
                              aria-label={`${recitationOpen ? "Close" : "Read"} ${it.label}`}
                              aria-expanded={recitationOpen}
                              onClick={() => {
                                setOpenRecitation(recitationOpen ? null : it.id);
                                void triggerHaptic("light");
                              }}
                            >
                              <ChevronRight size={16} className={`rq-group-chevron ${recitationOpen ? "is-open" : ""}`} />
                            </button>
                          )}
                        </div>
                        {recitation && (
                          <div className="rq-check-recitation" aria-hidden={!recitationOpen}>
                            <div>
                              <GuideRecitation item={recitation} compact />
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div className="period-callout is-grey flex gap-2">
        <Stethoscope size={16} className="mt-0.5 flex-none" />
        <span>Every item on this list is authentic and requires no specialist. This is what was transmitted — it is simple enough that you do it yourself.</span>
      </div>
    </>
  );
}

// ================= RUQYAH (landing + guides) =================

function RuqyahView() {
  const [mode, setMode] = useState<"landing" | "self" | "others">("landing");
  if (mode === "self") return <SelfGuide onBack={() => setMode("landing")} />;
  if (mode === "others") return <OthersGuide onBack={() => setMode("landing")} />;
  return (
    <>
      <div className="period-card rq-landing-card">
        <div className="rq-icon-circle mb-3"><Hand size={20} /></div>
        <h2 className="rq-hero-title text-left">Self-Ruqyah</h2>
        <p className="period-muted mt-1 text-sm leading-relaxed">
          Ruqyah as the Prophet <span className="period-saw">ﷺ</span> transmitted it is short, simple, and performed by a person on themselves. It needs no specialist, no fee, no diagnosis and no secret knowledge.
        </p>
        <span className="rq-pill mt-3">{SELF_STEPS.length} simple steps</span>
        <button className="rq-btn-primary mt-4 w-full" onClick={() => { setMode("self"); void triggerHaptic("light"); }}>
          Begin guide <ChevronRight size={16} />
        </button>
      </div>

      <div className="period-card rq-landing-card">
        <div className="rq-icon-circle mb-3"><Users size={20} /></div>
        <h2 className="rq-hero-title text-left">Ruqyah for Others</h2>
        <p className="period-muted mt-1 text-sm leading-relaxed">The method and authentic du‘as for performing ruqyah on someone else.</p>
        <span className="rq-pill mt-3">{OTHERS_STEPS.length} steps</span>
        <button className="rq-btn-outline mt-4 w-full" onClick={() => { setMode("others"); void triggerHaptic("light"); }}>
          View guide <ChevronRight size={16} />
        </button>
      </div>

      <div className="period-callout is-amber flex gap-2 font-semibold">
        <Stethoscope size={16} className="mt-0.5 flex-none" />
        <span>See a doctor for anything medical. Ruqyah accompanies treatment; it does not replace it.</span>
      </div>
    </>
  );
}

function BackLink({ onBack, label = "Back" }: { onBack: () => void; label?: string }) {
  return (
    <button className="rq-back-link" onClick={() => { onBack(); void triggerHaptic("light"); }}>
      <ChevronLeft size={16} /> {label}
    </button>
  );
}

function SelfGuide({ onBack }: { onBack: () => void }) {
  return (
    <>
      <StepGuide title="Self-Ruqyah" steps={SELF_STEPS} onBack={onBack} />
      <p className="period-muted px-1 text-sm">Repeat as often as you wish. No upper limit is set in the Sunnah.</p>
      <div className="period-callout is-amber flex gap-2 font-semibold">
        <Stethoscope size={16} className="mt-0.5 flex-none" />
        <span>See a doctor for anything medical. Ruqyah accompanies treatment; it does not replace it.</span>
      </div>
    </>
  );
}

function OthersGuide({ onBack }: { onBack: () => void }) {
  return <StepGuide title="Ruqyah for Others" steps={OTHERS_STEPS} onBack={onBack} />;
}

function StepGuide({ title, steps, onBack }: { title: string; steps: RuqyahStep[]; onBack: () => void }) {
  const [step, setStep] = useState(0);
  const current = steps[step];
  const last = steps.length - 1;
  const go = (next: number) => { setStep(next); void triggerHaptic("light"); };
  const validRecitations = stepRecitations(current);

  return (
    <>
      <BackLink onBack={onBack} label="Ruqyah" />
      <div className="period-card rq-step-card">
        <div className="flex items-center justify-between gap-3">
          <div className="period-eyebrow">{title}</div>
          <span className="period-muted text-xs font-semibold">Step {step + 1} of {steps.length}</span>
        </div>
        <div className="mt-3 flex gap-1">
          {steps.map((_, i) => (
            <button key={i} aria-label={`Step ${i + 1}`} onClick={() => go(i)} className="h-1.5 flex-1 rounded-full transition-colors"
              style={{ background: i <= step ? "var(--accent)" : "color-mix(in oklab, var(--foreground) 10%, transparent)" }} />
          ))}
        </div>
        <div key={step} className="rq-step-body animate-in fade-in slide-in-from-right-2 duration-300">
          <div className="rq-step-heading">
            <span className="period-acc-num">{step + 1}</span>
            <div className="min-w-0 flex-1">
              <span className="rq-guidance-tag">{current.tag}</span>
              <h2 className="rq-step-title">{saw(current.title)}</h2>
            </div>
          </div>
          {current.note && (
            <div className={`rq-step-note ${current.note.toLowerCase().includes("weak") ? "is-warning" : ""}`}>
              {current.note.toLowerCase().includes("weak") ? <CircleAlert size={15} /> : <Hand size={15} />}
              <p>{saw(current.note)}</p>
            </div>
          )}
          <div className="rq-step-readings">
            {validRecitations.map((item) => <GuideRecitation key={item.id} item={item} scroll hideSource />)}
            {current.item && !current.recitation && <div className="rq-step-dua"><DuaCard item={current.item} hideSource /></div>}
          </div>
          <details className="rq-step-source-card">
            <summary><span className="rq-source-pill"><BookOpen size={10} />Sources</span><ChevronRight size={15} /></summary>
            <div className="rq-source-details">
              <p>{current.source}</p>
              {(current.item?.narration ?? current.item?.translation ?? validRecitations[0]?.details?.narration) && (
                <p>{saw(current.item?.narration ?? current.item?.translation ?? validRecitations[0]?.details?.narration ?? "")}</p>
              )}
            </div>
          </details>
        </div>
        <div className="mt-5 flex gap-2">
          <button className="rq-btn-outline flex-1" disabled={step === 0} onClick={() => go(step - 1)}>
            <ChevronLeft size={16} /> Back
          </button>
          <button className="rq-btn-primary flex-1" onClick={() => go(step === last ? 0 : step + 1)}>
            {step === last ? "Start again" : <>Next <ChevronRight size={16} /></>}
          </button>
        </div>
      </div>
    </>
  );
}

// ================= VERSES =================

function VersesView() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <>
      <p className="rq-sequence-note">No fixed sequence is reported. These are what the Sunnah names, in the order most commonly used.</p>
      <div className="space-y-3">
        {VERSES.map((v, i) => (
          <VerseAccordion key={v.title} idx={i} open={openIdx === i} onToggle={() => {
            setOpenIdx(openIdx === i ? null : i);
            void triggerHaptic("light");
          }} />
        ))}
      </div>
      <p className="period-muted px-1 text-sm">Any of the Qur’an, in truth — Allah says of it that it is shifāʾ, a healing.</p>
      <div className="period-callout is-amber">
        <strong>On fixed counts</strong> — Only the counts actually reported are prescribed: three times for the Mu‘awwidhat at night, three and seven for the pain du‘a, seven for the du‘a over the sick. Counts such as “Surah al-Baqarah 7 times” or “313 repetitions” have no basis. Restricting a dhikr to a number not reported is itself an innovation.
      </div>
    </>
  );
}

// ================= LEARN =================

function LearnView() {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <>
      <div className="period-card rq-landing-card">
        <div className="rq-icon-circle mb-3"><BookOpen size={20} /></div>
        <h2 className="rq-hero-title text-left">Learn About Ruqyah</h2>
        <p className="period-muted mt-1 text-sm leading-relaxed">
          Authentic knowledge to help you understand ruqyah, its rulings, and what the Sunnah teaches.
        </p>
      </div>
      <div className="period-card rq-learn-list p-0">
        {RUQYAH_SECTIONS.map((s, i) => {
          const meta = SECTION_META[s.id] ?? { icon: BookOpen, sub: "" };
          const Icon = meta.icon;
          const isOpen = openId === s.id;
          return (
            <div key={s.id} className={i > 0 ? "rq-learn-row-border" : ""}>
              <button className="rq-learn-row" aria-expanded={isOpen}
                onClick={() => { setOpenId(isOpen ? null : s.id); void triggerHaptic("light"); }}>
                <span className="rq-icon-circle rq-icon-circle-sm"><Icon size={17} /></span>
                <span className="flex-1 text-left">
                  <span className="block text-[15px] font-semibold">{saw(s.title)}</span>
                  {meta.sub && <span className="period-muted block text-xs">{meta.sub}</span>}
                </span>
                <ChevronRight size={17} className={`rq-group-chevron ${isOpen ? "is-open" : ""}`} />
              </button>
              <div className="rq-learn-content" aria-hidden={!isOpen}>
                <div><LearnArticle section={s} embedded /></div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

