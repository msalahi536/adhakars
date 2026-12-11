/* New-design (dark) Morning, Evening, Sleep and Wake Adhkar: a focal card per dhikr, the dot selector under it
   and a quiet header ("Fajr to sunrise · 6 of 22"). AdhkarPage / the Sleep route and SwipeStack keep all
   behaviour (counts, audio, auto-advance after a finished dhikr, hold-to-scrub dots, one-time hints); this file
   only draws the page around them. */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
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
