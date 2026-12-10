export function MosqueIcon({ size = 22, strokeWidth = 1.6 }: { size?: number; strokeWidth?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21h18M5 21v-7a7 7 0 0 1 14 0v7M10 21v-5a2 2 0 0 1 4 0v5M12 7V5M14 2a2.5 2.5 0 1 1-3-1.5A2 2 0 0 0 14 2Z"/></svg>;
}
export function MoreIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="7" r="2.5"/><circle cx="7" cy="17" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>;
}