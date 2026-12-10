import { expect, test } from "bun:test";
import type { CheckResult, WordStatus } from "@/lib/hifz-ai";
import { sheikhPlan, turnMistakes, turnState } from "./sheikh-rules";

const result = (statuses: WordStatus[], reachedIndex: number): CheckResult => ({
  words: statuses.map((status, i) => ({ key: `1:2:${i + 1}`, text: "w", expected: "w", heard: "", status })),
  extras: [], reachedIndex, startIndex: 0, startKey: "1:2:1",
});

test("take turns: the sheikh starts and you recite every other ayah", () => {
  expect(sheikhPlan(["1:1", "1:2", "1:3"], "turns").map((t) => `${t.who} ${t.key}`)).toEqual(["sheikh 1:1", "you 1:2", "sheikh 1:3"]);
  expect(sheikhPlan(["1:1", "1:2"], "turns", true).map((t) => t.who)).toEqual(["you", "sheikh"]);
});

test("repeat after: every ayah is heard, then said back", () => {
  expect(sheikhPlan(["1:1", "1:2"], "repeat").map((t) => `${t.who} ${t.key}`)).toEqual(["sheikh 1:1", "you 1:1", "sheikh 1:2", "you 1:2"]);
});

test("the turn waits while nothing is said, then pauses if the student has gone quiet for long", () => {
  expect(turnState(null, 0, 3000, 3000, 5000)).toBe("waiting");
  expect(turnState(null, 0, 16000, 16000, 5000)).toBe("silent");
});

test("the turn ends a moment after the last word, not in the middle of the ayah", () => {
  const middle = result(["correct", "in_progress", "pending"], 1);
  expect(turnState(middle, 10, 1500, 4000, 5000)).toBe("reciting");
  const end = result(["correct", "correct", "in_progress"], 2);
  expect(turnState(end, 20, 500, 4000, 5000)).toBe("reciting");
  expect(turnState(end, 20, 1300, 4500, 5000)).toBe("done");
});

test("stopping partway still ends the turn, after a longer pause", () => {
  const partway = result(["correct", "pending", "pending"], 0);
  expect(turnState(partway, 5, 4100, 6000, 5000)).toBe("done");
});

test("mistakes are wrong or missed words; unsure words never count", () => {
  expect(turnMistakes(result(["correct", "wrong", "unsure", "skipped"], 3))).toEqual(["1:2:2", "1:2:4"]);
  expect(turnMistakes(result(["correct", "unsure"], 1))).toEqual([]);
});
