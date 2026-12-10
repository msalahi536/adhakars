export function firstName(name: unknown): string {
  return typeof name === "string" ? name.trim().split(/\s+/)[0] ?? "" : "";
}

export function profileInitial(name: unknown): string {
  return Array.from(firstName(name))[0]?.toLocaleUpperCase() ?? "";
}

/** Header caption under the page title: today's recitation count, or the invitation to start. */
export function recitationCaption(verses: number): string {
  if (!Number.isFinite(verses) || verses <= 0) return "Begin today's recitation";
  return `${verses} ${verses === 1 ? "verse" : "verses"} recited today`;
}