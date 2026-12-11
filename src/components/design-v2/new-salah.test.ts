import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { NewSalah, type NewSalahProps } from "./NewSalah";
import { DEFAULT_PRAYER_SETTINGS } from "@/lib/prayer-times";
// Router links require a router, so test the alert/row presentation through a real router provider.
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
const base: NewSalahProps = {
  settings: DEFAULT_PRAYER_SETTINGS, slots: [], nextSalah: null, now: new Date("2026-12-10T20:00:00Z"), countdown: "02:24:36", loading: false, dismissed: false, adhanError: null,
  prayerLabel: "Fajr", progress: { done: 0, total: 9 }, clockNotice: null, locationSetup: null, month: null,
  onLocation() {}, onAdhkar() {}, onAdhanSettings() {}, onMuteNext() {}, onPrayerEnabled() {},
};
async function html(patch: Partial<NewSalahProps>) {
  const route = createRootRoute({ component: () => createElement(NewSalah, { ...base, ...patch }) });
  const router = createRouter({ routeTree: route, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load();
  return renderToStaticMarkup(createElement(RouterProvider, { router }));
}
test("missing location never invents actual prayer times", async () => {
  const rendered = await html({});
  expect(rendered).toContain("Sample countdown");
  expect(rendered).toContain("Sunrise --:--");
  expect(rendered).not.toContain("5:19 PM");
});
test("denied notification permission remains visible beside the prayer controls", async () => {
  const rendered = await html({ adhanError: "Enable notifications in your phone settings to receive adhan alerts." });
  expect(rendered).toContain('role="alert"');
  expect(rendered).toContain("Enable notifications in your phone settings");
});
