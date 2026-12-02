import { expect, test } from "bun:test";
import { settleWithin } from "./data";

test("a suspended page-font download falls back instead of blocking the mushaf forever", async () => {
  const never = new Promise<string | null>(() => {});
  expect(await settleWithin(never, 5, null)).toBeNull();
});

test("a font that finishes before the timeout keeps its loaded font", async () => {
  expect(await settleWithin(Promise.resolve("RecitePage50"), 100, null)).toBe("RecitePage50");
});
