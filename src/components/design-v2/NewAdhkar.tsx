/* New-design (dark) Morning, Evening, Sleep and Wake Adhkar: a focal card per dhikr, the dot selector under it
   and a quiet header ("Fajr to sunrise · 6 of 22"). AdhkarPage / the Sleep route and SwipeStack keep all
   behaviour (counts, audio, auto-advance after a finished dhikr, hold-to-scrub dots, one-time hints); this file
   only draws the page around them. */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { triggerTick } from "@/lib/theme";
import "./library.css";
import "./adhkar-v2.css";

type Kind = "morning" | "evening" | "sleep" | "wake";
const SPAN: Record<Kind, string> = { morning: "Fajr to sunrise", evening: "‘Asr to Maghrib", sleep: "Before sleep", wake: "Upon waking" };

export function NewAdhkarShell({ children }: { children: ReactNode }) {
  return <><HomeSky tone="home"/><main className="new-library na-page" data-testid="new-adhkar">{children}</main></>;
}

export function NewAdhkarHeader({ kind, title, index, total, completed, back = "/app", children }: {
  kind: Kind; title: string; index: number; total: number; completed: number; back?: "/app" | "/app/more"; children?: ReactNode;
}) {
  const span = SPAN[kind];
  return <header className="na-head">
    <div className="nl-top"><Link to={back} className="nl-circle" aria-label={back === "/app" ? "Back to Home" : "Back to More"}><ChevronLeft/></Link>{children}</div>
    <h1 className="nl-title">{title}</h1>
    <p className="nl-subtitle" aria-label={`${span}. Dhikr ${index + 1} of ${total}, ${completed} completed`}>{span} · {index + 1} of {total}</p>
  </header>;
}

/** Sleep / Wake switch for the top row of the Sleep page. */
export function SleepWakeSwitch({ mode, onChange }: { mode: "sleep" | "wake"; onChange: (m: "sleep" | "wake") => void }) {
  return <div className="na-switch" role="group" aria-label="Sleep or wake adhkar" style={{ ["--i" as string]: mode === "wake" ? 1 : 0 }}>
    <span aria-hidden="true"/>
    {(["sleep", "wake"] as const).map(m => <button key={m} type="button" aria-pressed={mode === m} className={mode === m ? "is-on" : ""} onClick={() => onChange(m)}>{m === "sleep" ? "Sleep" : "Wake"}</button>)}
  </div>;
}

/** After-salah adhkar in the new design: the same focal-card page as Morning and Evening, opened over the
 *  Salah page, with the five prayers as a switch under the title. */
export function AfterSalahHeader({ title, index, total, completed, prayers, prayer, onPrayer, onBack }: {
  title: string; index: number; total: number; completed: number;
  prayers: { id: string; label: string }[]; prayer: string; onPrayer: (id: string) => void; onBack: () => void;
}) {
  const i = Math.max(0, prayers.findIndex(p => p.id === prayer));
  return <header className="na-head">
    <div className="nl-top"><button type="button" className="nl-circle" aria-label="Back to Salah" onClick={onBack}><ChevronLeft/></button></div>
    <h1 className="nl-title">{title}</h1>
    <p className="nl-subtitle" aria-label={`After salah. Dhikr ${index + 1} of ${total}, ${completed} completed`}>After salah · {index + 1} of {total}</p>
    <div className="na-switch na-prayers" role="group" aria-label="Prayer" style={{ ["--i" as string]: i, ["--n" as string]: prayers.length }}>
      <span aria-hidden="true"/>
      {prayers.map(p => <button key={p.id} type="button" aria-pressed={p.id === prayer} className={p.id === prayer ? "is-on" : ""} onClick={() => { void triggerTick(); onPrayer(p.id); }}>{p.label}</button>)}
    </div>
  </header>;
}
