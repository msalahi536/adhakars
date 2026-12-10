import { useEffect, useState } from "react";
import "./home-sky.css";

export type SkyTone = "home" | "quran";

/**
 * Background for the new design: a soft pale-blue sky with a faint glow (pure CSS) and two
 * layers of thin clouds drifting slowly. Render it once behind the page: <HomeSky />.
 * tone="quran" eases the sky a little bluer over ~1.6 s (calm, not obvious); switching tones
 * cross-fades. Clouds stop while the app is hidden and stay still with "Reduce Motion".
 */
export function HomeSky({ tone = "home" }: { tone?: SkyTone }) {
  const [paused, setPaused] = useState(false);
  const [shown, setShown] = useState<SkyTone>("home");
  useEffect(() => {
    const update = () => setPaused(document.visibilityState === "hidden");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  // next frame, so a freshly mounted Quran page still fades from the home sky into blue
  useEffect(() => { const id = requestAnimationFrame(() => setShown(tone)); return () => cancelAnimationFrame(id); }, [tone]);
  return (
    <div className={`home-sky${paused ? " is-paused" : ""}`} aria-hidden="true">
      <div className={`home-sky-tint${shown === "quran" ? " is-on" : ""}`} />
      <div className="home-sky-clouds">
        <div className="home-sky-layer home-sky-a" />
        <div className="home-sky-layer home-sky-b" />
      </div>
    </div>
  );
}
