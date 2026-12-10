import { useEffect, useState } from "react";
import "./home-sky.css";

/**
 * Background for the new home screen: a soft pale-blue sky with a faint glow (pure CSS) and two
 * layers of thin clouds drifting slowly at different speeds. Render it once behind the home content:
 * <HomeSky />. It covers the screen and ignores taps. Clouds stop while the app is in the
 * background and stay still for people with "Reduce Motion" on.
 */
export function HomeSky() {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const update = () => setPaused(document.visibilityState === "hidden");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return (
    <div className={`home-sky${paused ? " is-paused" : ""}`} aria-hidden="true">
      <div className="home-sky-clouds">
        <div className="home-sky-layer home-sky-a" />
        <div className="home-sky-layer home-sky-b" />
      </div>
    </div>
  );
}
