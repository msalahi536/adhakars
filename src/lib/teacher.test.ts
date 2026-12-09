import { describe, expect, test } from "bun:test";
import type { CheckResult, WordResult } from "./hifz-ai";
import {
  defaultTeacherRange,
  groupTeacherSittings,
  groupTeacherStudents,
  teacherAyahClip,
  teacherPlayingWord,
  teacherReviewQueue,
  teacherReviewStats,
  teacherWordClip,
  type TeacherDispute,
  type TeacherSession,
} from "./teacher";

const word = (key: string, status: WordResult["status"], at?: number, end?: number): WordResult => ({ key, text: `word-${key}`, status, expected: "", heard: "", ...(at === undefined ? {} : { at, end }) });
const result = (words: WordResult[], gold: string[] = []): CheckResult => ({ words, extras: [], reachedIndex: words.length, startIndex: 0, startKey: words[0]?.key ?? "", times: [0, 1, 2, 3, 4, 5], ...(gold.length ? { polish: [{ letter: "س", like: "ص", count: 2, of: 2, keys: gold }] } : {}) });
const dispute = (key: string): TeacherDispute => ({ id: key, session_id: "session", tester_id: "tester", word_key: key, word_text: key, mark: "wrong", issue: null, created_at: "2026-12-09T00:00:00Z" });
const session = (id: string, sitting: string, reviewed: boolean): TeacherSession => ({
  id, sitting_id: sitting, tester_id: "tester", tester_name: "Amina", under_18: false, created_at: `2026-12-09T10:0${id === "a" ? "0" : "1"}:00Z`, surah: 1, first_ayah: 1, last_ayah: 7,
  passages: [{ sura: 1, first: 1, last: 7 }], duration: 30, red_count: 1, grey_count: 1, gold_count: 1, reviewed, reviewed_at: reviewed ? "2026-12-09T11:00:00Z" : null,
  teacher_notes: null, storage_path: `${id}.zip`, uploaded_at: "2026-12-09T10:02:00Z",
});

describe("teacher review queue", () => {
  test("orders disputed, grey, red and gold words without duplicating disputes", () => {
    const queue = teacherReviewQueue([{ sessionId: "session", result: result([
      word("1:1:1", "correct"), word("1:1:2", "unsure"), word("1:1:3", "wrong"), word("1:1:4", "correct"), word("1:1:5", "correct"),
    ], ["1:1:4"]), disputes: [dispute("1:1:5")] }]);
    expect(queue.map((item) => item.category)).toEqual(["disputed", "grey", "red", "gold"]);
    expect(queue.map((item) => item.word.key)).toEqual(["1:1:5", "1:1:2", "1:1:3", "1:1:4"]);
    expect(queue.find((item) => item.word.key === "1:1:4")?.appStatus).toBe("gold");
  });

  test("uses exact word and ayah recording bounds and highlights only during the clip", () => {
    const checked = result([word("1:1:1", "correct", 0, 1), word("1:1:2", "correct", 2, 3)]);
    expect(teacherWordClip(checked, checked.words[0]!)).toEqual({ from: 0, to: 1.35 });
    expect(teacherWordClip(checked, checked.words[1]!)).toEqual({ from: 1.75, to: 3.35 });
    expect(teacherAyahClip(checked, "1:1")).toEqual({ from: 0, to: 3.35 });
    expect(teacherPlayingWord(checked, 1.5)).toBeNull();
    expect(teacherPlayingWord(checked, 2)).toBe("1:1:2");
  });
});

describe("teacher grouping and statistics", () => {
  test("counts an unreviewed sitting once even when it has several takes", () => {
    const sessions = [session("a", "sitting-a", false), session("b", "sitting-a", true), { ...session("c", "sitting-b", true), id: "c" }];
    expect(groupTeacherStudents(sessions)[0]).toMatchObject({ name: "Amina", unreviewed: 1 });
    const sittings = groupTeacherSittings(sessions);
    expect(sittings).toHaveLength(2);
    expect(sittings.find((item) => item.id === "sitting-a")?.reviewed).toBe(false);
    expect(sittings.find((item) => item.id === "sitting-b")?.reviewed).toBe(true);
  });

  test("uses app_right divided by app_right plus app_wrong for each colour", () => {
    const stats = teacherReviewStats([{ reviewed: true }, { reviewed: false }, { reviewed: true }], [
      { app_status: "wrong", teacher_verdict: "app_right" }, { app_status: "skipped", teacher_verdict: "app_wrong" },
      { app_status: "wrong", teacher_verdict: "app_right" }, { app_status: "unsure", teacher_verdict: "app_wrong" },
      { app_status: "gold", teacher_verdict: "app_right" }, { app_status: "correct", teacher_verdict: "missed" },
      { app_status: "gold", teacher_verdict: "different" },
    ]);
    expect(stats.reviewed).toBe(2);
    expect(stats.red).toEqual({ right: 2, wrong: 1, percent: 67 });
    expect(stats.grey).toEqual({ right: 0, wrong: 1, percent: 0 });
    expect(stats.gold).toEqual({ right: 1, wrong: 0, percent: 100 });
    expect(stats.missed).toBe(1);
  });

  test("default range includes today and the preceding six days", () => {
    expect(defaultTeacherRange(new Date("2026-12-09T23:00:00Z"))).toEqual({ from: "2026-12-03", to: "2026-12-09" });
  });
});
