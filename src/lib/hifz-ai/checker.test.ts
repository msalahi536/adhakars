import { test, expect } from "bun:test";

import { harakahIssue as hk } from "./checker";
test("a wrong vowel the model is sure of counts even when a later letter was heard differently (Laiba)", () => {
  // حَاسِدٍ said "حَاسَدُ" (as in her recording: the سَ clear, the د at the end barely heard)
  const said = (vowelOfSin: number) => Array.from("حَاسَدُ").map((c, i) => ({ c, p: i === 4 ? vowelOfSin : i >= 5 ? 0.3 : 0.99 }));
  expect(hk("حَاسِدِن", said(0.99), 0.6, true)).toBe("harakah");
  // the same, but the model unsure of that vowel: not judged
  expect(hk("حَاسِدِن", said(0.7), 0.6, true)).toBeUndefined();
});

import { writtenTajweed } from "./checker";
test("tajweed slips the model writes as said (QDAT 5:109)", () => {
  const sure = (s: string) => Array.from(s).map((c) => ({ c, p: 0.95 }));
  expect(writtenTajweed("لَنَاااا", sure("لَنَاا"), true)).toBe("madd");        // munfasil said 2 counts
  expect(writtenTajweed("لَنَاااا", sure("لَنَاا"), false)).toBeUndefined();   // at a stop: 2 counts is right
  expect(writtenTajweed("لَنَاااا", sure("لَنَاااا"), true)).toBeUndefined();
  expect(writtenTajweed("ءِننننَكَ", sure("ءِنَكَ"), true)).toBe("ghunnah");
  expect(writtenTajweed("ءَںںںتَ", sure("ءَنتَ"), true)).toBe("ikhfa");
  expect(writtenTajweed("ءَںںںتَ", sure("ءَںںںتَ"), true)).toBeUndefined();
  expect(writtenTajweed("ءِننننَكَ", Array.from("ءِنَكَ").map((c) => ({ c, p: 0.5 })), true, 0.8)).toBeUndefined(); // not sure: not judged
});
