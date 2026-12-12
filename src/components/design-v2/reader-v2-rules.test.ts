import { describe, expect, test } from "bun:test";
import { ayatRangeLabel, DV_SMOOTH_INK, dvMushafStyle, dvMushafTheme, judgedAyat, sessionAccuracy } from "./reader-v2-rules";
const w = (key: string, status: string) => ({ key, status });
describe("new reader rules", () => {
  test("accuracy ignores unsure words and hides under 5 judged", () => {
    expect(sessionAccuracy([w("1:1:1", "correct"), w("1:1:2", "unsure"), w("1:1:3", "wrong")])).toBeNull();
    const words = [...Array(15)].map((_, i) => w(`67:1:${i}`, "correct")).concat([w("67:2:1", "wrong"), w("67:2:2", "unsure"), w("67:2:3", "pending")]);
    expect(sessionAccuracy(words)).toBe(94);
  });
  test("ayah range follows recitation order", () => {
    const ayat = judgedAyat([w("67:1:1", "correct"), w("67:12:1", "wrong"), w("67:13:1", "pending")]);
    expect(ayatRangeLabel(ayat)).toBe("1–12");
  });
  test("no saved theme means Night; a saved Paper or White is kept", () => { expect(dvMushafTheme(null)).toBe("night"); expect(dvMushafTheme("x")).toBe("night"); expect(dvMushafTheme("paper")).toBe("paper"); expect(dvMushafTheme("white")).toBe("white"); });
  test("smooth is the default style and only printed opts out", () => {
    expect(dvMushafStyle(null)).toBe("smooth");
    expect(dvMushafStyle("nonsense")).toBe("smooth");
    expect(dvMushafStyle("printed")).toBe("printed");
    expect(dvMushafStyle("indopak")).toBe("indopak");
    expect(DV_SMOOTH_INK).toEqual({ paper: "#1F1A12", white: "#111827", night: "#E8EDF1" });
  });
});

import { withTajweedDefault } from "./reader-v2-rules";
test("tajweed colours follow the level until the reader chooses", () => {
  const base = { tajweed: false, level: "standard" };
  expect(withTajweedDefault(base).tajweed).toBe(false);
  expect(withTajweedDefault(base, { level: "beginner" }).tajweed).toBe(false);
  const strict = withTajweedDefault(base, { level: "strict" });
  expect(strict.tajweed).toBe(true);
  const off = withTajweedDefault(strict, { tajweed: false });
  expect(off.tajweedChosen).toBe(true);
  expect(withTajweedDefault(off, { level: "strict" }).tajweed).toBe(false);
  expect(withTajweedDefault(withTajweedDefault(base, { tajweed: true }), { level: "beginner" }).tajweed).toBe(true);
});
