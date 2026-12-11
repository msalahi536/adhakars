/* White filled glyphs for the More grid's app-icon squircles (drawn at 24x24, sit on a colour gradient).
   Darker cut-out details use a translucent black so they pick up each squircle's own colour. */
import type { ReactNode } from "react";

const CUT = "rgb(0 0 0 / .2)";
const svg = (children: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;

export const MoreGlyph: Record<string, () => ReactNode> = {
  hifz: () => svg(<>
    <path d="M12 7.1C10.2 5.7 7.4 5.1 4.2 5.4v9.4c3.1-.3 5.8.3 7.8 1.7 2-1.4 4.7-2 7.8-1.7V5.4c-3.2-.3-6 .3-7.8 1.7z" fill="#fff"/>
    <path d="M12 7.3v9" stroke={CUT} strokeWidth="1.2"/>
    <path d="M6.5 20.2 17.5 15.6M17.5 20.2 6.5 15.6" stroke="#fff" strokeWidth="1.9" strokeLinecap="round"/>
  </>),
  arabic: () => svg(<text x="12" y="18.4" textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff" style={{ fontFamily: "var(--font-arabic, serif)" }}>ع</text>),
  hadith: () => svg(<>
    <path d="M8.2 4.2h9.3a2.3 2.3 0 0 1 2.3 2.3v1.7h-3.4v10.1a2.3 2.3 0 0 1-2.3 2.3H6.5a2.3 2.3 0 0 1-2.3-2.3v-1.9h4z" fill="#fff"/>
    <path d="M10.6 8.6h3.6M10.6 11.4h3.6M10.6 14.2h2.4" stroke={CUT} strokeWidth="1.3" strokeLinecap="round"/>
  </>),
  tafsir: () => svg(<>
    <path d="M11.2 6.6C9.6 5.4 7.2 4.9 4.3 5.2v10.4c2.9-.3 5.3.2 6.9 1.4z" fill="#fff"/>
    <path d="M12.6 6.6c1.6-1.2 4-1.7 6.9-1.4v4.1a5.2 5.2 0 0 0-6.9 3.9z" fill="#fff"/>
    <circle cx="16.4" cy="14.6" r="3.2" fill="none" stroke="#fff" strokeWidth="1.9"/>
    <path d="m18.7 16.9 2.4 2.4" stroke="#fff" strokeWidth="2.1" strokeLinecap="round"/>
  </>),
  duas: () => svg(<>
    <path d="M10.9 19.5H8.6c-1.6 0-2.8-1.1-3.1-2.6L4.3 9.6c-.2-1 1.2-1.4 1.6-.5l1.4 3.1V5.6c0-.9 1.3-.9 1.3 0v4.6-6.1c0-.9 1.4-.9 1.4 0v6.1-5c0-.9 1.3-.9 1.3 0v6.3c0 1-.4 2-.4 3z" fill="#fff"/>
    <path d="M13.1 19.5h2.3c1.6 0 2.8-1.1 3.1-2.6l1.2-7.3c.2-1-1.2-1.4-1.6-.5l-1.4 3.1V5.6c0-.9-1.3-.9-1.3 0v4.6-6.1c0-.9-1.4-.9-1.4 0v6.1-5c0-.9-1.3-.9-1.3 0v6.3c0 1 .4 2 .4 3z" fill="#fff"/>
  </>),
  tasbih: () => svg(<>
    {Array.from({ length: 11 }, (_, i) => {
      const a = (110 + i * 32) * Math.PI / 180;
      return <circle key={i} cx={12 + 6.4 * Math.cos(a)} cy={9.6 + 6.4 * Math.sin(a)} r="1.45" fill="#fff"/>;
    })}
    <path d="M9.6 16.2 8.2 19.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/>
    <circle cx="7.8" cy="20.6" r="1.5" fill="#fff"/>
  </>),
  qibla: () => svg(<>
    <circle cx="12" cy="12" r="8" fill="none" stroke="#fff" strokeWidth="1.8"/>
    <path d="M12 5.9 14.3 12 12 18.1 9.7 12z" fill="#fff"/>
    <path d="M12 12 9.7 12 12 18.1z" fill={CUT}/>
    <circle cx="12" cy="12" r="1.1" fill="#fff"/>
  </>),
  fasting: () => svg(<>
    <path d="M13.4 4.2a7.6 7.6 0 1 0 5.6 12.3A6.2 6.2 0 0 1 13.4 4.2z" fill="#fff"/>
    <ellipse cx="17.3" cy="16.9" rx="3.1" ry="2.1" transform="rotate(-35 17.3 16.9)" fill="#fff" stroke={CUT} strokeWidth=".9"/>
    <path d="M15.6 18.2l3.2-2.6" stroke={CUT} strokeWidth=".9" strokeLinecap="round"/>
  </>),
  sleep: () => svg(<>
    <path d="M12.6 4.6a7.6 7.6 0 1 0 7 10.6 6.3 6.3 0 0 1-7-10.6z" fill="#fff"/>
    <path d="M17.6 3.6l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z M20.4 8.8l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="#fff"/>
  </>),
  ruqyah: () => svg(<>
    <path d="M12 3.2 19 5.8v5.6c0 4.3-2.9 7.6-7 9.4-4.1-1.8-7-5.1-7-9.4V5.8z" fill="#fff"/>
    <path d="m12 8.4 1.1 2.3 2.5.3-1.8 1.7.5 2.5L12 14l-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill={CUT}/>
  </>),
  hajj: () => svg(<>
    <path d="M4.6 8.2 12 5.1l7.4 3.1v8.9L12 20.4l-7.4-3.3z" fill="#fff"/>
    <path d="M4.6 8.2 12 11.3l7.4-3.1M12 11.3v9.1" stroke={CUT} strokeWidth="1" fill="none"/>
    <path d="M4.6 10.6 12 13.7l7.4-3.1" stroke={CUT} strokeWidth="1.5" fill="none"/>
  </>),
  period: () => svg(<>
    <path d="M9.4 3.6c2.7 3.4 4.6 6.1 4.6 8.8a4.6 4.6 0 0 1-9.2 0c0-2.7 1.9-5.4 4.6-8.8z" fill="#fff"/>
    <rect x="12.6" y="12.6" width="8" height="7.6" rx="1.6" fill="#fff" stroke={CUT} strokeWidth=".8"/>
    <path d="M12.6 15h8M14.8 17.3h.01M17 17.3h.01M19.1 17.3h.01" stroke={CUT} strokeWidth="1.2" strokeLinecap="round"/>
  </>),
};
