/** New-design mushaf fitting (DOM only, no React).
 *
 *  Smooth (KFGQPC Uthmanic Hafs, `text_qpc_hafs`): one font size for every page, from the text width.
 *  Measured over the whole mushaf, a line at size 1 is 14–20em wide (median 16.3em) with normal
 *  spaces; at width/19 about 93% of lines fit. Every full line is justified (flush on both sides
 *  like a printed page) and keeps at least 0.18em extra in each word gap, so a long line shrinks
 *  (up to 14%) rather than looking crammed beside its neighbours; past that it tightens its
 *  spaces (to 0.14em from 0.22em) and only then shrinks more. A surah's last line stays centred.
 *
 *  Printed (QPC V2 page fonts): the page font is drawn so every full line has the same width,
 *  so one size per page is fitted to its widest line.
 *
 *  Opening pages (1–2) use a larger size, like the printed mushaf's decorated opening. */
export const DV_SMOOTH_EM = 19;
const MAX_TIGHTEN_EM = 0.08;
const MIN_EXTRA_EM = 0.18;

const extent = (l: HTMLElement) => {
  const kids = [...l.querySelectorAll<HTMLElement>(".q2-word,.q2-marker,.dv-ayah-mark,.q2-opening-marker")];
  if (!kids.length) return 0;
  const boxes = kids.map((c) => c.getBoundingClientRect());
  return Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left));
};

/** --dv-pitch is a calc(); a probe resolves it to px. */
function resolvedPitch(el: HTMLElement) {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;height:var(--dv-pitch);width:0";
  el.appendChild(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h;
}

/** The size every Smooth page uses for a text width (px), capped by the line pitch. */
export function dvSmoothSize(width: number, pitch: number) {
  return Math.min(width / DV_SMOOTH_EM, pitch * 0.62);
}

export function fitDvPage(el: HTMLElement, smooth: boolean, opening: boolean) {
  const lines = [...el.querySelectorAll<HTMLElement>(".q2-line")];
  if (!lines.length) return;
  const width = lines[0]!.clientWidth;
  if (!width) return;
  const pitch = resolvedPitch(el) || width / 9;
  el.toggleAttribute("data-dv-fitting", true);
  for (const l of lines) { l.style.removeProperty("--q2-glyph-size"); l.style.removeProperty("word-spacing"); }
  let size: number;
  const base = smooth ? dvSmoothSize(width, pitch) : 40;
  el.style.setProperty("--q2-glyph-size", `${base}px`);
  if (smooth && !opening) size = base;
  else {
    // printed pages and the opening pages: the widest line sets the size (the opening's short
    // centred lines fill 88% of the width, like the decorated first pages of the printed mushaf)
    const widest = Math.max(...lines.map(extent));
    const target = opening ? width * 0.88 : width;
    size = Math.min(widest ? (base * target) / widest : base, pitch * (opening ? 0.8 : 0.66));
    el.style.setProperty("--q2-glyph-size", `${size}px`);
  }
  for (const l of lines) {
    let natural = extent(l);
    const inner = l.clientWidth;
    const gaps = l.querySelectorAll(".q2-word,.dv-ayah-mark").length - 1;
    // every justified line keeps word gaps of at least the normal space + MIN_EXTRA_EM, so a long
    // line shrinks (up to 14%) instead of looking crammed beside its neighbours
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
        l.style.setProperty("--q2-glyph-size", `${(size * own * inner) / natural * 0.995}px`);
        natural = inner;
      }
    }
    if (natural > inner + 0.5) {
      l.style.setProperty("--q2-glyph-size", `${(size * inner) / natural * 0.995}px`);
      natural = inner;
    }
    // a surah's last line (and any clearly short line) stays centred; every other line is justified
    l.toggleAttribute("data-dv-short", opening || natural < inner * 0.55 || (l.hasAttribute("data-dv-surah-end") && natural < inner * 0.9));
  }
  el.toggleAttribute("data-dv-fitting", false);
}
