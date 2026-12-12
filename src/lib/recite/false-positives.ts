/** Words the reciter marked "Not a mistake". Kept on the device only (capped), so a later problem report or
 *  checker update can learn which flags were wrong; nothing is sent anywhere by this file. */
export type FalsePositive = { key: string; added: boolean; expected?: string; heard?: string; at: number };
export const FALSE_POSITIVE_KEY = "husn:false-positives:v1";
const MAX = 200;

export function readFalsePositives(): FalsePositive[] {
  try { const v = JSON.parse(localStorage.getItem(FALSE_POSITIVE_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function noteFalsePositive(entry: Omit<FalsePositive, "at">, now = Date.now()): void {
  try {
    const list = [{ ...entry, at: now }, ...readFalsePositives()].slice(0, MAX);
    localStorage.setItem(FALSE_POSITIVE_KEY, JSON.stringify(list));
  } catch { /* storage full or blocked: the dismissal itself still worked */ }
}
