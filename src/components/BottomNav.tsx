import { Link, useRouterState } from "@tanstack/react-router";
import { type CSSProperties } from "react";
import "./BottomNav.css";

type NavIconProps = { size?: number; strokeWidth?: number; style?: CSSProperties };

export function TasbihIcon({ size = 22, strokeWidth = 1.5, style }: NavIconProps) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" style={style}>
      <circle cx="12" cy="3" r="1.15" /><circle cx="17" cy="4.8" r="1.15" /><circle cx="20.2" cy="9" r="1.15" /><circle cx="20" cy="14.3" r="1.15" /><circle cx="16.6" cy="18.2" r="1.15" /><circle cx="11.5" cy="19.4" r="1.15" /><circle cx="6.8" cy="17.2" r="1.15" /><circle cx="4" cy="12.7" r="1.15" /><circle cx="4.7" cy="7.4" r="1.15" /><circle cx="8.2" cy="4" r="1.15" /><path d="M11.5 20.55v1.65M9.8 23h3.4" />
    </svg>
  );
}

type IconProps = { active: boolean };

const HomeIcon = ({ active }: IconProps) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M12 3.3c.42 0 .82.15 1.13.43l6.8 6.1c.36.32.57.78.57 1.26v7.86a1.75 1.75 0 0 1-1.75 1.75h-3.5a.9.9 0 0 1-.9-.9v-3.9a2.35 2.35 0 0 0-4.7 0v3.9a.9.9 0 0 1-.9.9H5.25A1.75 1.75 0 0 1 3.5 18.95v-7.86c0-.48.2-.94.57-1.26l6.8-6.1c.31-.28.71-.43 1.13-.43Z"
      fill={active ? "var(--nav-reference-olive)" : "none"}
      stroke={active ? "var(--nav-reference-olive)" : "var(--nav-reference-ink)"}
      strokeWidth={active ? 0 : 1.4}
      strokeLinejoin="round"
    />
  </svg>
);

const QuranIcon = ({ active }: IconProps) => {
  const c = active ? "var(--nav-reference-olive)" : "var(--nav-reference-ink)";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 6.6C9.3 5.1 6.4 4.8 3.2 5.6v12.9c3.2-.8 6.1-.5 8.8 1V6.6Z" stroke={c} strokeWidth="1.4" strokeLinejoin="round" fill={active ? c : "none"} />
      <path d="M12 6.6c2.7-1.5 5.6-1.8 8.8-1v12.9c-3.2-.8-6.1-.5-8.8 1V6.6Z" stroke={c} strokeWidth="1.4" strokeLinejoin="round" fill={active ? c : "none"} />
    </svg>
  );
};

const SalahIcon = ({ active }: IconProps) => {
  const c = active ? "var(--nav-reference-olive)" : "var(--nav-reference-ink)";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="4.4" r="1.05" fill={c} />
      <path d="M12 5.6v2.6" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M5.2 16.2a6.8 6.8 0 0 1 13.6 0" stroke={c} strokeWidth="1.4" strokeLinecap="round" fill={active ? c : "none"} />
      <path d="M4.6 16.4h14.8M3.4 19.3h17.2" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
};

const ProgressIcon = ({ active }: IconProps) => {
  const c = active ? "var(--nav-reference-olive)" : "var(--nav-reference-ink)";
  const f = active ? c : "none";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.7" y="12.6" width="4.6" height="7.4" rx="1" stroke={c} strokeWidth="1.4" fill={f} />
      <rect x="9.7" y="8.6" width="4.6" height="11.4" rx="1" stroke={c} strokeWidth="1.4" fill={f} />
      <rect x="15.7" y="4.4" width="4.6" height="15.6" rx="1" stroke={c} strokeWidth="1.4" fill={f} />
    </svg>
  );
};

const ProfileIcon = ({ active }: IconProps) => {
  const c = active ? "var(--nav-reference-olive)" : "var(--nav-reference-ink)";
  const f = active ? c : "none";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="7.9" r="3.7" stroke={c} strokeWidth="1.4" fill={f} />
      <path d="M4.9 20.2c.8-3.8 3.6-6 7.1-6s6.3 2.2 7.1 6H4.9Z" stroke={c} strokeWidth="1.4" strokeLinejoin="round" fill={f} />
    </svg>
  );
};

const ITEMS = [
  { to: "/app" as const, label: "Home", Icon: HomeIcon },
  { to: "/app/quran" as const, label: "Quran", Icon: QuranIcon },
  { to: "/app/salah" as const, label: "Salah", Icon: SalahIcon },
  { to: "/app/progress" as const, label: "Progress", Icon: ProgressIcon },
  { to: "/app/settings" as const, label: "Profile", Icon: ProfileIcon },
];

export function BottomNav() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return <div className="bn-wrap">
    <nav className="bn" aria-label="Main navigation">
      {ITEMS.map(({ to, label, Icon }) => {
        const active = to === "/app" ? pathname === to || pathname === `${to}/` : pathname.startsWith(to);
        return <Link key={to} to={to} activeOptions={{ exact: to === "/app", includeSearch: false }} aria-current={active ? "page" : undefined} className={`bn-tab${active ? " is-active" : ""}`}>
          {active && <span className="bn-pill" aria-hidden />}
          <span className="bn-icon"><Icon active={active} /></span>
          <span className="bn-label">{label}</span>
        </Link>;
      })}
    </nav>
  </div>;
}
export default BottomNav;
export const BottomNavigation = BottomNav;
