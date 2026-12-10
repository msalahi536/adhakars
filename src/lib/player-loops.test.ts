import { describe, expect, test } from "bun:test";
import { loopStep, nextAyahRepeat, type LoopConfig } from "./player-loops";

const T = [{ key: "1:1", from: 0, to: 5000 }, { key: "1:2", from: 5000, to: 9000 }, { key: "1:3", from: 9000, to: 12000 }, { key: "1:4", from: 12000, to: 15000 }];
const off: LoopConfig = { verse: null, ayahRepeat: 1, range: null };
const fresh = { verse: null, done: 0 };

describe("player loops", () => {
  test("nothing set: never seeks", () => {
    expect(loopStep(T, 4990, off, fresh).seek).toBeNull();
  });
  test("verse loop jumps back just before the ayah ends", () => {
    expect(loopStep(T, 8950, { ...off, verse: "1:2" }, fresh).seek).toBe(5000);
    expect(loopStep(T, 7000, { ...off, verse: "1:2" }, fresh).seek).toBeNull();
  });
  test("ayah repeat plays each ayah N times then moves on", () => {
    const cfg = { ...off, ayahRepeat: 3 };
    let r = loopStep(T, 6000, cfg, fresh); // into 1:2
    r = loopStep(T, 8960, cfg, r.mem); expect(r.seek).toBe(5000); // 2nd time
    r = loopStep(T, 6000, cfg, r.mem);
    r = loopStep(T, 8960, cfg, r.mem); expect(r.seek).toBe(5000); // 3rd time
    r = loopStep(T, 6000, cfg, r.mem);
    r = loopStep(T, 8960, cfg, r.mem); expect(r.seek).toBeNull();  // done, carries on
    r = loopStep(T, 9500, cfg, r.mem); expect(r.mem).toEqual({ verse: "1:3", done: 0 });
  });
  test("range returns to its first ayah after its last", () => {
    const cfg = { ...off, range: { from: "1:2", to: "1:3" } };
    expect(loopStep(T, 11960, cfg, fresh).seek).toBe(5000);
    expect(loopStep(T, 13000, cfg, fresh).seek).toBe(5000); // drifted past the range
    expect(loopStep(T, 6000, cfg, fresh).seek).toBeNull();
  });
  test("ayah repeat inside a range repeats before looping the range", () => {
    const cfg = { ...off, ayahRepeat: 2, range: { from: "1:2", to: "1:3" } };
    let r = loopStep(T, 9500, cfg, fresh);
    r = loopStep(T, 11960, cfg, r.mem); expect(r.seek).toBe(9000);
    r = loopStep(T, 9500, cfg, r.mem);
    r = loopStep(T, 11960, cfg, r.mem); expect(r.seek).toBe(5000);
  });
  test("when the audio ends on the last ayah, loops still apply", () => {
    expect(loopStep(T, 15000, { ...off, verse: "1:4" }, fresh, true).seek).toBe(12000);
    expect(loopStep(T, 15000, { ...off, range: { from: "1:3", to: "1:4" } }, fresh, true).seek).toBe(9000);
    expect(loopStep(T, 15000, off, fresh, true).seek).toBeNull();
  });
  test("repeat counts cycle 1 → 3 → 5 → 7 → 10 → 1", () => {
    expect([1, 3, 5, 7, 10].map(nextAyahRepeat)).toEqual([3, 5, 7, 10, 1]);
  });
});
