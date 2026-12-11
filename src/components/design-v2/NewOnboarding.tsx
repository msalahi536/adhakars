/* New-design first-launch onboarding (owner's approved mockups): Welcome (agreeing to the Terms and Privacy
   Policy), Recite anything (real on-device recognition: finds the ayah, follows it word by word), Your score
   (today's real tajweed summary, the same one Home shows), What should we call you, Salah setup (location or a
   typed city, adhan on or off) and Bismillah. Shown once per device, only with the new design. Speech is never
   uploaded or stored; only today's word tally is kept, exactly as when reciting in the reader. */
import { useEffect, useRef, useState } from "react";
import { Lock, Search } from "lucide-react";
import { HusnLogo } from "./HusnLogo";
import { triggerHaptic } from "@/lib/theme";
import type { CheckResult, SearchAnswer, WordResult } from "@/lib/hifz-ai";
import { noteTajweedResult, startTajweedSession, tajweedToday, RULE_FAMILIES, RULE_LABELS, type TajweedSummary } from "@/lib/home/tajweed-day";
import { getChapters } from "@/lib/quran";
import {
  PRAYER_LABELS, fetchDay, getPrayerSettings, lookupCity, resolveLocation, setPrayerSettings, slotsForDay, type Slot,
} from "@/lib/prayer-times";
import "./onboarding.css";

export const ONBOARDED_KEY = "husn:onboarded";
export const NAME_KEY = "husn:name";
const TERMS_KEY = "husn:terms-accepted";
const INTERESTS_KEY = "husn:interests";
const TERMS_VERSION = 1;

export function isOnboarded() {
  try { return localStorage.getItem(ONBOARDED_KEY) === "1"; } catch { return true; }
}

type Step = "welcome" | "recite" | "score" | "name" | "salah" | "done";
const STEPS: Step[] = ["welcome", "recite", "score", "name", "salah"];

export function NewOnboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>("welcome");
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } });
  const go = (s: Step) => { setStep(s); void triggerHaptic("light"); };
  const finish = () => {
    try { localStorage.setItem(ONBOARDED_KEY, "1"); } catch { /* storage blocked: shown again next time */ }
    void triggerHaptic("medium");
    onDone();
  };
  const dot = STEPS.indexOf(step);

  return <div className="hob" role="dialog" aria-modal="true" aria-label="Welcome to Husn">
    {step !== "done" && <div className="hob-dots" aria-hidden="true">{STEPS.map((s, i) => <i key={s} className={i === dot ? "is-on" : ""}/>)}</div>}
    <div key={step} className="hob-step">
      {step === "welcome" && <Welcome onNext={() => {
        try { localStorage.setItem(TERMS_KEY, JSON.stringify({ version: TERMS_VERSION, at: new Date().toISOString() })); } catch { /* ignore */ }
        go("recite");
      }}/>}
      {step === "recite" && <Recite onDone={heard => go(heard ? "score" : "name")}/>}
      {step === "score" && <Score onNext={() => go("name")}/>}
      {step === "name" && <NameStep name={name} setName={setName} onNext={() => go("salah")}/>}
      {step === "salah" && <SalahStep onNext={() => go("done")}/>}
      {step === "done" && <Done name={name.trim()} onEnter={finish}/>}
    </div>
  </div>;
}

/* ---------------- Welcome ---------------- */

const FEATURES = [
  { icon: <MicIcon/>, title: "Your recitation coach", text: "Recite any surah and see every slip highlighted as you go." },
  { icon: <BookIcon/>, title: "Authentic", text: "Every dhikr with its source and grading." },
  { icon: <ShieldIcon/>, title: "Private by design", text: "No ads, no selling your data. Ever." },
  { icon: <MoonIcon/>, title: "Your whole day", text: "Adhkar, salah times and the Qur'an in one calm place." },
];

function Welcome({ onNext }: { onNext: () => void }) {
  return <>
    <div className="hob-center">
      <HusnLogo className="hob-logo"/>
      <p className="hob-tag">Your daily companion for adhkar, Qur'an and salah.</p>
      <ul className="hob-features">
        {FEATURES.map(f => <li key={f.title}>{f.icon}<span><strong>{f.title}</strong><small>{f.text}</small></span></li>)}
      </ul>
    </div>
    <div className="hob-bottom">
      <button type="button" className="hob-btn" onClick={onNext}>Get started</button>
      <p className="hob-legal">By continuing you agree to our <a href="/terms" target="_blank" rel="noreferrer">Terms</a> and <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a></p>
    </div>
  </>;
}

/* ---------------- Recite anything ---------------- */

type Phase = "idle" | "preparing" | "searching" | "following" | "error";

function Recite({ onDone }: { onDone: (heard: boolean) => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [needsDownload, setNeedsDownload] = useState(false);
  const [place, setPlace] = useState<{ name: string; aya: number } | null>(null);
  const [words, setWords] = useState<WordResult[]>([]);
  const [error, setError] = useState("");
  const session = useRef<{ stop: () => Promise<unknown> } | null>(null);
  const counted = useRef(0);
  const alive = useRef(true);
  const ended = useRef(false);

  useEffect(() => {
    alive.current = true;
    void import("@/lib/hifz-ai/assets").then(a => a.checkerDownloaded()).then(d => { if (alive.current) setNeedsDownload(!d); }).catch(() => {});
    return () => { alive.current = false; void session.current?.stop().catch(() => {}); };
  }, []);

  const fail = (e: unknown) => {
    const n = e instanceof Error ? e.name : "";
    setError(n === "NotAllowedError" || n === "SecurityError" ? "Microphone access is off. Allow it in your phone settings, then try again." : "Couldn't start listening. Check your connection and try again.");
    setPhase("error");
  };

  const begin = async () => {
    if (phase === "preparing" || phase === "searching" || phase === "following") return;
    setError(""); setPhase("preparing"); setProgress(0); void triggerHaptic("light");
    try {
      const engine = await import("@/lib/hifz-ai");
      await engine.prepareChecker(p => { if (alive.current) setProgress(p); });
      if (!alive.current) return;
      setPhase("searching");
      const search = await engine.startVoiceSearch({ maxSeconds: 15, onError: fail, onAnswer: (a: SearchAnswer) => { if (alive.current) void found(engine, a); } });
      session.current = search;
    } catch (e) { if (alive.current) fail(e); }
  };

  const found = async (engine: typeof import("@/lib/hifz-ai"), a: SearchAnswer) => {
    if (ended.current) return;
    const m = a.matches[0];
    if (!a.confident || !m) { setPhase("idle"); setError("We couldn't catch that. Try reciting a little more clearly."); return; }
    const chapters = await getChapters().catch(() => []);
    const ch = chapters.find(c => c.id === m.now.sura);
    const last = Math.min(ch?.verses_count ?? m.now.aya, m.now.aya + 3);
    setPlace({ name: ch?.name_simple ?? `Surah ${m.now.sura}`, aya: m.now.aya });
    setPhase("following");
    void triggerHaptic("medium");
    startTajweedSession();
    const passage = { sura: m.now.sura, first: m.now.aya, last };
    try {
      const s = await engine.startSmartRecite({
        passages: [passage], level: "standard", onElsewhere: () => {}, onError: fail,
        onUpdate: (r: CheckResult) => {
          if (!alive.current) return;
          noteTajweedResult(r);
          counted.current = r.words.filter(w => w.status === "correct" || w.status === "wrong").length;
          setWords(r.words);
          if (r.reachedIndex >= r.words.length - 1 && r.words.length) void stop(true);
        },
      });
      session.current = s;
    } catch (e) { if (alive.current) fail(e); }
  };

  const stop = async (heard: boolean) => {
    if (ended.current) return;
    ended.current = true;
    const s = session.current; session.current = null;
    if (s) { const r = await s.stop().catch(() => null) as CheckResult | null; if (r && "words" in r) noteTajweedResult(r); }
    if (alive.current) onDone(heard && counted.current > 0);
  };

  const listening = phase === "searching" || phase === "following";
  const curAya = ayahOfReached(words) || place?.aya || 0;
  const shown = words.filter(w => Number(w.key.split(":")[1]) === curAya);
  return <>
    <div className="hob-top">
      <h1 className="hob-title">Recite any ayah you know</h1>
      <p className="hob-sub">{phase === "following" ? "Keep going, Husn is listening along" : "Husn will find it and listen along"}</p>
    </div>
    <div className="hob-center hob-recite">
      <div className="hob-ayah" aria-live="polite">
        {phase === "following" && shown.length > 0 ? <p className="hob-ar" lang="ar" dir="rtl">{shown.map(w => <span key={w.key} className={`is-${w.status}`}>{w.text} </span>)}</p>
          : <p className="hob-ar is-hint" lang="ar" dir="rtl">قُلْ هُوَ ٱللَّهُ أَحَدٌ</p>}
        <p className="hob-place">{place ? `${place.name} · Ayah ${curAya}` : phase === "searching" ? "Listening…" : "Tap and start reciting"}</p>
      </div>
      <button type="button" className={`hob-orb${listening ? " is-live" : ""}`} onClick={() => listening ? void stop(true) : void begin()} aria-label={listening ? "I'm done" : "Start listening"}>
        <i/><i/><i/><span/>
      </button>
      {phase === "preparing" && <p className="hob-note">Getting Husn's listener ready · {Math.round(progress * 100)}%</p>}
      {phase === "idle" && needsDownload && !error && <p className="hob-note">A one-time download of about 30 MB, then it works on your phone.</p>}
      {listening && <p className="hob-note">Tap the circle when you're done</p>}
      {error && <p className="hob-note is-error" role="alert">{error}</p>}
    </div>
    <div className="hob-bottom">
      <p className="hob-legal"><Lock/> Listened to on your phone · your voice is never saved or sent</p>
      <button type="button" className="hob-link" onClick={() => void stop(false)}>Skip for now</button>
    </div>
  </>;
}
function ayahOfReached(words: WordResult[]) {
  const active = [...words].reverse().find(w => w.status !== "pending");
  return active ? Number(active.key.split(":")[1]) : 0;
}

/* ---------------- Your score ---------------- */

function Score({ onNext }: { onNext: () => void }) {
  const [t, setT] = useState<TajweedSummary>(() => tajweedToday());
  useEffect(() => { setT(tajweedToday()); }, []);
  const pct = t.accuracy ?? 0;
  const R = 100, C = 2 * Math.PI * R;
  return <>
    <div className="hob-top">
      <h1 className="hob-title">Your first tajweed score</h1>
      <p className="hob-sub">{t.verses} {t.verses === 1 ? "verse" : "verses"} · {t.words} words</p>
    </div>
    <div className="hob-center">
      <div className="hob-ring">
        <svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r={R}/><circle className="is-arc" cx="110" cy="110" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)}/></svg>
        <b>{t.accuracy ?? "–"}<small>%</small></b>
      </div>
      <ul className="hob-rules">{RULE_FAMILIES.map(r => <li key={r}><small>{RULE_LABELS[r]}</small><b>{t.rules[r] === null ? "–" : `${t.rules[r]}%`}</b></li>)}</ul>
      <p className="hob-note">Rules show once there were enough chances to judge them. Automatic feedback can be wrong and does not replace a qualified teacher.</p>
    </div>
    <div className="hob-bottom"><button type="button" className="hob-btn" onClick={onNext}>Continue</button></div>
  </>;
}

/* ---------------- Name ---------------- */

const INTERESTS = ["Adhkar", "Qur'an", "Salah times", "Memorising", "Learning Arabic"];

function NameStep({ name, setName, onNext }: { name: string; setName: (n: string) => void; onNext: () => void }) {
  const [picked, setPicked] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(INTERESTS_KEY) ?? "[]") as string[]; } catch { return []; } });
  const save = () => {
    try {
      if (name.trim()) localStorage.setItem(NAME_KEY, name.trim()); else localStorage.removeItem(NAME_KEY);
      localStorage.setItem(INTERESTS_KEY, JSON.stringify(picked));
    } catch { /* ignore */ }
    onNext();
  };
  return <>
    <div className="hob-top"><h1 className="hob-title">What should we call you?</h1></div>
    <div className="hob-center">
      <input className="hob-name" value={name} onChange={e => setName(e.target.value.slice(0, 40))} placeholder="Your name" autoComplete="given-name" aria-label="Your name" onKeyDown={e => { if (e.key === "Enter") save(); }}/>
      <p className="hob-q">What brings you here?</p>
      <div className="hob-chips">{INTERESTS.map(i => <button key={i} type="button" aria-pressed={picked.includes(i)} className={picked.includes(i) ? "is-on" : ""}
        onClick={() => { setPicked(p => p.includes(i) ? p.filter(x => x !== i) : [...p, i]); void triggerHaptic("light"); }}>{i}</button>)}</div>
    </div>
    <div className="hob-bottom">
      <button type="button" className="hob-btn" onClick={save}>Continue</button>
      <button type="button" className="hob-link" onClick={onNext}>Skip</button>
    </div>
  </>;
}

/* ---------------- Salah setup ---------------- */

function SalahStep({ onNext }: { onNext: () => void }) {
  const [label, setLabel] = useState(() => getPrayerSettings().location?.label ?? "");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [adhan, setAdhan] = useState(true);
  const [typing, setTyping] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);

  const load = async () => {
    const day = await fetchDay(new Date(), getPrayerSettings()).catch(() => null);
    setSlots(day ? slotsForDay(day) : null);
  };
  useEffect(() => { if (label) void load(); }, [label]);

  const setLoc = (loc: NonNullable<ReturnType<typeof getPrayerSettings>["location"]>) => {
    setPrayerSettings({ ...getPrayerSettings(), location: loc });
    try { localStorage.setItem("adhkar:salah-location-requested", "1"); } catch { /* ignore */ }
    setLabel(loc.label);
  };
  const useMine = async () => {
    setBusy(true); setError("");
    const loc = await resolveLocation(true).catch(() => null);
    setBusy(false);
    if (loc) setLoc(loc); else { setError("Couldn't get your location. You can type a city instead."); setTyping(true); }
  };
  const find = async () => {
    if (!query.trim()) return;
    setBusy(true); setError("");
    const loc = await lookupCity(query).catch(() => null);
    setBusy(false);
    if (loc) { setLoc(loc); setTyping(false); } else setError("We couldn't find that city. Try another spelling.");
  };
  const finish = async () => {
    if (label) {
      try { localStorage.setItem("adhkar:notification-adhan-prompted:v2", "1"); } catch { /* ignore */ }
      if (adhan) {
        const [{ requestNotificationPermission }, { enableAllPrayerAlerts }] = await Promise.all([import("@/lib/notifications"), import("@/lib/adhan-bridge")]);
        await requestNotificationPermission().catch(() => null);
        await enableAllPrayerAlerts().catch(() => null);
      }
    }
    onNext();
  };

  const next = slots?.find(s => s.id !== "sunrise" && s.at.getTime() > now.getTime()) ?? null;
  const mins = next ? Math.max(0, Math.round((next.at.getTime() - now.getTime()) / 60000)) : 0;
  const inText = next ? (mins >= 60 ? `in ${Math.floor(mins / 60)}h ${mins % 60}m` : `in ${mins}m`) : "";
  return <>
    <div className="hob-top">
      <h1 className="hob-title">Never miss a prayer</h1>
      <p className="hob-sub">We'll find prayer times for where you are</p>
    </div>
    <div className="hob-center">
      {label && <>
        <p className="hob-city">{label}</p>
        {next ? <p className="hob-next">{PRAYER_LABELS[next.id]} <span>{inText}</span></p> : <p className="hob-next is-small">Today's prayers</p>}
        {next && <p className="hob-sub">{next.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p>}
        {slots && <ul className="hob-times">{slots.filter(s => s.id !== "sunrise").map(s => <li key={s.id}><small>{PRAYER_LABELS[s.id]}</small><b>{s.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "")}</b></li>)}</ul>}
      </>}
      {typing && <form className="hob-search" onSubmit={e => { e.preventDefault(); void find(); }}>
        <Search/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Type your city" aria-label="City" autoFocus/>
        <button type="submit" disabled={busy || !query.trim()}>Find</button>
      </form>}
      {error && <p className="hob-note is-error" role="alert">{error}</p>}
    </div>
    <div className="hob-bottom">
      {label && <label className="hob-toggle"><span>Adhan at prayer times</span><input type="checkbox" role="switch" checked={adhan} onChange={e => setAdhan(e.target.checked)}/><i aria-hidden="true"/></label>}
      {label ? <button type="button" className="hob-btn" onClick={() => void finish()}>Continue</button>
        : <button type="button" className="hob-btn" disabled={busy} onClick={() => void useMine()}>{busy ? "Finding you…" : "Use my location"}</button>}
      {label ? <button type="button" className="hob-link" onClick={() => setTyping(true)}>Change city</button>
        : <button type="button" className="hob-link" onClick={() => typing ? onNext() : setTyping(true)}>{typing ? "Skip for now" : "Type a city instead"}</button>}
    </div>
  </>;
}

/* ---------------- Bismillah ---------------- */

function Done({ name, onEnter }: { name: string; onEnter: () => void }) {
  return <>
    <div className="hob-center hob-done">
      <HusnLogo className="hob-logo is-done"/>
      <p className="hob-bism">{name ? `Bismillah, ${name}.` : "Bismillah."}</p>
      <p className="hob-sub">Your Husn is ready.</p>
    </div>
    <div className="hob-bottom"><button type="button" className="hob-btn" onClick={onEnter}>Enter Husn</button></div>
  </>;
}

/* ---------------- thin line icons ---------------- */
function Svg({ children }: { children: React.ReactNode }) { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>; }
function MicIcon() { return <Svg><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></Svg>; }
function BookIcon() { return <Svg><path d="M4 19.5V5a1.5 1.5 0 0 1 1.5-1.5H19v15H5.5A1.5 1.5 0 0 0 4 20a1.5 1.5 0 0 0 1.5 1.5H19"/><path d="M9 7.5h6"/></Svg>; }
function ShieldIcon() { return <Svg><path d="M12 3 5 5.5v5.8c0 4.4 3 7.6 7 9.2 4-1.6 7-4.8 7-9.2V5.5z"/></Svg>; }
function MoonIcon() { return <Svg><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/></Svg>; }
