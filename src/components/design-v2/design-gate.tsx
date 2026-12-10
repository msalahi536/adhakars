import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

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
  }, [search]);
  return null;
}
