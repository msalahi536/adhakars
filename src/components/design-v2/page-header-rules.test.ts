import { expect, test } from "bun:test";
import { firstName, profileInitial } from "./page-header-rules";

test("the avatar uses the first name's initial, including Ahmed in demo", () => {
  expect(firstName("  Ahmed Salahi  ")).toBe("Ahmed");
  expect(profileInitial("  Ahmed Salahi  ")).toBe("A");
  expect(profileInitial("mohammad Salahi")).toBe("M");
  expect(profileInitial("أحمد")).toBe("أ");
});

test("an absent or blank name leaves the avatar available for the person icon", () => {
  for (const name of [null, undefined, "", "  ", 12]) {
    expect(firstName(name)).toBe("");
    expect(profileInitial(name)).toBe("");
  }
});