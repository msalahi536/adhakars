import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

const TOKEN_TTL_SECONDS = 2 * 60 * 60;

function secret() {
  const value = process.env["TEACHER_SESSION_SECRET"];
  if (!value) throw new Error("Teacher sign-in is not configured");
  return value;
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function sameSignature(received: string, expected: string) {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function teacherPasswordMatches(input: string, expected: string) {
  return timingSafeEqual(createHash("sha256").update(input).digest(), createHash("sha256").update(expected).digest());
}

export function assertTeacherRequestOrigin() {
  if (getRequest().headers.get("sec-fetch-site") === "cross-site") throw new Error("Please sign in again");
  setResponseHeader("Cache-Control", "no-store");
}

export function createTeacherToken(now = Math.floor(Date.now() / 1000)) {
  const expires = now + TOKEN_TTL_SECONDS;
  const payload = `${expires}.${randomUUID()}`;
  return { token: `${payload}.${signature(payload)}`, expiresAt: new Date(expires * 1000).toISOString() };
}

export function verifyTeacherToken(token: string, now = Math.floor(Date.now() / 1000)) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Please sign in again");
  const [expiresText, nonce, received] = parts;
  const expires = Number(expiresText);
  if (!expiresText || !nonce || !received || !Number.isSafeInteger(expires) || expires <= now) throw new Error("Please sign in again");
  const payload = `${expiresText}.${nonce}`;
  if (!sameSignature(received!, signature(payload))) throw new Error("Please sign in again");
  return { expiresAt: new Date(expires * 1000).toISOString() };
}

export function requireTeacher(token: string) {
  assertTeacherRequestOrigin();
  return verifyTeacherToken(token);
}
