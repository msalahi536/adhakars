import { test, expect } from "bun:test";

import { harakahIssue as hk } from "./checker";
test("a wrong vowel the model is sure of counts even when a later letter was heard differently (Laiba)", () => {
  // حَاسِدٍ said "حَاسَدُ" (as in her recording: the سَ clear, the د at the end barely heard)
  const said = (vowelOfSin: number) => Array.from("حَاسَدُ").map((c, i) => ({ c, p: i === 4 ? vowelOfSin : i >= 5 ? 0.3 : 0.99 }));
  expect(hk("حَاسِدِن", said(0.99), 0.6, true)).toBe("harakah");
  // the same, but the model unsure of that vowel: not judged
  expect(hk("حَاسِدِن", said(0.7), 0.6, true)).toBeUndefined();
});
