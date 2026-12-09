import { strToU8, unzipSync, zipSync } from "fflate";
import type { TeacherDispute, TeacherExportData, TeacherExportSession, TeacherLabel } from "./teacher";

function csvCell(value: string | number | boolean) {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function teacherManifestCsv(sessions: TeacherExportSession[], labels: TeacherLabel[]) {
  const rows: (string | number | boolean)[][] = [["session_id", "student", "under_18", "date", "surah_range", "reviewed", "red", "grey", "gold", "labels"]];
  for (const session of sessions) rows.push([
    session.id,
    session.tester_name,
    session.under_18,
    session.created_at,
    session.passages.map((passage) => `${passage.sura}:${passage.first}-${passage.last}`).join(" | "),
    session.reviewed,
    session.red_count,
    session.grey_count,
    session.gold_count,
    labels.filter((label) => label.session_id === session.id).length,
  ]);
  return `${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export function safeTeacherFileName(name: string) {
  const cleaned = name.normalize("NFKC").replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/\s+/g, "_").slice(0, 80);
  return cleaned || "student";
}

async function sessionFiles(session: TeacherExportSession, labels: TeacherLabel[], disputes: TeacherDispute[]) {
  const response = await fetch(session.signedUrl);
  if (!response.ok) throw new Error(`Couldn't download ${session.tester_name}’s recitation.`);
  const unpacked = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const folder = `${safeTeacherFileName(session.tester_name)}/${session.id}/`;
  const files: Record<string, Uint8Array> = {};
  for (const [name, bytes] of Object.entries(unpacked)) {
    if (!name || name.endsWith("/") || name.includes("..") || name.startsWith("/")) continue;
    files[`${folder}${name}`] = bytes;
  }
  files[`${folder}labels.json`] = strToU8(JSON.stringify({
    labels: labels.filter((label) => label.session_id === session.id),
    disputes: disputes.filter((dispute) => dispute.session_id === session.id),
  }, null, 2));
  return files;
}

export async function createTeacherExportZip(data: TeacherExportData, onProgress?: (completed: number, total: number) => void) {
  const files: Record<string, Uint8Array> = { "manifest.csv": strToU8(teacherManifestCsv(data.sessions, data.labels)) };
  let completed = 0;
  for (const session of data.sessions) {
    Object.assign(files, await sessionFiles(session, data.labels, data.disputes));
    completed += 1;
    onProgress?.(completed, data.sessions.length);
  }
  return new Blob([zipSync(files)], { type: "application/zip" });
}

export function downloadTeacherZip(blob: Blob, range: { from: string; to: string }) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `tajweed-training-${range.from}-to-${range.to}.zip`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
