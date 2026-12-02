import { describe, expect, it } from "vitest";
import { readPersonalGoals } from "./goals";
describe("home personal goal checks", () => {
  it("reads only today's actual checks", () => {
    expect(readPersonalGoals('{"day":"2026-12-02","quran":true,"prayer":false}', "2026-12-02")).toEqual({ quran: true, prayer: false });
  });
  it("does not carry yesterday's completed goals into today", () => {
    expect(readPersonalGoals('{"day":"2026-12-01","quran":true,"prayer":true}', "2026-12-02")).toEqual({ quran: false, prayer: false });
  });
  it("does not invent progress on a fresh device", () => {
    expect(readPersonalGoals(null, "2026-12-02")).toEqual({ quran: false, prayer: false });
  });
});