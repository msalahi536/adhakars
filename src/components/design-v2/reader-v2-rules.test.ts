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
  test("unknown theme falls back to paper", () => { expect(dvMushafTheme("x")).toBe("paper"); expect(dvMushafTheme("night")).toBe("night"); });
  test("smooth is the default style and only printed opts out", () => {
    expect(dvMushafStyle(null)).toBe("smooth");
    expect(dvMushafStyle("nonsense")).toBe("smooth");
    expect(dvMushafStyle("printed")).toBe("printed");
    expect(DV_SMOOTH_INK).toEqual({ paper: "#1F1A12", white: "#111827", night: "#ECE6D8" });
  });
});
