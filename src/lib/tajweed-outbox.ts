import { debugZip } from "./hifz-debug";
import { passageRange, tajweedResultCounts, type TajweedProfile, type TajweedSaveState, type TajweedTake } from "./tajweed-beta";

const DB_NAME = "tajweed-beta-outbox";
const STORE = "takes";

export type TajweedUploadMetadata = {
  sessionId: string;
  sittingId: string;
  startedAt: string;
  passages: TajweedTake["passages"];
  duration: number;
  red: number;
  grey: number;
  gold: number;
};
type QueuedTake = { testerId: string; metadata: TajweedUploadMetadata; zip: Blob };
export function queuedTakeOwnedBy(take: { testerId?: string }, testerId: string) {
  return !!take.testerId && take.testerId === testerId;
}

function openOutbox(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "metadata.sessionId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putTake(take: QueuedTake) {
  const db = await openOutbox();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put(take);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

async function removeTake(sessionId: string) {
  const db = await openOutbox();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).delete(sessionId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

async function allTakes(testerId: string): Promise<QueuedTake[]> {
  const db = await openOutbox();
  const takes = await new Promise<QueuedTake[]>((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as QueuedTake[]);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return takes.filter((take) => queuedTakeOwnedBy(take, testerId));
}

export async function uploadTajweedZip(profile: TajweedProfile, metadata: TajweedUploadMetadata, zip: Blob) {
  const form = new FormData();
  form.set("metadata", JSON.stringify(metadata));
  form.set("file", zip, `${metadata.sessionId}.zip`);
  const response = await fetch("/api/public/tajweed/upload", {
    method: "POST",
    headers: { Authorization: `Bearer ${profile.credential}`, "X-Tajweed-Tester": profile.id },
    body: form,
  });
  if (!response.ok) throw new Error("Upload failed");
}

export async function saveTajweedTake(profile: TajweedProfile, take: TajweedTake, onState: (state: TajweedSaveState, sessionId: string) => void) {
  onState("saving", take.sessionId);
  const counts = tajweedResultCounts(take.result);
  const metadata: TajweedUploadMetadata = {
    sessionId: take.sessionId,
    sittingId: take.sittingId,
    startedAt: take.startedAt,
    passages: take.passages,
    duration: take.duration,
    red: counts.red,
    grey: counts.grey,
    gold: counts.gold,
  };
  const zip = await debugZip(take.recording, take.result, take.passages, take.updates);
  let queued = false;
  try {
    await putTake({ testerId: profile.id, metadata, zip });
    queued = true;
  } catch {
    // Restricted browsers can still upload now even when durable local retry is unavailable.
  }
  try {
    await uploadTajweedZip(profile, metadata, zip);
    if (queued) await removeTake(take.sessionId).catch(() => undefined);
    onState("saved", take.sessionId);
    return "saved" as const;
  } catch {
    if (!queued) throw new Error("Couldn’t save this take on this device or online.");
    onState("queued", take.sessionId);
    return "queued" as const;
  }
}

const flushing = new Map<string, Promise<void>>();
export function flushTajweedOutbox(profile: TajweedProfile, onState: (state: TajweedSaveState, sessionId: string) => void) {
  const existing = flushing.get(profile.id);
  if (existing) return existing;
  const run = (async () => {
    let takes: QueuedTake[];
    try { takes = await allTakes(profile.id); } catch { return; }
    for (const take of takes) {
      onState("saving", take.metadata.sessionId);
      try {
        await uploadTajweedZip(profile, take.metadata, take.zip);
        await removeTake(take.metadata.sessionId);
        onState("saved", take.metadata.sessionId);
      } catch {
        onState("queued", take.metadata.sessionId);
        break;
      }
    }
  })().finally(() => { flushing.delete(profile.id); });
  flushing.set(profile.id, run);
  return run;
}

export function tajweedSessionRange(metadata: Pick<TajweedUploadMetadata, "passages">) {
  return passageRange(metadata.passages);
}
