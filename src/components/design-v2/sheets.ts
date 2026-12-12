/** One sheet behaviour for the whole new design (see sheets.css):
 *  every bottom sheet slides up on the same iOS spring, has the same grabber, and can be swiped
 *  down to close: from its top 64pt always, or from anywhere once its list is scrolled to the top.
 *  Closing goes through Escape, so each sheet's own Radix close logic runs unchanged. */
import "./sheets.css";
import { triggerTick } from "@/lib/theme";

export const SHEET_SELECTOR = ".dv-sheet, .dv-goto, .dl-sheet, .rp-sheet, .qh-sheet";
/** Every other Radix popup in the app (classic or new): it gets the same grabber (sheets.css) and can be
 *  dragged down and flung away too. Vaul drawers drag themselves; `data-no-swipe` opts a popup out. */
export const POPUP_SELECTOR = '[role="dialog"][data-state="open"]:not([data-vaul-drawer]):not([data-no-swipe]):not(.dl-player), [data-swipe-close]';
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
  let drag: { sheet: HTMLElement; generic: string | null; y0: number; x0: number; t0: number; dy: number; engaged: boolean; allowed: boolean; lastY: number; lastT: number; v: number } | null = null;

  /* Generic popups keep whatever transform their own CSS gives them (centred dialogs, bottom sheets),
     so the drag is added on top of the transform they had when the finger went down. */
  const place = (el: HTMLElement, base: string, dy: number, ms = 0) => {
    el.style.setProperty("transition", ms ? `transform ${ms}ms cubic-bezier(0.32, 0.72, 0, 1), opacity ${ms}ms ease` : "none", "important");
    el.style.setProperty("animation", "none", "important");
    el.style.setProperty("transform", `${base === "none" ? "" : base} translateY(${dy}px)`.trim(), "important");
  };
  const release = (el: HTMLElement) => { ["transition", "animation", "transform", "opacity"].forEach(p => el.style.removeProperty(p)); };

  const begin = (target: EventTarget | null, x: number, y: number) => {
    const el = target as Element | null;
    let sheet = el?.closest?.<HTMLElement>(SHEET_SELECTOR) ?? null;
    let generic: string | null = null;
    if (!sheet) {
      sheet = el?.closest?.<HTMLElement>(POPUP_SELECTOR) ?? null;
      if (sheet) generic = getComputedStyle(sheet).transform;
    }
    if (!sheet || (sheet.getAttribute("data-state") !== "open" && !sheet.hasAttribute("data-swipe-close"))) return;
    if ((target as Element).closest("input, textarea, select, [contenteditable], [role=slider], input[type=range]")) return;
    const top = sheet.getBoundingClientRect().top;
    const inTop = y - top <= TOP_ZONE;
    const s = scroller(target as Element, sheet);
    drag = { sheet, generic, y0: y, x0: x, t0: performance.now(), dy: 0, engaged: false, allowed: inTop || s.scrollTop <= 0, lastY: y, lastT: performance.now(), v: 0 };
  };
  const move = (x: number, y: number, prevent: () => void) => {
    if (!drag || !drag.allowed) return;
    const dy = y - drag.y0, dx = x - drag.x0;
    if (!drag.engaged) {
      if (Math.abs(dy) < 6) return;
      if (dy < 0 || Math.abs(dx) > Math.abs(dy)) { drag = null; return; }
      drag.engaged = true;
      drag.sheet.classList.add("is-dragging");
      if (drag.generic !== null) drag.generic = getComputedStyle(drag.sheet).transform;
    }
    prevent();
    const now = performance.now();
    drag.v = (y - drag.lastY) / Math.max(1, now - drag.lastT);
    drag.lastY = y; drag.lastT = now;
    drag.dy = Math.max(0, dy);
    if (drag.generic !== null) place(drag.sheet, drag.generic, drag.dy);
    else drag.sheet.style.setProperty("--hs-drag", `${drag.dy}px`);
  };
  const end = () => {
    const d = drag; drag = null;
    if (!d?.engaged) return;
    d.sheet.classList.remove("is-dragging");
    if (d.generic !== null) {
      const el = d.sheet, base = d.generic;
      if (d.dy > CLOSE_DISTANCE || d.v > CLOSE_VELOCITY) {
        void triggerTick();
        place(el, base, window.innerHeight, 240);
        el.style.setProperty("opacity", "0", "important");
        setTimeout(() => {
          // custom popups (not Radix) close through their own "dv-swipe-close" listener
          if (el.hasAttribute("data-swipe-close")) el.dispatchEvent(new CustomEvent("dv-swipe-close", { bubbles: true }));
          else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
          // A popup that refuses Escape (it must be answered) springs back instead of hiding offscreen.
          setTimeout(() => { if (el.isConnected && (el.getAttribute("data-state") === "open" || el.hasAttribute("data-swipe-close"))) { el.style.removeProperty("opacity"); place(el, base, 0, 300); setTimeout(() => release(el), 320); } }, 120);
        }, 200);
      } else {
        place(el, base, 0, 300);
        setTimeout(() => { if (!el.classList.contains("is-dragging")) release(el); }, 320);
      }
      return;
    }
    if (d.dy > CLOSE_DISTANCE || d.v > CLOSE_VELOCITY) {
      void triggerTick();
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
