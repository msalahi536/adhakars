import { expect, test } from "bun:test";
import { dayMarks, pendingMilestone, reachedIds } from "./day-milestones";

test("marks keep going every 1,000 days", () => {
  expect(dayMarks(3500).slice(-3)).toEqual([1000, 2000, 3000]);
});
test("the biggest new milestone is shown, once", () => {
  expect(pendingMilestone(1000, 12, new Set())).toEqual({ kind: "days", value: 1000 });
  const seen = new Set(reachedIds(1000, 12));
  expect(pendingMilestone(1000, 12, seen)).toBeNull();
  expect(pendingMilestone(1000, 30, seen)).toEqual({ kind: "streak", value: 30 });
});
test("nothing before the first mark", () => {
  expect(pendingMilestone(3, 3, new Set())).toBeNull();
});
