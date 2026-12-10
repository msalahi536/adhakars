import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Home, Mic, Bell, Repeat2 } from "lucide-react";
import { useHomeDemo } from "./design-gate";
import { DEMO_TAJWEED, DEMO_READING, DEMO_HIFZ, DEMO_ADHKAR, hifzCaption, historyBarHeight } from "./home-demo";
import { HomeSky } from "@/components/home/HomeSky";
import { adhkarToday, continueReading, countdown, hifzToday, nextSalah, RULE_FAMILIES, RULE_LABELS, useTajweedToday, type NextSalah, type TajweedSummary } from "@/lib/home/home-data";
import { reciteChaptersOptions } from "@/lib/recite/data";
import { quranIndexOptions } from "@/lib/hifz/program";
import { loadState, type HifzState } from "@/lib/hifz";
import { readTajweedProfile } from "@/lib/tajweed-beta";
import { supabase } from "@/integrations/supabase/client";

export function MosqueIcon({ size = 22, strokeWidth = 1.6 }: { size?: number; strokeWidth?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21h18M5 21v-7a7 7 0 0 1 14 0v7M10 21v-5a2 2 0 0 1 4 0v5M12 7V5M14 2a2.5 2.5 0 1 1-3-1.5A2 2 0 0 0 14 2Z"/></svg>;
}
function MoreIcon() {
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="6.5" cy="6.5" r="3.25"/><circle cx="17.5" cy="6.5" r="3.25"/><circle cx="6.5" cy="17.5" r="3.25"/><circle cx="17.5" cy="17.5" r="3.25"/></svg>;
}
function AdhkarIcon({ evening }: { evening: boolean }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 18h20M6 16a6 6 0 0 1 12 0M12 2v3M3 7l2 2M21 7l-2 2M2 13h2M20 13h2"/><path d={evening ? "M10 5l2 2 2-2" : "M10 7l2-2 2 2"}/></svg>;
}
function Fan({ today }: { today: TajweedSummary }) {
  return <div className="nh-fan" aria-label="Tajweed rules">
    <svg viewBox="0 0 180 125" aria-hidden="true">{Array.from({ length: 19 }, (_, i) => {
      const angle = Math.PI - i * Math.PI / 18;
      const score = today.rules[RULE_FAMILIES[Math.min(4, Math.floor(i / 4))] ?? "makhraj"];
      const length = score === null ? 25 : 18 + score * .17;
      return <line key={i} x1={90 + Math.cos(angle) * 33} y1={104 - Math.sin(angle) * 33} x2={90 + Math.cos(angle) * (33 + length)} y2={104 - Math.sin(angle) * (33 + length)} stroke="currentColor" strokeWidth="1.5" opacity={score === null ? .35 : .35 + score / 200} strokeLinecap="round"/>;
    })}</svg>
    {RULE_FAMILIES.map((rule, i) => <span className={`nh-rule nh-rule-${i}`} key={rule}>{RULE_LABELS[rule]}<small>{today.rules[rule] === null ? "—" : `${today.rules[rule]}%`}</small></span>)}
  </div>;
}
function Gauge({ value }: { value: number }) {
  return <svg className="nh-gauge" viewBox="0 0 56 34" aria-hidden="true"><path className="nh-gauge-track" d="M4 29a24 24 0 0 1 48 0" fill="none" strokeWidth="7" strokeLinecap="round"/><path d="M4 29a24 24 0 0 1 48 0" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" pathLength="100" strokeDasharray={`${value} 100`}/></svg>;
}
function Bars({ days }: { days: number[] }) {
  const max = Math.max(1, ...days);
  return <svg className="nh-bars" viewBox="0 0 52 65" aria-hidden="true">{days.map((v, i) => <rect key={i} x={i * 10 + 1} y={62 - historyBarHeight(v, max)} width="6" height={historyBarHeight(v, max)} rx="2" fill="currentColor" opacity={v === max ? 1 : .5}/>)}</svg>;
}
function RisingLine() {
  return <svg className="nh-line" viewBox="0 0 66 48" aria-hidden="true"><path d="M3 38C14 29 18 25 27 29S41 42 63 15" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/><path d="M3 38C14 29 18 25 27 29S41 42 63 15V47H3Z" fill="currentColor" opacity=".06"/></svg>;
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
    <button className="nh-hero" onClick={() => openReader(true)} aria-label="Recite to check today's Tajweed accuracy"><span className="nh-score"><strong className={today.accuracy === null ? "nh-score-empty" : ""}>{today.accuracy ?? "—"}<small>%</small></strong><span>{today.accuracy === null ? "Recite to see today's tajweed score" : <>Today's Tajweed<br/>Accuracy • {today.verses} verses</>}</span></span><Fan today={today}/></button>
    <section className="nh-grid" aria-label="Your day">
      <Card title="Continue" icon={<BookOpen size={22} strokeWidth={1.6}/>} tone="sage" onClick={() => openReader()}><span className="nh-value">{spot ? <>{spot.percent ?? "—"}<small>%</small></> : "Start"}</span><span className="nh-caption">{spot ? `${spot.name} · Ayah ${spot.ayah}` : "Open the Quran"}</span><Gauge value={spot?.percent ?? 0}/></Card>
      <Card title="Salah" icon={<MosqueIcon/>} tone="amber" onClick={() => void navigate({ to: "/app/salah" })}><span className="nh-value nh-prayer">{prayerName}{prayerCountdown && <small>in {prayerCountdown}</small>}</span><span className="nh-caption">{prayerTime}</span><span className="nh-dots" aria-label={`${passedPrayers} prayers passed today`}>{[0,1,2,3,4].map(i => <i key={i} className={i < passedPrayers ? "is-filled" : ""}/>)}</span></Card>
      <Card title="Hifz Review" icon={<Repeat2 size={22} strokeWidth={1.6}/>} tone="purple" onClick={() => void navigate({ to: "/app/hifz" })}><span className="nh-value">{review ? <>{review.duePages}<small> pages</small></> : "Start"}</span><span className="nh-caption" aria-label={review ? hifzCaption(review.streak) : undefined}>{review ? <>due today{review.streak > 0 && <> · <br/><span className="nh-streak">{review.streak}-day streak</span></>}</> : <>Begin your<br/>hifz plan</>}</span><Bars days={review?.lastDays ?? [0,0,0,0,0]}/></Card>
      <Card title={adhkar.title} icon={<AdhkarIcon evening={adhkar.kind === "evening"}/>} tone="pink" onClick={() => void navigate({ to: adhkar.route === "/app" ? "/app/morning" : adhkar.route })}><span className="nh-value">{adhkar.done}<small> / {adhkar.total}</small></span><span className="nh-caption">{adhkar.hint}</span><RisingLine/></Card>
    </section>
    <footer className="nh-dock"><nav aria-label="New design navigation"><Link to="/app" className="is-active" aria-current="page"><Home size={23} strokeWidth={1.5}/><span>Home</span></Link><Link to="/app/quran" search={{}}><BookOpen size={23} strokeWidth={1.5}/><span>Quran</span></Link><Link to="/app/salah"><MosqueIcon size={24} strokeWidth={1.5}/><span>Salah</span></Link><Link to="/app/more"><MoreIcon/><span>More</span></Link></nav><button className="nh-mic" onClick={() => openReader(true)} aria-label="Start Smart recite"><Mic size={29} strokeWidth={1.5}/></button></footer>
  </main></>;
}
