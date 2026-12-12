import { expect, test } from "bun:test";
import { letterSwap } from "./tracker";

const heard = (s: string, p = 0.95) => [...s].map(c => ({ c, p }));

test("al-'alamun for al-'alamin is a swapped word when the model is sure", () => {
  expect(letterSwap("العالمين", heard("العالمون"))).toBe(true);
  expect(letterSwap("العالمين", heard("العالمون", 0.6))).toBe(false);
});

test("a word-initial و (and) is never judged this way", () => {
  expect(letterSwap("ولا", heard("يلا"))).toBe(false);
});
