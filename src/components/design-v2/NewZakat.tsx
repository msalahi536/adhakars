/* New-design (dark) frame for the Zakat Calculator, from the owner's mockups: round back button, big title,
   the chosen school as a quiet settings chip, and a first-visit intro with a line-art scale. The calculator
   itself (src/components/zakat) is unchanged; zakat-v2.css gives it the dark tokens. */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, Settings2 } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { triggerHaptic } from "@/lib/theme";
import "./library.css";
import "./zakat-v2.css";

export function ZakatShell({ school, openSettings, children }: { school?: string; openSettings: () => void; children: ReactNode }) {
  return <><HomeSky tone="quran"/><main className="new-library zk2-page" data-testid="new-zakat">
    <div className="nl-top">
      <Link to="/app/more" className="nl-circle" aria-label="Back to More"><ChevronLeft/></Link>
      {school && <button type="button" className="nl-circle" aria-label="Zakat settings" onClick={openSettings}><Settings2/></button>}
    </div>
    <h1 className="nl-title">Zakat Calculator</h1>
    {school && <p className="nl-subtitle">{school}</p>}
    <div className="zk2-body">{children}</div>
  </main></>;
}

function ScaleArt() {
  return <svg className="zk2-art" viewBox="0 0 220 180" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M110 24v128"/><circle cx="110" cy="20" r="5"/><path d="M84 152h52M74 160h72"/>
    <path d="M42 44l68-10 68 10"/><circle cx="110" cy="38" r="3.5"/>
    <path d="M42 44 22 100M42 44l20 56"/><path d="M178 44l-20 56M178 44l20 56"/>
    <path d="M18 100h48c0 13-11 22-24 22s-24-9-24-22z"/><path d="M154 100h48c0 13-11 22-24 22s-24-9-24-22z"/>
  </svg>;
}

export function ZakatIntro({ start }: { start: () => void }) {
  return <section className="zk2-intro">
    <p className="zk2-lead">Work out what you owe in a few minutes, following the scholar you trust.</p>
    <ScaleArt/>
    <button type="button" className="zk2-btn" onClick={() => { void triggerHaptic("light"); start(); }}>Start</button>
    <p className="zk2-foot">Takes 3 to 5 minutes. Everything you enter stays on this device.</p>
  </section>;
}
