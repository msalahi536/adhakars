import { beforeAll, describe, expect, test } from "bun:test";
import { createTeacherToken, teacherPasswordMatches, verifyTeacherToken } from "./teacher-auth.server";

beforeAll(() => { process.env["TEACHER_SESSION_SECRET"] = "unit-test-signing-key-that-is-long-enough-for-hmac"; });

describe("teacher access", () => {
  test("accepts a valid unexpired signed token", () => {
    const { token } = createTeacherToken(1_000);
    expect(verifyTeacherToken(token, 1_001).expiresAt).toBe(new Date(8_200_000).toISOString());
  });
  test("rejects expired and tampered tokens", () => {
    const { token } = createTeacherToken(1_000);
    expect(() => verifyTeacherToken(token, 8_201)).toThrow("Please sign in again");
    expect(() => verifyTeacherToken(`${token.slice(0, -1)}x`, 1_001)).toThrow("Please sign in again");
  });
  test("password comparison accepts equal text and rejects different text", () => {
    expect(teacherPasswordMatches("example", "example")).toBe(true);
    expect(teacherPasswordMatches("example", "different")).toBe(false);
  });
});
