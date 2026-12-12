import { expect, test } from "bun:test";
import { classCodesOf, newClassCode, normalizeCode, studentSummary, validCode } from "./classes";

test("codes are 6 readable characters", () => {
  const c = newClassCode();
  expect(validCode(c)).toBe(true);
  expect(normalizeCode(" ab-c 12z9 ")).toBe("ABC12Z");
});
test("a student's backup names their classes and yields a summary only", () => {
  const data = {
    "husn:class:v1": JSON.stringify([{ code: "ABC234", name: "Hifz A", studentName: "Yusuf", joinedAt: 1 }]),
    hifz_state_v1: JSON.stringify({ pages: { 1: { memory: {} }, 2: { memory: {} }, 3: { stage: "learning" } } }),
    "husn:mistakes:v1": JSON.stringify({ words: { "2:255:3": { count: 3 }, "2:255:5": { count: 1 }, "1:2:1": { count: 1 } } }),
    lifetimeDhikr: JSON.stringify({ total: 900 }),
    "period:cycles": "[secret]",
  };
  expect(classCodesOf(data)).toEqual(["ABC234"]);
  const s = studentSummary(data, "ABC234", 5);
  expect(s).toMatchObject({ name: "Yusuf", pagesMemorized: 2, pagesLearning: 1, mistakes: 3, topMistakes: ["2:255", "1:2"], lifetimeDhikr: 900 });
  expect(JSON.stringify(s)).not.toContain("secret");
});
