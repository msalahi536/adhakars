import { describe, expect, test } from "bun:test";
import type { CheckResult, WordResult } from "./hifz-ai";
import {
  defaultTeacherRange,
  groupTeacherSittings,
  groupTeacherStudents,
  teacherMarkedWords,
  teacherPolishText,
  teacherReviewStats,
  teacherTakeRange,
  type TeacherDispute,
  type TeacherSession,
} from "./teacher";

const word = (key: string, status: WordResult["status"], issue?: WordResult["issue"]): WordResult => ({ key, text: `word-${key}`, status, expected: "", heard: "", ...(issue ? { issue } : {}) });
const result = (words: WordResult[], polish: CheckResult["polish"] = []): CheckResult => ({ words, extras: [], reachedIndex: words.length, startIndex: 0, startKey: words[0]?.key ?? "", times: [0, 1, 2, 3, 4, 5], ...(polish.length ? { polish } : {}) });
const dispute = (key: string, mark: TeacherDispute["mark"] = "wrong"): TeacherDispute => ({ id: key, session_id: "session", tester_id: "tester", word_key: key, word_text: key, mark, issue: null, created_at: "2026-12-09T00:00:00Z" });
const session = (id: string, sitting: string, reviewed: boolean): TeacherSession => ({
  id, sitting_id: sitting, tester_id: "tester", tester_name: "Amina", under_18: false, created_at: `2026-12-09T10:0${id === "a" ? "0" : "1"}:00Z`, surah: 1, first_ayah: 1, last_ayah: 7,
  passages: [{ sura: 1, first: 1, last: 7 }], duration: 30, red_count: 1, grey_count: 1, gold_count: 1, reviewed, reviewed_at: reviewed ? "2026-12-09T11:00:00Z" : null,
  teacher_notes: null, storage_path: `${id}.zip`, uploaded_at: "2026-12-09T10:02:00Z",
});

describe("what the app marked, and why", () => {
  test("lists every marked word once, in reading order, with red, blue and gold", () => {
    const rows = teacherMarkedWords(result([
      word("1:1:1", "correct"), word("1:1:2", "unsure"), word("1:1:3", "wrong"), word("1:1:4", "correct"), word("1:1:5", "correct"),
    ], [{ letter: "س", like: "ص", count: 2, of: 2, keys: ["1:1:4"] }]), [dispute("1:1:5")]);
    expect(rows.map((row) => [row.key, row.colour])).toEqual([
      ["1:1:2", "blue"], ["1:1:3", "red"], ["1:1:4", "gold"], ["1:1:5", "red"],
    ]);
    expect(rows[0]?.why).toBe("The app wasn't sure what was said here.");
    expect(rows[2]?.why).toBe("س leaned slightly toward ص");
  });

  test("never shows a dangling \"leaned toward ·\" and names the two common harakat tips", () => {
    expect(teacherPolishText({ letter: "س", like: "" })).toBe("س leaned slightly toward a similar letter");
    expect(teacherPolishText({ letter: "ِ", like: "" })).toBe("Kasra not fully clear");
    expect(teacherPolishText({ letter: "ُ", like: "" })).toBe("Lips not fully rounded on the ḍamma");
  });

  test("carries the reader's own issue wording and the student's dispute tag", () => {
    const rows = teacherMarkedWords(result([word("2:5:1", "wrong", "qalqalah"), word("2:5:2", "wrong", "ra")]), [dispute("2:5:1")]);
    expect(rows[0]?.why).toContain("Qalqalah missing");
    expect(rows[0]?.dispute?.word_key).toBe("2:5:1");
    expect(rows[1]?.why).toContain("Rā heavy / light");
    expect(rows[1]?.dispute).toBeUndefined();
  });

  test("shows a disputed word the app later heard correctly, and skips unrecited words", () => {
    const rows = teacherMarkedWords(result([word("1:1:1", "pending"), word("1:1:2", "in_progress"), word("1:1:3", "correct")]), [dispute("1:1:3", "unsure")]);
    expect(rows.map((row) => [row.key, row.colour])).toEqual([["1:1:3", "blue"]]);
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

  test("names a take's passage the way the picker shows it", () => {
    expect(teacherTakeRange(session("a", "sitting-a", false), new Map([[1, "Al-Fātiḥah"]]))).toBe("Al-Fātiḥah 1–7");
  });

  test("default range includes today and the preceding six days", () => {
    expect(defaultTeacherRange(new Date("2026-12-09T23:00:00Z"))).toEqual({ from: "2026-12-03", to: "2026-12-09" });
  });
});
