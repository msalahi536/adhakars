import { describe, expect, test } from "bun:test";
import type { CheckResult } from "@/lib/hifz-ai";
import { groupTeacherNotes, hasUnreadTeacherNotes, passageRange, readTajweedProfile, tajweedResultCounts, type TajweedFeedbackSession } from "./tajweed-beta";
import { queuedTakeOwnedBy } from "./tajweed-outbox";

const result = {
  words: [
    { key: "1:1:1", text: "a", status: "correct" },
    { key: "1:1:2", text: "b", status: "wrong" },
    { key: "1:1:3", text: "c", status: "skipped" },
    { key: "1:1:4", text: "d", status: "unsure" },
    { key: "1:1:5", text: "e", status: "pending" },
  ],
  extras: [
    { kind: "extra", atKey: "1:1:2" },
    { kind: "repeat", atKey: "1:1:1" },
  ],
  polish: [{ keys: ["1:1:1", "1:1:4"] }, { keys: ["1:1:1"] }],
} as unknown as CheckResult;

describe("Tajweed beta take summaries", () => {
  test("counts wrong, skipped and added words as red, but never repeats", () => {
    expect(tajweedResultCounts(result).red).toBe(3);
  });
  test("counts unsure words as grey and unique polish words as gold", () => {
    expect(tajweedResultCounts(result)).toMatchObject({ grey: 1, gold: 2 });
  });
  test("does not count skipped or pending words as recited", () => {
    expect(tajweedResultCounts(result).words).toBe(3);
  });
  test("derives the surah and ayah range from the supplied passages", () => {
    expect(passageRange([{ sura: 2, first: 285, last: 286 }, { sura: 3, first: 1, last: 4 }])).toEqual({ surah: 2, first_ayah: 285, last_ayah: 4 });
  });
});

describe("Tajweed beta device profile", () => {
  test("restores a remembered consented tester without enabling another beta flag", () => {
    const storage = { getItem: () => JSON.stringify({ id: "tester", credential: "secret", name: "Amina", teacher: "Ustadh", under18: true, consentedAt: "2026-12-09T00:00:00.000Z" }) };
    expect(readTajweedProfile(storage)).toMatchObject({ id: "tester", name: "Amina", under18: true });
  });
  test("rejects incomplete profiles", () => {
    expect(readTajweedProfile({ getItem: () => JSON.stringify({ id: "tester", name: "Amina" }) })).toBeNull();
  });
});

describe("offline recording ownership", () => {
  test("retries a queued take only for its original tester", () => {
    expect(queuedTakeOwnedBy({ testerId: "tester-a" }, "tester-a")).toBe(true);
    expect(queuedTakeOwnedBy({ testerId: "tester-a" }, "tester-b")).toBe(false);
  });
  test("never uploads an ownerless legacy queue entry with the next tester’s credentials", () => {
    expect(queuedTakeOwnedBy({}, "tester-b")).toBe(false);
  });
});

describe("teacher notes", () => {
  const sessions: TajweedFeedbackSession[] = [
    { id: "a", sitting_id: "sitting", created_at: "2026-12-09T10:00:00Z", reviewed_at: "2026-12-09T12:00:00Z", teacher_notes: "Take your time", teacher_labels: [{ word_key: "1:1:1", word_text: "بِسْمِ", label: "Clear" }], surah: 1, first_ayah: 1, last_ayah: 7 },
    { id: "b", sitting_id: "sitting", created_at: "2026-12-09T10:05:00Z", reviewed_at: "2026-12-09T12:01:00Z", teacher_notes: "Take your time", teacher_labels: [], surah: 1, first_ayah: 1, last_ayah: 7 },
  ];
  test("groups takes and deduplicates the same sitting note", () => {
    const groups = groupTeacherNotes(sessions);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.notes).toEqual(["Take your time"]);
    expect(groups[0]?.labels).toHaveLength(1);
  });
  test("shows the new-note dot until the latest review has been seen", () => {
    expect(hasUnreadTeacherNotes(sessions, "2026-12-09T12:00:00Z")).toBe(true);
    expect(hasUnreadTeacherNotes(sessions, "2026-12-09T12:01:00Z")).toBe(false);
  });
});
