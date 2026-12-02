import { Link, useRouterState } from "@tanstack/react-router";
import "./BottomNav.css";
import { type CSSProperties } from "react";


type NavIconProps = { size?: number; strokeWidth?: number; style?: CSSProperties };

function SalahIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24">
      <path d="M12 2.5v1.5" />
      <path d="M12 4c-3 1.6-4.8 3.8-4.8 6.2h9.6C16.8 7.8 15 5.6 12 4z" />
      <path d="M5.5 21V12.5h13V21" />
      <path d="M3 21h18" />
      <path d="M10.2 21v-3.2a1.8 1.8 0 0 1 3.6 0V21" />
      <path d="M3.5 21v-7.5" />
      <path d="M3.5 13.5l.75-1.5.75 1.5" />
      <path d="M20.5 21v-7.5" />
      <path d="M19.75 13.5l.75-1.5.75 1.5" />
    </svg>
  );
}

export function TasbihIcon({ size = 22, strokeWidth = 1.5, style }: NavIconProps) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" style={style}>
      <circle cx="12" cy="3" r="1.15" /><circle cx="17" cy="4.8" r="1.15" /><circle cx="20.2" cy="9" r="1.15" /><circle cx="20" cy="14.3" r="1.15" /><circle cx="16.6" cy="18.2" r="1.15" /><circle cx="11.5" cy="19.4" r="1.15" /><circle cx="6.8" cy="17.2" r="1.15" /><circle cx="4" cy="12.7" r="1.15" /><circle cx="4.7" cy="7.4" r="1.15" /><circle cx="8.2" cy="4" r="1.15" /><path d="M11.5 20.55v1.65M9.8 23h3.4" />
    </svg>
  );
}

function HomeIcon() {
  return <svg aria-hidden viewBox="0 0 24 24"><path d="m3.5 10 8.5-7 8.5 7v10.5H15v-7H9v7H3.5z" /></svg>;
}
function QuranIcon() {
  return <svg aria-hidden viewBox="0 0 24 24"><path d="M12 6.5C9.5 4.8 6 4.5 3 5.3v13c3-.8 6.5-.5 9 1.2 2.5-1.7 6-2 9-1.2v-13c-3-.8-6.5-.5-9 1.2z"/><path d="M12 6.5v13"/><path d="M1.5 7v12.8c3.5-.7 7-.3 10.5 1.4 3.5-1.7 7-2.1 10.5-1.4V7"/></svg>;
}
function ProgressIcon() {
  return <svg aria-hidden viewBox="0 0 24 24"><path d="M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z" /></svg>;
}
function ProfileIcon() {
  return <svg aria-hidden viewBox="0 0 24 24"><circle cx="12" cy="6" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z" /></svg>;
}

function HomeSalahIcon() {
  return <svg aria-hidden viewBox="0 0 24 24"><path d="M12 3v3M10.5 4.5h3M4.5 18c0-6 3-9 7.5-12 4.5 3 7.5 6 7.5 12zM3 21h18" /></svg>;
}

function HomeQuranIcon() {
  return <svg aria-hidden viewBox="0 0 24 24"><path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14" /></svg>;
}

function HomeProfileIcon() {
  return <svg aria-hidden viewBox="0 0 24 24"><circle cx="12" cy="6.5" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></svg>;
}

const tabs = [
  { to: "/app" as const, label: "Home", Icon: HomeIcon },
  { to: "/app/quran" as const, label: "Quran", Icon: QuranIcon },
  { to: "/app/salah" as const, label: "Salah", Icon: SalahIcon },
  { to: "/app/progress" as const, label: "Progress", Icon: ProgressIcon },
  { to: "/app/settings" as const, label: "Profile", Icon: ProfileIcon },
];

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isHome = pathname === "/app" || pathname === "/app/";
  return (
    <div className="bn-wrap">
      <nav className={`bn${isHome ? " frost" : ""}`} aria-label="Main navigation">
        {tabs.map((t) => {
          const active = pathname === t.to || pathname === t.to + "/";
          return (
            <Link
              key={t.to}
              to={t.to}
              activeOptions={{ exact: true, includeSearch: false }}
              className={`bn-tab ${active ? "is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {active && <span aria-hidden className="bn-pill" />}
              {isHome && t.label === "Salah" ? <HomeSalahIcon /> : isHome && t.label === "Quran" ? <HomeQuranIcon /> : isHome && t.label === "Profile" ? <HomeProfileIcon /> : <t.Icon />}
              <span className="bn-label">{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export const BottomNavigation = BottomNav;
