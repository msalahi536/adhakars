/** A calm tick under the finger for every link in the new design (More tiles, hub rows, library topics...),
 *  so moving around the app feels physical without being buzzy. Buttons with their own haptic (the dock,
 *  counters, the mic) are left to themselves; `data-no-tick` opts any element out. */
import { triggerTick } from "@/lib/theme";

let installed = false;
export function installTapTicks() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", e => {
    if (!document.documentElement.classList.contains("dv-dark")) return;
    const el = (e.target as Element | null)?.closest?.("a[href], [data-tick]");
    if (!el || el.closest("[data-no-tick], .nh-dock")) return;
    void triggerTick();
  }, true);
}
installTapTicks();
