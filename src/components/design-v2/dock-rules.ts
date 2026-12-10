export const DOCK_TABS = [
  { title: "Home", to: "/app" },
  { title: "Quran", to: "/app/quran" },
  { title: "Salah", to: "/app/salah" },
  { title: "More", to: "/app/more" },
] as const;
export const ACTIVE_SLOT = 87;
export const INACTIVE_SLOT = (279 - 10 - ACTIVE_SLOT) / 3;
export function dockTab(pathname: string): number | null {
  const path = pathname.replace(/\/$/, "");
  const index = DOCK_TABS.findIndex(tab => tab.to === path);
  return index < 0 ? null : index;
}
export function dockOffset(index: number) { return index * INACTIVE_SLOT; }