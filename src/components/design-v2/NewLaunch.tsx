/* New-design launch screen: the husn logo on navy while the app gets ready, the dot in the "u" softly
   breathing. Once ready (and after a short minimum so it never flashes), the dot settles with a glow and the
   whole screen fades away. The native splash should be this same logo on the same navy so the hand-off is seamless. */
import { useEffect, useState } from "react";
import { HusnLogo } from "./HusnLogo";
import "./onboarding.css";

const MIN_MS = 900;
const LEAVE_MS = 650;

export function NewLaunch({ ready }: { ready: boolean }) {
  const [start] = useState(() => (typeof performance !== "undefined" ? performance.now() : 0));
  const [phase, setPhase] = useState<"in" | "leaving" | "gone">("in");
  const [fonts, setFonts] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => { if (alive) setFonts(true); };
    const t = window.setTimeout(done, 2500); // never wait forever
    void (document.fonts?.ready ?? Promise.resolve()).then(done, done);
    return () => { alive = false; window.clearTimeout(t); };
  }, []);
  useEffect(() => {
    if (!ready || !fonts) return;
    const wait = Math.max(0, MIN_MS - (performance.now() - start));
    const t1 = window.setTimeout(() => setPhase("leaving"), wait);
    const t2 = window.setTimeout(() => setPhase("gone"), wait + LEAVE_MS);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [ready, fonts, start]);
  if (phase === "gone") return null;
  return <div className={`hlaunch${phase === "leaving" ? " is-leaving" : ""}`} aria-hidden={phase === "leaving"} role="status" aria-label="Loading Husn">
    <HusnLogo className="hlaunch-logo"/>
    <span className="hlaunch-dots" aria-hidden="true"><i/><i/><i/></span>
  </div>;
}
