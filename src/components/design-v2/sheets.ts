/** One sheet behaviour for the whole new design (see sheets.css):
 *  every bottom sheet slides up on the same iOS spring, has the same grabber, and can be swiped
 *  down to close: from its top 64pt always, or from anywhere once its list is scrolled to the top.
 *  Closing goes through Escape, so each sheet's own Radix close logic runs unchanged. */
import "./sheets.css";

export const SHEET_SELECTOR = ".dv-sheet, .dv-goto, .dl-sheet, .rp-sheet, .qh-sheet";
const TOP_ZONE = 64;
const CLOSE_DISTANCE = 110;
const CLOSE_VELOCITY = 0.55; // px per ms

/** The nearest scrolling box between the touch and the sheet (or the sheet itself). */
function scroller(from: Element | null, sheet: HTMLElement): HTMLElement {
  for (let el = from as HTMLElement | null; el && el !== sheet.parentElement; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el;
    if (el === sheet) break;
  }
  return sheet;
}

let installed = false;
export function installSheetDrag() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  let drag: { sheet: HTMLElement; y0: number; x0: number; t0: number; dy: number; engaged: boolean; allowed: boolean; lastY: number; lastT: number; v: number } | null = null;

  const begin = (target: EventTarget | null, x: number, y: number) => {
    const sheet = (target as Element | null)?.closest?.<HTMLElement>(SHEET_SELECTOR);
    if (!sheet || sheet.getAttribute("data-state") !== "open") return;
    if ((target as Element).closest("input, textarea, select, [contenteditable], [role=slider], input[type=range]")) return;
    const top = sheet.getBoundingClientRect().top;
    const inTop = y - top <= TOP_ZONE;
    const s = scroller(target as Element, sheet);
    drag = { sheet, y0: y, x0: x, t0: performance.now(), dy: 0, engaged: false, allowed: inTop || s.scrollTop <= 0, lastY: y, lastT: performance.now(), v: 0 };
  };
  const move = (x: number, y: number, prevent: () => void) => {
    if (!drag || !drag.allowed) return;
    const dy = y - drag.y0, dx = x - drag.x0;
    if (!drag.engaged) {
      if (Math.abs(dy) < 6) return;
      if (dy < 0 || Math.abs(dx) > Math.abs(dy)) { drag = null; return; }
      drag.engaged = true;
      drag.sheet.classList.add("is-dragging");
    }
    prevent();
    const now = performance.now();
    drag.v = (y - drag.lastY) / Math.max(1, now - drag.lastT);
    drag.lastY = y; drag.lastT = now;
    drag.dy = Math.max(0, dy);
    drag.sheet.style.setProperty("--hs-drag", `${drag.dy}px`);
  };
  const end = () => {
    const d = drag; drag = null;
    if (!d?.engaged) return;
    d.sheet.classList.remove("is-dragging");
    if (d.dy > CLOSE_DISTANCE || d.v > CLOSE_VELOCITY) {
      d.sheet.classList.add("is-flung");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    } else {
      d.sheet.style.setProperty("--hs-drag", "0px");
    }
  };

  // Touch: a non-passive move listener so an engaged drag can stop the list from scrolling.
  document.addEventListener("touchstart", e => { const t = e.touches[0]; if (e.touches.length === 1 && t) begin(e.target, t.clientX, t.clientY); }, { passive: true, capture: true });
  document.addEventListener("touchmove", e => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY, () => e.preventDefault()); }, { passive: false, capture: true });
  document.addEventListener("touchend", end, { capture: true });
  document.addEventListener("touchcancel", end, { capture: true });
  // Mouse (desktop preview)
  document.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0) begin(e.target, e.clientX, e.clientY); }, true);
  document.addEventListener("pointermove", e => { if (e.pointerType === "mouse") move(e.clientX, e.clientY, () => e.preventDefault()); }, true);
  document.addEventListener("pointerup", e => { if (e.pointerType === "mouse") end(); }, true);
}

installSheetDrag();
