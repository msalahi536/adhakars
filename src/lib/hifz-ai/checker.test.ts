import { test, expect } from "bun:test";

import { harakahIssue as hk } from "./checker";
test("a wrong vowel the model is sure of counts even when a later letter was heard differently (Laiba)", () => {
  const sure = (s: string) => Array.from(s).map((c) => ({ c, p: 0.99 }));
  // حَاسِدٍ said "حَاسَدُ": the د/ن at the end heard unclearly, the سَ clear
  expect(hk("حَاسِدِن", sure("حَاسَدُ"), 0.6, true)).toBe("harakah");
  // the same, but the model unsure of that vowel: not judged
  const unsure = Array.from("حَاسَدُ").map((c, i) => ({ c, p: i === 4 ? 0.7 : 0.99 }));
  expect(hk("حَاسِدِن", unsure, 0.6, true)).toBeUndefined();
});
