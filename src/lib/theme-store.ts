// Persistent theme store: seed, mode, section overrides, preset id, custom triplet.

import type { Mode, SectionKey, CustomOverrides } from "./theming";
import { PERSONAL_PRESET, readAppearance, resolveAppearance, pageForAppearance, normalizePalette, paletteTokens } from './custom-appearance';
import {
  applyTokens,
  deriveSectionSeed,
  sectionSeedFor,
  deriveTokens,
  clampSeed,
} from "./theming";

const K_MODE = "adhkar:mode";
const K_SEED = "adhkar:seed";
const K_PRESET = "adhkar:preset";
const K_LEGACY_OVERRIDES = "adhkar:section-overrides";
const K_CUSTOM = "adhkar:custom-triplet";

export type ModeSetting = "page" | "morning" | "evening";
export type VisualPhase = "morning" | "evening";

export const DEFAULT_SEED = "#70815d";
export const DEFAULT_PRESET_ID = "original";

export type Preset = { id: string; name: string; seed: string };

export const PRESETS: Preset[] = [
  { id: "original",  name: "Original",  seed: "#70815d" },
  { id: "rose",      name: "Rose",      seed: "#d47a8b" },
  { id: "lavender",  name: "Twilight",  seed: "#8a7bd0" },
  { id: "ocean",     name: "Ocean",     seed: "#4a9ab3" },
  { id: "emerald",   name: "Emerald",   seed: "#3f9d7a" },
  { id: "sand",      name: "Sand",      seed: "#b8925a" },
  { id: "midnight",  name: "Midnight",  seed: "#5b6ea8" },
  { id: "dark-red",  name: "Dark Red",  seed: "#8f3038" },
];

const readLS = (k: string): string | null => {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem(k); } catch { return null; }
};
const writeLS = (k: string, v: string) => {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(k, v); } catch {}
};
const removeLS = (k: string) => {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(k); } catch {}
};

export const getModeSetting = (): ModeSetting => {
  const value = readLS(K_MODE);
  if (value === "morning" || value === "evening") return value;
  return "page";
};
export const setModeSetting = (mode: ModeSetting) => writeLS(K_MODE, mode);

/** Resolve the artwork and palette phase for the whole app. */
export const resolveVisualPhase = (
  pathname = typeof window !== "undefined" ? window.location.pathname : "/app",
): VisualPhase => {
  const mode = getModeSetting();
  if (mode === "morning" || mode === "evening") return mode;
  if (pathname.startsWith("/app/sleep")) {
    return readLS("sleepMode") === "wake" ? "morning" : "evening";
  }
  return pathname.startsWith("/app/evening") ? "evening" : "morning";
};

export const getSeed = (): string => clampSeed(readLS(K_SEED) ?? DEFAULT_SEED);
export const setSeed = (hex: string) => writeLS(K_SEED, clampSeed(hex));

export const getPresetId = (): string => {
  const v = readLS(K_PRESET) ?? DEFAULT_PRESET_ID;
  // Removed presets fold back into the default preset.
  return v === "classic" || v === "sakura" || v === "custom" ? DEFAULT_PRESET_ID : v;
};
export const setPresetId = (id: string) => writeLS(K_PRESET, id);

export const getCustomTriplet = (): CustomOverrides => {
  const raw = readLS(K_CUSTOM);
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
};
export const setCustomTriplet = (t: CustomOverrides) => {
  writeLS(K_CUSTOM, JSON.stringify(t));
};
export const clearCustomTriplet = () => removeLS(K_CUSTOM);

export const resolveMode = (): Mode => {
  return resolveVisualPhase() === "evening" ? "dark" : "light";
};

export const sectionForRoute = (pathname: string): SectionKey => {
  if (pathname === "/app" || pathname === "/app/" || pathname.startsWith("/app/morning")) return "morning";
  if (pathname.startsWith("/app/evening")) return "evening";
  if (pathname.startsWith("/app/salah")) return "salah";
  if (pathname.startsWith("/app/tasbih")) return "tasbih";
  if (pathname.startsWith("/app/sleep")) return "sleep";
  if (pathname.startsWith("/app/wake")) return "wake";
  return "default";
};

const DV_ACCENT = "#8d9ea6";
const DV_GROUND = "#0d171f";
/** The derived palette nudges the accent's saturation; the new design wants the exact slate. */
const DV_EXACT: Record<string, string> = {
  "--accent": DV_ACCENT, "--primary": DV_ACCENT, "--nav-active": DV_ACCENT, "--ring-fill": DV_ACCENT,
  "--index-badge-bg": DV_ACCENT, "--dot-active": DV_ACCENT, "--translit": "#a9b7bf",
  "--btn-surface": "rgba(141, 158, 166, 0.18)", "--arrow-bg": "rgba(141, 158, 166, 0.18)", "--source-bg": "rgba(141, 158, 166, 0.18)",
  "--border": "rgba(141, 158, 166, 0.14)",
};

export const applyThemeForRoute = (pathname: string, sectionKey?: SectionKey) => {
  if (typeof document !== 'undefined') {
    const element = document.documentElement;
    const oldKeys = element.dataset.personalTokenKeys?.split(',') ?? [];
    oldKeys.forEach(key => element.style.removeProperty(key));
    delete element.dataset.personalTokenKeys;
  }
  const visualPhase = resolveVisualPhase(pathname);
  // The new design (design_v2 device flag) is dark only; it never changes the adhkar phase.
  const designDark = readLS("design_v2") === "1";
  const mode: Mode = designDark || visualPhase === "evening" ? "dark" : "light";
  if (typeof document !== "undefined") document.documentElement.classList.toggle("dv-dark", designDark);
  const base = getSeed();
  const section = sectionKey ?? sectionForRoute(pathname);
  const isCustom = getPresetId() === "custom";
  const triplet = isCustom ? getCustomTriplet() : {};

  const presetId = getPresetId();
  if (typeof document !== "undefined") {
    document.documentElement.dataset.section = section;
    document.documentElement.dataset.preset = presetId;
    document.documentElement.dataset.visualPhase = visualPhase;
  }
  const seed = sectionSeedFor(
    presetId,
    triplet.accent ?? base,
    visualPhase === "evening" ? "evening" : section,
  );

  // Custom overrides for background / accent are global; header is
  // per-section-derived unless overridden.
  // The Original preset gives each section its own established palette.
  const custom: CustomOverrides = {
    background: triplet.background,
    accent: presetId === DEFAULT_PRESET_ID ? seed : triplet.accent,
    header: triplet.header
      ? deriveSectionSeed(triplet.header, section)
      : undefined,
  };


  // The new design uses one slate accent (#8D9EA6) on the navy ground everywhere, so every classic
  // screen, popup and accent inside it matches instead of picking up a preset's green.
  const tokens = designDark
    ? { ...deriveTokens({ seed: DV_ACCENT, mode: "dark", custom: { background: DV_GROUND, accent: DV_ACCENT, header: DV_GROUND } }), ...DV_EXACT }
    : deriveTokens({ seed, mode, custom });
  applyTokens(tokens, mode);
  if (!designDark && presetId === PERSONAL_PRESET && pathname.startsWith('/app') && typeof document !== 'undefined') {
    const appearance = resolveAppearance(readAppearance(), visualPhase, pageForAppearance(pathname));
    const personal = paletteTokens(normalizePalette(appearance.colors ?? {}, visualPhase), visualPhase);
    document.documentElement.dataset.personalTokenKeys = Object.keys(personal).join(',');
    for (const [key, value] of Object.entries(personal)) document.documentElement.style.setProperty(key, value, 'important');
  }
};

export const resetTheme = () => {
  removeLS(K_MODE);
  removeLS(K_SEED);
  removeLS(K_PRESET);
  removeLS(K_LEGACY_OVERRIDES);
  removeLS(K_CUSTOM);
};

export const PRE_PAINT_SCRIPT = `(function(){try{
var p=location.pathname;
 var pref=localStorage.getItem('${K_MODE}');
 var phase=(pref==='morning'||pref==='evening')?pref:(p.indexOf('/app/evening')===0||(p.indexOf('/app/sleep')===0&&localStorage.getItem('sleepMode')!=='wake')?'evening':'morning');
var dv=localStorage.getItem('design_v2')==='1';
var mode=(dv||phase==='evening')?'dark':'light';
if(dv)document.documentElement.classList.add('dv-dark');
var section=(p==='/app'||p==='/app/')?'morning':(p.indexOf('/app/evening')===0?'evening':(p.indexOf('/app/salah')===0?'salah':(p.indexOf('/app/tasbih')===0?'tasbih':'default')));
document.documentElement.setAttribute('data-theme-mode',mode);
document.documentElement.setAttribute('data-theme', mode==='dark'?'dark':'dawn');
document.documentElement.setAttribute('data-visual-phase',phase);
document.documentElement.setAttribute('data-section',section);
document.documentElement.setAttribute('data-preset',localStorage.getItem('${K_PRESET}')||'original');
}catch(e){}})();`;
