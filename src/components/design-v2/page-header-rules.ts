export function firstName(name: unknown): string {
  return typeof name === "string" ? name.trim().split(/\s+/)[0] ?? "" : "";
}

export function profileInitial(name: unknown): string {
  return Array.from(firstName(name))[0]?.toLocaleUpperCase() ?? "";
}