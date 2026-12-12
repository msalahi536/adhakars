import { expect, test } from "bun:test";
import { stuckCandidate, withStuck, withoutDismissed } from "./reader-v2-rules";

const w = (key: string, status: string) => ({ key, status });

test("stuck is only mid-ayah", () => {
  expect(stuckCandidate([w("1:2:1", "correct"), w("1:2:2", "pending")])).toBe("1:2:2");
  expect(stuckCandidate([w("1:2:1", "correct"), w("1:2:2", "in_progress")])).toBe("1:2:2");
  expect(stuckCandidate([w("1:2:4", "correct"), w("1:3:1", "pending")])).toBeNull();
  expect(stuckCandidate([w("1:2:1", "pending")])).toBeNull();
});

test("a stuck word becomes a mistake; Not a mistake takes it back out", () => {
  const r = { words: [w("1:2:1", "correct"), w("1:2:2", "correct"), w("1:2:3", "pending")] };
  const s = withStuck(r, new Set(["1:2:2", "1:2:3"]));
  expect(s.words.map(x => x.status)).toEqual(["correct", "wrong", "pending"]);
  expect(withoutDismissed(s, new Set(["1:2:2"])).words[1]!.status).toBe("correct");
});

test("added-word rows are dismissed by their own id", () => {
  const r = { words: [w("1:2:1", "correct")], extras: [{ kind: "extra", atKey: "1:2:1" }] };
  expect(withoutDismissed(r, new Set(["1:2:1+"])).extras).toEqual([]);
});
