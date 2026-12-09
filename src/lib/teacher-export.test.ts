import { afterEach, describe, expect, mock, test } from "bun:test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { createTeacherExportZip, teacherManifestCsv } from "./teacher-export";
import type { TeacherDispute, TeacherExportSession, TeacherLabel } from "./teacher";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

const session: TeacherExportSession = {
  id: "10000000-0000-4000-8000-000000000001", sitting_id: "20000000-0000-4000-8000-000000000001", tester_id: "30000000-0000-4000-8000-000000000001",
  tester_name: "Amina, Test", under_18: true, created_at: "2026-12-09T10:00:00Z", surah: 112, first_ayah: 1, last_ayah: 4,
  passages: [{ sura: 112, first: 1, last: 4 }], duration: 20, red_count: 2, grey_count: 1, gold_count: 1, reviewed: true,
  reviewed_at: "2026-12-09T11:00:00Z", teacher_notes: "Good work", storage_path: "private.zip", uploaded_at: "2026-12-09T10:01:00Z", signedUrl: "https://example.test/private",
};
const label: TeacherLabel = { id: "label", session_id: session.id, word_key: "112:1:1", word_text: "قُلْ", app_status: "wrong", app_issue: null, teacher_verdict: "app_wrong", teacher_type: null, note: null, created_at: "2026-12-09T11:00:00Z" };
const dispute: TeacherDispute = { id: "dispute", session_id: session.id, tester_id: session.tester_id, word_key: "112:1:1", word_text: "قُلْ", mark: "wrong", issue: null, created_at: "2026-12-09T10:30:00Z" };

describe("teacher training export", () => {
  test("manifest quotes student names and counts labels", () => {
    const csv = teacherManifestCsv([session], [label]);
    expect(csv).toContain('"Amina, Test"');
    expect(csv).toContain("112:1-4");
    expect(csv.trim().split("\r\n")[1]?.endsWith(",1")).toBe(true);
  });

  test("ZIP contains each recording/debug file, labels, disputes and manifest", async () => {
    const source = zipSync({ "recording.webm": new Uint8Array([1, 2, 3]), "debug.json": strToU8('{"result":{"words":[]}}') });
    globalThis.fetch = mock(async () => new Response(source, { status: 200 })) as unknown as typeof fetch;
    const output = await createTeacherExportZip({ sessions: [session], labels: [label], disputes: [dispute] });
    const files = unzipSync(new Uint8Array(await output.arrayBuffer()));
    const prefix = "Amina_Test/10000000-0000-4000-8000-000000000001/";
    expect([...files[`${prefix}recording.webm`]!]).toEqual([1, 2, 3]);
    expect(strFromU8(files[`${prefix}debug.json`]!)).toContain("words");
    const feedback = JSON.parse(strFromU8(files[`${prefix}labels.json`]!));
    expect(feedback.labels).toEqual([label]);
    expect(feedback.disputes).toEqual([dispute]);
    expect(strFromU8(files["manifest.csv"]!)).toContain("session_id,student,under_18");
  });
});
