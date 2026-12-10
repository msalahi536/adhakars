(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  function __accessProp(key) {
    return this[key];
  }
  var __toCommonJS = (from) => {
    var entry = (__moduleCache ??= new WeakMap).get(from), desc;
    if (entry)
      return entry;
    entry = __defProp({}, "__esModule", { value: true });
    if (from && typeof from === "object" || typeof from === "function") {
      for (var key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(entry, key))
          __defProp(entry, key, {
            get: __accessProp.bind(from, key),
            enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
          });
    }
    __moduleCache.set(from, entry);
    return entry;
  };
  var __moduleCache;
  var __returnValue = (v) => v;
  function __exportSetter(name, newValue) {
    this[name] = __returnValue.bind(null, newValue);
  }
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true,
        set: __exportSetter.bind(all, name)
      });
  };

  // src/components/design-v2/sheets.ts
  var exports_sheets = {};
  __export(exports_sheets, {
    SHEET_SELECTOR: () => SHEET_SELECTOR,
    installSheetDrag: () => installSheetDrag
  });
  var SHEET_SELECTOR = ".dv-sheet, .dv-goto, .dl-sheet, .rp-sheet, .qh-sheet";
  var TOP_ZONE = 64;
  var CLOSE_DISTANCE = 110;
  var CLOSE_VELOCITY = 0.55;
  function scroller(from, sheet) {
    for (let el = from;el && el !== sheet.parentElement; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY))
        return el;
      if (el === sheet)
        break;
    }
    return sheet;
  }
  var installed = false;
  function installSheetDrag() {
    if (installed || typeof document === "undefined")
      return;
    installed = true;
    let drag = null;
    const begin = (target, x, y) => {
      const sheet = target?.closest?.(SHEET_SELECTOR);
      if (!sheet || sheet.getAttribute("data-state") !== "open")
        return;
      if (target.closest("input, textarea, select, [contenteditable], [role=slider], input[type=range]"))
        return;
      const top = sheet.getBoundingClientRect().top;
      const inTop = y - top <= TOP_ZONE;
      const s = scroller(target, sheet);
      drag = { sheet, y0: y, x0: x, t0: performance.now(), dy: 0, engaged: false, allowed: inTop || s.scrollTop <= 0, lastY: y, lastT: performance.now(), v: 0 };
    };
    const move = (x, y, prevent) => {
      if (!drag || !drag.allowed)
        return;
      const dy = y - drag.y0, dx = x - drag.x0;
      if (!drag.engaged) {
        if (Math.abs(dy) < 6)
          return;
        if (dy < 0 || Math.abs(dx) > Math.abs(dy)) {
          drag = null;
          return;
        }
        drag.engaged = true;
        drag.sheet.classList.add("is-dragging");
      }
      prevent();
      const now = performance.now();
      drag.v = (y - drag.lastY) / Math.max(1, now - drag.lastT);
      drag.lastY = y;
      drag.lastT = now;
      drag.dy = Math.max(0, dy);
      drag.sheet.style.setProperty("--hs-drag", `${drag.dy}px`);
    };
    const end = () => {
      const d = drag;
      drag = null;
      if (!d?.engaged)
        return;
      d.sheet.classList.remove("is-dragging");
      if (d.dy > CLOSE_DISTANCE || d.v > CLOSE_VELOCITY) {
        d.sheet.classList.add("is-flung");
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
      } else {
        d.sheet.style.setProperty("--hs-drag", "0px");
      }
    };
    document.addEventListener("touchstart", (e) => {
      const t = e.touches[0];
      if (e.touches.length === 1 && t)
        begin(e.target, t.clientX, t.clientY);
    }, { passive: true, capture: true });
    document.addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      if (t)
        move(t.clientX, t.clientY, () => e.preventDefault());
    }, { passive: false, capture: true });
    document.addEventListener("touchend", end, { capture: true });
    document.addEventListener("touchcancel", end, { capture: true });
    document.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button === 0)
        begin(e.target, e.clientX, e.clientY);
    }, true);
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse")
        move(e.clientX, e.clientY, () => e.preventDefault());
    }, true);
    document.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse")
        end();
    }, true);
  }
  installSheetDrag();
})();
