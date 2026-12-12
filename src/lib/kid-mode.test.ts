import { expect, test } from "bun:test";
import { hashPin, kidAllowed, validPin } from "./kid-mode";

test("only the chosen area and the Quran reader are reachable", () => {
  expect(kidAllowed("/app/hifz/recite", "/app/hifz")).toBe(true);
  expect(kidAllowed("/app/quran/", "/app/hifz")).toBe(true);
  expect(kidAllowed("/app/settings", "/app/quran")).toBe(false);
  expect(kidAllowed("/app/hifzz", "/app/hifz")).toBe(false);
});
test("PINs are 4 digits and stored hashed", async () => {
  expect(validPin("1234")).toBe(true);
  expect(validPin("12a4")).toBe(false);
  const h = await hashPin("1234");
  expect(h).toHaveLength(64);
  expect(h).not.toContain("1234");
});
