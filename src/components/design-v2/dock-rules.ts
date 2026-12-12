export const DOCK_TABS = [
  { title: "Home", to: "/app" },
  { title: "Quran", to: "/app/quran" },
  { title: "Salah", to: "/app/salah" },
  { title: "More", to: "/app/more" },
] as const;
export const ACTIVE_SLOT = 87;
export const INACTIVE_SLOT = (279 - 10 - ACTIVE_SLOT) / 3;
/** Library pages opened from More keep the dock with More selected. */
const MORE_PAGES = ["/app/privacy", "/app/terms", "/app/licenses", "/app/acknowledgements", "/app/about", "/app/progress", "/app/more/zakat", "/app/settings", "/app/hifz", "/app/arabic", "/app/hadith", "/app/tafsir", "/app/duas", "/app/qibla", "/app/tasbih", "/app/period", "/app/ruqyah", "/app/hajj", "/app/fasting", "/app/sleep"];
export function dockTab(pathname: string): number | null {
  const path = pathname.replace(/\/$/, "");
  const index = DOCK_TABS.findIndex(tab => tab.to === path);
  if (index < 0 && MORE_PAGES.includes(path)) return 3;
  // a Hifz session runs in the Quran reader; the other Hifz tools stay under More
  if (index < 0 && path === "/app/hifz/recite") return 1;
  if (index < 0 && path.startsWith("/app/hifz/")) return 3;
  if (index < 0 && (path === "/app/morning" || path === "/app/evening")) return 0;
  return index < 0 ? null : index;
}
export function dockOffset(index: number) { return index * INACTIVE_SLOT; }