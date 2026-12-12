import { expect, test } from "bun:test";
import { ACTIVE_SLOT, INACTIVE_SLOT, DOCK_TABS, dockTab, dockOffset } from "./dock-rules";

test("each destination owns its selected tab, including trailing-slash deep links", () => {
  DOCK_TABS.forEach((tab, index) => {
    expect(dockTab(tab.to)).toBe(index);
    expect(dockTab(`${tab.to}/`)).toBe(index);
  });
  expect(dockTab("/app/settings")).toBe(3); // settings sits under More
});
test("the active slot is 87px and the others evenly fill the same bar without overlap", () => {
  expect(ACTIVE_SLOT).toBe(87);
  expect(ACTIVE_SLOT + INACTIVE_SLOT * 3 + 10).toBe(279);
  DOCK_TABS.forEach((_, active) => {
    let offset = 0;
    DOCK_TABS.forEach((__, index) => {
      if (index === active) expect(dockOffset(active)).toBeCloseTo(offset);
      offset += index === active ? ACTIVE_SLOT : INACTIVE_SLOT;
    });
    expect(offset).toBeCloseTo(269);
  });
});test("the Hadith and Tafsir libraries keep the dock with More selected", () => {
  expect(dockTab("/app/hadith")).toBe(3);
  expect(dockTab("/app/tafsir/")).toBe(3);
  expect(dockTab("/app/duas")).toBe(3);
  expect(dockTab("/app/qibla")).toBe(3);
  expect(dockTab("/app/tasbih")).toBe(3);
  expect(dockTab("/app/period")).toBe(3);
  expect(dockTab("/app/ruqyah")).toBe(3);
  expect(dockTab("/app/hajj")).toBe(3);
  expect(dockTab("/app/fasting")).toBe(3);
  expect(dockTab("/app/morning")).toBe(0);
  expect(dockTab("/app/evening")).toBe(0);
  expect(dockTab("/app/sleep")).toBe(3);
});
