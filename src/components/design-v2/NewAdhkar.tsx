/* New-design (dark) Morning and Evening Adhkar: a focal card per dhikr, the dot selector under it and a quiet
   header ("Fajr to sunrise · 6 of 22"). AdhkarPage and SwipeStack keep all behaviour (counts, audio, auto-advance
   after a finished dhikr, hold-to-scrub dots, one-time hints); this file only draws the page around them. */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import "./library.css";
import "./adhkar-v2.css";

export function NewAdhkarShell({ children }: { children: ReactNode }) {
  return <><HomeSky tone="home"/><main className="new-library na-page" data-testid="new-adhkar">{children}</main></>;
}

export function NewAdhkarHeader({ kind, title, index, total, completed }: { kind: "morning" | "evening"; title: string; index: number; total: number; completed: number }) {
  const span = kind === "morning" ? "Fajr to sunrise" : "‘Asr to Maghrib";
  return <header className="na-head">
    <div className="nl-top"><Link to="/app" className="nl-circle" aria-label="Back to Home"><ChevronLeft/></Link></div>
    <h1 className="nl-title">{title}</h1>
    <p className="nl-subtitle" aria-label={`${span}. Dhikr ${index + 1} of ${total}, ${completed} completed`}>{span} · {index + 1} of {total}</p>
  </header>;
}
