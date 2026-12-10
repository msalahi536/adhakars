import { expect, test } from "bun:test";
import { firstName, profileInitial, recitationCaption } from "./page-header-rules";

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

test("the header caption counts today's recited verses in one line", () => {
  expect(recitationCaption(0)).toBe("Begin today's recitation");
  expect(recitationCaption(1)).toBe("1 verse recited today");
  expect(recitationCaption(12)).toBe("12 verses recited today");
});