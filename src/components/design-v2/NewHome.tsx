import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Home, Mic, Bell, Repeat2 } from "lucide-react";
import { useHomeDemo } from "./design-gate";
import { DEMO_TAJWEED, DEMO_READING, DEMO_HIFZ, DEMO_ADHKAR, hifzCaption, historyBarHeight } from "./home-demo";
import { HomeSky } from "@/components/home/HomeSky";
import { TajweedFan } from "@/components/home/TajweedFan";
import { adhkarToday, continueReading, countdown, hifzToday, nextSalah, useTajweedToday, type NextSalah } from "@/lib/home/home-data";
import { reciteChaptersOptions } from "@/lib/recite/data";
import { quranIndexOptions } from "@/lib/hifz/program";
import { loadState, type HifzState } from "@/lib/hifz";
import { readTajweedProfile } from "@/lib/tajweed-beta";
import { supabase } from "@/integrations/supabase/client";

export function MosqueIcon({ size = 22, strokeWidth = 1.6 }: { size?: number; strokeWidth?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21h18M5 21v-7a7 7 0 0 1 14 0v7M10 21v-5a2 2 0 0 1 4 0v5M12 7V5M14 2a2.5 2.5 0 1 1-3-1.5A2 2 0 0 0 14 2Z"/></svg>;
}
function MoreIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="7" r="2.5"/><circle cx="7" cy="17" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>;
}
function AdhkarIcon({ evening }: { evening: boolean }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 18h20M6 16a6 6 0 0 1 12 0M12 2v3M3 7l2 2M21 7l-2 2M2 13h2M20 13h2"/><path d={evening ? "M10 5l2 2 2-2" : "M10 7l2-2 2 2"}/></svg>;
}
function Gauge({ value }: { value: number }) {
  return <svg className="nh-gauge" viewBox="0 0 68 36" preserveAspectRatio="none" aria-hidden="true"><path className="nh-gauge-track" d="M6 32a28 28 0 0 1 56 0" fill="none" strokeWidth="8" strokeLinecap="round"/><path d="M6 32a28 28 0 0 1 56 0" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" pathLength="100" strokeDasharray={`${value} 100`}/></svg>;
}
function Bars({ days }: { days: number[] }) {
  const max = Math.max(1, ...days);
  return <svg className="nh-bars" viewBox="0 0 41 59" aria-hidden="true">{days.map((v, i) => { const height = historyBarHeight(v, max) * 59 / 60; return <rect key={i} className={v === max ? "is-max" : ""} x={i * 9} y={59 - height} width="5" height={height} rx="2.5"/>; })}</svg>;
}
function RisingLine() {
  const glow = `nh-adhkar-glow-${useId().replace(/:/g, "")}`;
  return <svg className="nh-line" width="64" height="40" viewBox="0 0 64 40" fill="none" aria-hidden="true"><defs><linearGradient id={glow} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E98A9B" stopOpacity="0.32"/><stop offset="55%" stopColor="#E98A9B" stopOpacity="0.12"/><stop offset="100%" stopColor="#E98A9B" stopOpacity="0"/></linearGradient></defs><path d="M2 22 C 9 15, 15 13, 22 16 C 29 19, 34 23, 41 21 C 48 19, 54 12, 62 6 L 62 40 L 2 40 Z" fill={`url(#${glow})`}/><path d="M2 22 C 9 15, 15 13, 22 16 C 29 19, 34 23, 41 21 C 48 19, 54 12, 62 6" stroke="#E5788C" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function Card({ title, icon, tone, children, onClick }: { title: string; icon: ReactNode; tone: string; children: ReactNode; onClick: () => void }) {
  return <button className={`nh-card nh-${tone}`} onClick={onClick}><span className="nh-card-title"><span className="nh-icon">{icon}</span>{title}</span><span className="nh-card-bottom">{children}</span></button>;
}
export function NewHome() {
  const navigate = useNavigate();
  const demo = useHomeDemo();
  const realToday = useTajweedToday();
  const today = demo ? DEMO_TAJWEED : realToday;
  const chapters = useQuery(reciteChaptersOptions).data;
  const [hifzState, setHifzState] = useState<HifzState | null>(null);
  const index = useQuery({ ...quranIndexOptions, enabled: hifzState !== null }).data;
  const [salah, setSalah] = useState<NextSalah | null>(null);
  const [name, setName] = useState("");
  const [updated, setUpdated] = useState(0);
  useEffect(() => {
    let alive = true, generation = 0;
    const refresh = () => {
      setHifzState(loadState()); setUpdated((n) => n + 1);
      const token = ++generation;
      void nextSalah().then((value) => { if (alive && token === generation) setSalah(value); });
    };
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    refresh(); const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", visible);
    const profile = readTajweedProfile();
    if (profile) setName(profile.name.trim().split(/\s+/)[0] ?? "");
    void supabase.auth.getUser().then(({ data }) => {
      const full = data.user?.user_metadata?.["full_name"] ?? data.user?.user_metadata?.["name"];
      if (alive && typeof full === "string" && full.trim()) setName(full.trim().split(/\s+/)[0] ?? "");
    });
    return () => { alive = false; clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", visible); };
  }, []);
  const realSpot = continueReading(chapters);
  const spot = demo ? DEMO_READING : realSpot;
  const review = demo ? DEMO_HIFZ : hifzToday(hifzState, index);
  const adhkar = demo ? DEMO_ADHKAR : adhkarToday(new Date(), salah?.asrMinutes);
  const prayerName = demo ? "Asr" : salah?.name ?? "Salah";
  const prayerCountdown = demo ? "1h 12m" : salah ? countdown(salah.inMinutes) : null;
  const prayerTime = demo ? "3:24 PM" : salah ? salah.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Set your location";
  const passedPrayers = demo ? 3 : salah?.passedToday ?? 0;
  const openReader = (smart = false) => void navigate({ to: "/app/quran", search: { s: realSpot?.surah ?? 1, v: realSpot?.ayah ?? 1, ...(realSpot ? { page: realSpot.page } : {}), ...(smart ? { voice: "smart" as const } : {}) } });
  return <><HomeSky /><main className="new-home" data-testid="new-home" data-refresh={updated}>
    {demo && <span className="nh-demo-pill">Demo data</span>}
    <header className="nh-header"><h1>Assalamu alaikum{(demo || name) && <><br/>{demo ? "Ahmed" : name}</>}</h1><Link to="/app/settings" hash="reminders" aria-label="Notifications and reminders" className="nh-settings"><Bell size={21} strokeWidth={1.5}/></Link></header>
    <button className="nh-hero" onClick={() => openReader(true)} aria-label="Recite to check today's Tajweed accuracy"><span className="nh-score"><strong className={today.accuracy === null ? "nh-score-empty" : ""}>{today.accuracy ?? "—"}<small>%</small></strong><span>{today.accuracy === null ? "Recite to see today's tajweed score" : <>Today's Tajweed<br/>Accuracy • {today.verses} verses</>}</span></span><span className="nh-fan-wrap"><TajweedFan rules={today.rules}/></span></button>
    <section className="nh-grid" aria-label="Your day">
      <Card title="Continue" icon={<BookOpen size={22} strokeWidth={1.6}/>} tone="sage" onClick={() => openReader()}><span className="nh-hint">{spot ? `Page ${spot.page}` : ""}</span><span className="nh-value">{spot ? <>{spot.percent ?? "—"}<small>%</small></> : "Start"}</span><span className="nh-caption">{spot ? `${spot.name} · Ayah ${spot.ayah}` : "Open the Quran"}</span><Gauge value={spot?.percent ?? 0}/></Card>
      <Card title="Salah" icon={<MosqueIcon/>} tone="amber" onClick={() => void navigate({ to: "/app/salah" })}><span className="nh-value nh-prayer">{prayerName}{prayerCountdown && <small>in {prayerCountdown}</small>}</span><span className="nh-caption">{prayerTime}</span><span className="nh-dots" aria-label={`${passedPrayers} prayers passed today`}>{[0,1,2,3,4].map(i => <i key={i} className={i < passedPrayers ? "is-filled" : ""}/>)}</span></Card>
      <Card title="Hifz Review" icon={<Repeat2 size={22} strokeWidth={1.6}/>} tone="purple" onClick={() => void navigate({ to: "/app/hifz" })}><span className="nh-value">{review ? <>{review.duePages}<small> pages</small></> : "Start"}</span><span className="nh-caption" aria-label={review ? hifzCaption(review.streak) : undefined}>{review ? <>due today{review.streak > 0 && <> · <br/><span className="nh-streak">{review.streak}-day streak</span></>}</> : <>Begin your<br/>hifz plan</>}</span><Bars days={review?.lastDays ?? [0,0,0,0,0]}/></Card>
      <Card title={adhkar.title} icon={<AdhkarIcon evening={adhkar.kind === "evening"}/>} tone="pink" onClick={() => void navigate({ to: adhkar.route === "/app" ? "/app/morning" : adhkar.route })}><span className="nh-value">{adhkar.done}<small> / {adhkar.total}</small></span><span className="nh-caption">{adhkar.hint}</span><RisingLine/></Card>
    </section>
    <footer className="nh-dock"><nav aria-label="New design navigation"><Link to="/app" className="is-active" aria-current="page"><Home size={23} strokeWidth={1.5}/><span>Home</span></Link><Link to="/app/quran" search={{}}><BookOpen size={23} strokeWidth={1.5}/><span>Quran</span></Link><Link to="/app/salah"><MosqueIcon size={24} strokeWidth={1.5}/><span>Salah</span></Link><Link to="/app/more"><MoreIcon/><span>More</span></Link></nav><button className="nh-mic" onClick={() => openReader(true)} aria-label="Start Smart recite"><Mic size={24} strokeWidth={1.7}/></button></footer>
  </main></>;
}
