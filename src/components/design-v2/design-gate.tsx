import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { HOME_DEMO_KEY, demoPreference, saveDemoPreference } from "./home-demo";

const KEY = "design_v2";
const EVENT = "design-v2-change";
export function readDesignV2() {
  try { return window.localStorage.getItem(KEY) === "1"; } catch { return false; }
}
function writeDesignV2(enabled: boolean) {
  try {
    window.localStorage.setItem(KEY, enabled ? "1" : "0");
    window.dispatchEvent(new Event(EVENT));
    return enabled;
  } catch { return false; }
}
export function toggleDesignV2() { return writeDesignV2(!readDesignV2()); }
export function setHomeDemo(enabled: boolean) {
  try {
    if (saveDemoPreference(window.localStorage, enabled)) window.dispatchEvent(new Event("home-demo-change"));
  } catch { /* device storage unavailable */ }
}
export function useDesignV2() {
  const [enabled, setEnabled] = useState(false);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const sync = () => { setEnabled(readDesignV2()); setChecked(true); };
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return { enabled, checked };
}
/** Global opt-in observes the raw URL on any page, never a deployment default. */
export function DesignPreviewLink() {
  const search = useRouterState({ select: (s) => s.location.searchStr });
  useEffect(() => {
    if (new URLSearchParams(search).get("design") === "preview") writeDesignV2(true);
    const demo = demoPreference(search);
    if (demo !== null) setHomeDemo(demo);
  }, [search]);
  return null;
}
export function useHomeDemo() {
  // read at once on the client, so Home never paints the real numbers for a frame and then swaps them
  const [enabled, setEnabled] = useState(() => { try { return typeof window !== "undefined" && window.localStorage.getItem(HOME_DEMO_KEY) === "1"; } catch { return false; } });
  useEffect(() => {
    const sync = () => {
      try { setEnabled(window.localStorage.getItem(HOME_DEMO_KEY) === "1"); } catch { setEnabled(false); }
    };
    sync();
    window.addEventListener("home-demo-change", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("home-demo-change", sync); window.removeEventListener("storage", sync); };
  }, []);
  return enabled;
}
