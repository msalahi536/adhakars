import { expect, test } from "bun:test";
import { demoPreference, saveDemoPreference, DEMO_TAJWEED, DEMO_READING, DEMO_HIFZ, DEMO_ADHKAR, hifzCaption, historyBarHeight } from "./home-demo";

test("switching demo writes only the demo flag", () => {
  const store = new Map([["quran-v2:recent", "real history"], ["hifz_state_v1", "real progress"]]);
  const storage = { setItem: (key: string, value: string) => { store.set(key, value); } };
  expect(saveDemoPreference(storage, true)).toBe(true);
  expect(store.get("home_demo")).toBe("1");
  expect(saveDemoPreference(storage, false)).toBe(true);
  expect(store.get("home_demo")).toBe("0");
  expect(store.get("quran-v2:recent")).toBe("real history");
  expect(store.get("hifz_state_v1")).toBe("real progress");
  expect(store.size).toBe(3);
});

test("only explicit demo values change the device preference", () => {
  expect(demoPreference("?design=preview&demo=1")).toBe(true);
  expect(demoPreference("?design=preview&demo=0")).toBe(false);
  expect(demoPreference("?design=preview")).toBeNull();
  expect(demoPreference("?demo=yes")).toBeNull();
});
test("demo fixtures match the requested average user", () => {
  expect(DEMO_TAJWEED.accuracy).toBe(94);
  expect(DEMO_TAJWEED.verses).toBe(14);
  expect(DEMO_TAJWEED.rules).toEqual({ madd: 92, ghunnah: 94, makhraj: 96, qalqalah: 95, waqf: 98 });
  expect(DEMO_READING).toMatchObject({ name: "Al-Mulk", ayah: 12, percent: 40 });
  expect(DEMO_HIFZ).toMatchObject({ duePages: 2, streak: 12, lastDays: [2,3,4,6,4] });
  expect(DEMO_ADHKAR).toMatchObject({ title: "Evening Adhkar", done: 12, total: 25, hint: "Before Maghrib" });
});
test("no zero-day streak is displayed", () => {
  expect(hifzCaption(0)).toBe("due today");
  expect(hifzCaption(12)).toBe("due today · 12-day streak");
});
test("empty history still renders tall-enough bars", () => {
  expect(historyBarHeight(0, 1)).toBe(14);
  expect(historyBarHeight(6, 6)).toBe(60);
});