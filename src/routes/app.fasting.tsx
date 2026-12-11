import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { HeaderBackButton } from "@/components/HeaderBackButton";
import { triggerHaptic } from "@/lib/theme";
import { localHijri, todayKey } from "@/lib/fasting";
import { rescheduleFastingNotifications } from "@/lib/fasting-notifications";
import { CalendarView, LearnView, LogView, RamadanView, useFasting } from "@/components/fasting/views";
import { useDesignV2 } from "@/components/design-v2/design-gate";
import { NewFasting } from "@/components/design-v2/NewFasting";

export const Route = createFileRoute("/app/fasting")({
  head: () => ({
    meta: [
      { title: "Fasting Companion, Sahih Al-Adhkar" },
      { name: "description", content: "Hijri fasting calendar, Ramadan tracker, suhoor and iftar times with authentic narrations." },
      { property: "og:title", content: "Fasting Companion, Sahih Al-Adhkar" },
      { property: "og:description", content: "Voluntary fasts, forbidden days and Ramadan — every source verified." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FastingCompanion,
});

type Tab = "calendar" | "ramadan" | "log" | "learn";

function FastingCompanion() {
  const design = useDesignV2();
  const [mounted, setMounted] = useState(false);
  const s = useFasting();
  const [tab, setTab] = useState<Tab>("calendar");
  useEffect(() => setMounted(true), []);
  useEffect(() => { if (mounted) void rescheduleFastingNotifications(); }, [mounted, s]);
  useEffect(() => { if (mounted && localHijri(todayKey(), s.offset).m === 9) setTab("ramadan"); }, [mounted]); // eslint-disable-line react-hooks/exhaustive-deps

  if (design.enabled) return mounted ? <NewFasting /> : null;
  const go = (t: Tab) => { setTab(t); void triggerHaptic("light"); document.querySelector(".period-scroll-area")?.scrollTo({ top: 0 }); };
  const tabs: { id: Tab; label: string }[] = [
    { id: "calendar", label: "Calendar" }, { id: "ramadan", label: "Ramadan" }, { id: "log", label: "Log" }, { id: "learn", label: "Learn" },
  ];

  return (
    <>
      <header className="page-header period-header rq-header relative overflow-hidden" style={{ background: "var(--grad-header)", color: "var(--header-fg)" }}>
        <HeaderBackButton />
        <div className="relative mx-auto max-w-md px-16 pb-4 pt-7 text-center">
          <div className="label-caps" style={{ color: "var(--header-sub)", opacity: 1 }}>Fasting Companion</div>
          <h1 className="app-page-title mt-2">Sawm</h1>
        </div>
        <div className="period-tabs mx-auto max-w-md" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "is-active" : ""} onClick={() => go(t.id)}>{t.label}</button>
          ))}
        </div>
      </header>
      <main className="scroll-area period-scroll-area rq-scroll-area">
        <div className="mx-auto max-w-md space-y-4 px-5 pb-8 pt-4">
          {mounted && (
            <div className="rq-view-transition space-y-4" key={tab}>
              {tab === "calendar" && <CalendarView s={s} />}
              {tab === "ramadan" && <RamadanView s={s} />}
              {tab === "log" && <LogView s={s} />}
              {tab === "learn" && <LearnView />}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

