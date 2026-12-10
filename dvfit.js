(() => {
  var __defProp = Object.defineProperty;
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

  // src/components/quran-v2/dv-fit.ts
  var exports_dv_fit = {};
  __export(exports_dv_fit, {
    DV_SMOOTH_EM: () => DV_SMOOTH_EM,
    dvSmoothSize: () => dvSmoothSize,
    fitDvPage: () => fitDvPage
  });
  var DV_SMOOTH_EM = 19;
  var MAX_TIGHTEN_EM = 0.08;
  var MIN_EXTRA_EM = 0.18;
  var extent = (l) => {
    const kids = [...l.querySelectorAll(".q2-word,.q2-marker,.dv-ayah-mark,.q2-opening-marker")];
    if (!kids.length)
      return 0;
    const boxes = kids.map((c) => c.getBoundingClientRect());
    return Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left));
  };
  function resolvedPitch(el) {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;height:var(--dv-pitch);width:0";
    el.appendChild(probe);
    const h = probe.getBoundingClientRect().height;
    probe.remove();
    return h;
  }
  function dvSmoothSize(width, pitch) {
    return Math.min(width / DV_SMOOTH_EM, pitch * 0.62);
  }
  function fitDvPage(el, smooth, opening) {
    const lines = [...el.querySelectorAll(".q2-line")];
    if (!lines.length)
      return;
    const width = lines[0].clientWidth;
    if (!width)
      return;
    const pitch = resolvedPitch(el) || width / 9;
    el.toggleAttribute("data-dv-fitting", true);
    for (const l of lines) {
      l.style.removeProperty("--q2-glyph-size");
      l.style.removeProperty("word-spacing");
    }
    let size;
    const base = smooth ? dvSmoothSize(width, pitch) : 40;
    el.style.setProperty("--q2-glyph-size", `${base}px`);
    if (smooth && !opening)
      size = base;
    else {
      const widest = Math.max(...lines.map(extent));
      const target = opening ? width * 0.88 : width;
      size = Math.min(widest ? base * target / widest : base, pitch * (opening ? 0.8 : 0.66));
      el.style.setProperty("--q2-glyph-size", `${size}px`);
    }
    for (const l of lines) {
      let natural = extent(l);
      const inner = l.clientWidth;
      const gaps = l.querySelectorAll(".q2-word,.dv-ayah-mark").length - 1;
      const room = inner - Math.max(0, gaps) * MIN_EXTRA_EM * size;
      if (smooth && natural > room + 0.5 && !opening) {
        const own = Math.max(0.86, room / natural);
        l.style.setProperty("--q2-glyph-size", `${size * own}px`);
        natural = extent(l);
        if (natural > inner + 0.5 && gaps > 0) {
          const tighten = Math.min(MAX_TIGHTEN_EM, (natural - inner) / gaps / (size * own) + 0.005);
          l.style.setProperty("word-spacing", `${-tighten}em`);
          natural = extent(l);
        }
        if (natural > inner + 0.5) {
          l.style.setProperty("--q2-glyph-size", `${size * own * inner / natural * 0.995}px`);
          natural = inner;
        }
      }
      if (natural > inner + 0.5) {
        l.style.setProperty("--q2-glyph-size", `${size * inner / natural * 0.995}px`);
        natural = inner;
      }
      l.toggleAttribute("data-dv-short", opening || natural < inner * 0.55 || l.hasAttribute("data-dv-surah-end") && natural < inner * 0.9);
    }
    el.toggleAttribute("data-dv-fitting", false);
  }

  // ../../../tmp/claude-0/-home-claude/e4b43b5b-17ee-5254-afa0-ec5e907ee488/scratchpad/labsrc/entry.ts
  window.dvfit = exports_dv_fit;
})();
