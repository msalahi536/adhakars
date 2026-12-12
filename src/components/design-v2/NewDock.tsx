import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Home, Mic } from "lucide-react";
import { MosqueIcon, MoreIcon } from "./dock-icons";
import { DOCK_TABS, ACTIVE_SLOT, INACTIVE_SLOT, dockTab, dockOffset } from "./dock-rules";
import { continueReading } from "@/lib/home/home-data";
import { reciteChaptersOptions } from "@/lib/recite/data";
import { triggerHaptic, triggerTick } from "@/lib/theme";

/** Mounted by AppLayout, never by a leaf page: route changes preserve the moving pill. */
export function NewDock() {
  const pathname = useRouterState({ select: state => state.location.pathname });
  const active = dockTab(pathname) ?? 0;
  const navigate = useNavigate();
  const chapters = useQuery(reciteChaptersOptions).data;
  const [pressed, setPressed] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Load every tab's code (and the reader's) once the app is idle, so a tap switches pages at once
  // instead of waiting on the network first.
  const router = useRouter();
  useEffect(() => {
    const warm = () => { for (const to of [...DOCK_TABS.map(t => t.to), "/app/quran", "/app/morning", "/app/evening", "/app/tasbih", "/app/qibla"]) void router.preloadRoute({ to } as never).catch(() => {}); };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const id = w.requestIdleCallback ? w.requestIdleCallback(warm, { timeout: 2500 }) : window.setTimeout(warm, 1200);
    return () => { if (!w.requestIdleCallback) clearTimeout(id); };
  }, [router]);
  // The pill glides only when the dock itself is tapped; arriving on a tab any other way (closing the
  // reader, a back button) moves it instantly, so nothing slides across while the page changes.
  const tapped = useRef(false);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(tapTimer.current), []);
  const press = (index: number) => {
    tapped.current = true; clearTimeout(tapTimer.current); tapTimer.current = setTimeout(() => { tapped.current = false; }, 700);
    clearTimeout(timer.current);
    if (index !== active) void triggerTick();
    setPressed(index);
    timer.current = setTimeout(() => setPressed(null), 100);
  };
  const openReader = () => {
    void triggerHaptic("medium");
    const spot = continueReading(chapters);
    void navigate({ to: "/app/quran", search: { s: spot?.surah ?? 1, v: spot?.ayah ?? 1, voice: "smart" } });
  };
  const icons = [<Home key="home" size={23} strokeWidth={1.5}/>, <BookOpen key="quran" size={23} strokeWidth={1.5}/>, <MosqueIcon key="salah" size={24} strokeWidth={1.5}/>, <MoreIcon key="more"/>];
  return <footer className={`nh-dock${tapped.current ? "" : " is-instant"}`} data-testid="new-design-dock">
    <nav aria-label="New design navigation">
      <span className={`nh-selected-pill${tapped.current ? "" : " is-instant"}`} aria-hidden="true" style={{ transform: `translateX(calc(${dockOffset(active)} * var(--nh-unit)))`, width: `calc(${ACTIVE_SLOT} * var(--nh-unit))` }}/>
      {DOCK_TABS.map((tab, index) => <Link key={tab.to} to={tab.to} search={{}} activeOptions={{ exact: true }} className={index === active ? "is-active" : ""} aria-current={index === active ? "page" : undefined} onClick={() => press(index)} style={{ "--nh-tab-width": index === active ? ACTIVE_SLOT : INACTIVE_SLOT } as CSSProperties}>
        <span className={`nh-tab-content ${pressed === index ? "is-pressed" : ""}`}>{icons[index]}<span className="nh-tab-label">{tab.title}</span></span>
      </Link>)}
    </nav>
    <button className="nh-mic" onClick={openReader} aria-label="Start Smart recite"><Mic size={30} strokeWidth={1.5}/></button>
  </footer>;
}