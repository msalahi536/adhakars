/* New-design first-launch onboarding (owner's approved mockups): Welcome (agreeing to the Terms and Privacy
   Policy), Recite anything (real on-device recognition: finds the ayah, follows it word by word), Your score
   (today's real tajweed summary, the same one Home shows), What should we call you, Salah setup (location or a
   typed city, adhan on or off) and Bismillah. Shown once per device, only with the new design. Speech is never
   uploaded or stored; only today's word tally is kept, exactly as when reciting in the reader. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AudioWaveform, ChevronDown, Ear, Globe, GraduationCap, Lock, Search } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { HusnLogo } from "./HusnLogo";
import { triggerHaptic, triggerMicHaptic, triggerTick } from "@/lib/theme";
import type { CheckResult, SearchAnswer, WordResult } from "@/lib/hifz-ai";
import { noteTajweedResult, onTajweedChange, startTajweedSession, tajweedToday, RULE_FAMILIES, RULE_LABELS, type TajweedSummary } from "@/lib/home/tajweed-day";
import { getChapters } from "@/lib/quran";
import {
  PRAYER_LABELS, fetchDay, getPrayerSettings, lookupCity, resolveLocation, setPrayerSettings, slotsForDay, type Slot,
} from "@/lib/prayer-times";
import "./onboarding.css";

export const ONBOARDED_KEY = "husn:onboarded";
export const NAME_KEY = "husn:name";
const TERMS_KEY = "husn:terms-accepted";
const TERMS_VERSION = 1;

export function isOnboarded() {
  try { return localStorage.getItem(ONBOARDED_KEY) === "1"; } catch { return true; }
}

export const LANGUAGE_KEY = "husn:language";
const READER_PREFS_KEY = "quran-v2:preferences"; // the reader's own settings: its checking level lives here
type CheckingLevel = "beginner" | "standard" | "strict";

type Step = "welcome" | "level" | "recite" | "score" | "name" | "salah" | "done";
const STEPS: Step[] = ["welcome", "level", "recite", "score", "name", "salah"];

export function NewOnboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>("welcome");
  const [level, setLevel] = useState<CheckingLevel>(savedLevel);
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } });
  const go = (s: Step) => { setStep(s); void triggerHaptic("light"); };
  const navigate = useNavigate();
  const finish = () => {
    try { localStorage.setItem(ONBOARDED_KEY, "1"); } catch { /* storage blocked: shown again next time */ }
    void triggerHaptic("medium");
    onDone();
    void navigate({ to: "/app" });
  };
  const dot = STEPS.indexOf(step);

  return <div className="hob" role="dialog" aria-modal="true" aria-label="Welcome to Husn">
    {step !== "done" && <div className="hob-dots" aria-hidden="true">{STEPS.map((s, i) => <i key={s} className={i === dot ? "is-on" : ""}/>)}</div>}
    <div key={step} className="hob-step">
      {step === "welcome" && <Welcome onNext={() => {
        try { localStorage.setItem(TERMS_KEY, JSON.stringify({ version: TERMS_VERSION, at: new Date().toISOString() })); } catch { /* ignore */ }
        go("level");
      }}/>}
      {step === "level" && <LevelStep level={level} setLevel={setLevel} onNext={() => { saveLevel(level); go("recite"); }}/>}
      {step === "recite" && <Recite level={level} onDone={heard => go(heard ? "score" : "name")}/>}
      {step === "score" && <Score onNext={() => go("name")}/>}
      {step === "name" && <NameStep name={name} setName={setName} onNext={() => go("salah")}/>}
      {step === "salah" && <SalahStep onNext={() => go("done")}/>}
      {step === "done" && <Done name={name.trim()} onEnter={finish}/>}
    </div>
  </div>;
}

/* ---------------- Language ---------------- */

/* Husn is in English for now. The choice is stored (husn:language) so the app can switch the day a
   translation ships; Qur'an and dhikr Arabic is never translated away. */
const LANGUAGES = [
  { code: "en", native: "English", name: "English" },
  { code: "ar", native: "العربية", name: "Arabic" },
  { code: "ur", native: "اردو", name: "Urdu" },
  { code: "fr", native: "Français", name: "French" },
  { code: "tr", native: "Türkçe", name: "Turkish" },
  { code: "id", native: "Bahasa Indonesia", name: "Indonesian" },
  { code: "ms", native: "Bahasa Melayu", name: "Malay" },
  { code: "bn", native: "বাংলা", name: "Bengali" },
];
/** The phone's own language when we list it, else English. */
export function detectLanguage(): string {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved && LANGUAGES.some(l => l.code === saved)) return saved;
  } catch { /* ignore */ }
  const prefs = typeof navigator === "undefined" ? [] : [...(navigator.languages ?? []), navigator.language];
  for (const tag of prefs) {
    const base = tag?.toLowerCase().split("-")[0];
    if (LANGUAGES.some(l => l.code === base)) return base;
  }
  return "en";
}

/** A small language picker in the corner of Welcome, shown only when the phone isn't in English
 *  (so someone in Egypt can keep English, or pick Arabic for when it ships). Saves husn:language. */
function LanguagePicker() {
  const [detected] = useState(detectLanguage);
  const [picked, setPicked] = useState(detected);
  if (detected === "en") return null;
  const pick = (code: string) => { setPicked(code); void triggerTick(); try { localStorage.setItem(LANGUAGE_KEY, code); } catch { /* ignore */ } };
  return <label className="hob-lang">
    <Globe aria-hidden="true"/>
    <span>{LANGUAGES.find(l => l.code === picked)?.native ?? "English"}</span>
    <ChevronDown aria-hidden="true"/>
    <select value={picked} onChange={e => pick(e.target.value)} aria-label="Language">
      {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.native}{l.code !== "en" ? " (coming soon)" : ""}</option>)}
    </select>
  </label>;
}

/* ---------------- Checking level ---------------- */

const LEVELS: { id: CheckingLevel; title: string; text: string; tag?: string; icon: ReactNode; caption: string }[] = [
  { id: "beginner", title: "Beginner", text: "Catches skipped and wrong words. Good if you're still learning to read.", icon: <Ear/>, caption: "Skipped and wrong words" },
  { id: "standard", title: "Standard", text: "Skipped and wrong words, plus words Husn isn't sure you said right.", tag: "Recommended", icon: <AudioWaveform/>, caption: "Plus words to double check" },
  // strict turns on the whole tajweed checker (tracker.ts: madd, ghunnah, ikhfa, qalqalah, makhraj, harakat, ra and lam, stops)
  { id: "strict", title: "Strict", text: "Your full tajweed coach: madd, ghunnah, qalqalah, makhraj, harakat and heavy and light letters.", tag: "Free until Ramadan", icon: <GraduationCap/>, caption: "Your full tajweed coach" },
];

/* The preview: Al-Fatihah 1:2 as Husn would mark one recitation at each level (an illustration, not a
   real result). Beginner shows a skipped word, Standard adds a word to check, Strict adds tajweed. */
type Mark = { at: CheckingLevel; kind: "skip" | "check" | "rule"; label: string };
const PREVIEW: { w: string; mark?: Mark }[] = [
  { w: "ٱلْحَمْدُ", mark: { at: "strict", kind: "rule", label: "Harakah" } },
  { w: "لِلَّهِ", mark: { at: "standard", kind: "check", label: "Check" } },
  { w: "رَبِّ", mark: { at: "beginner", kind: "skip", label: "Skipped" } },
  { w: "ٱلْعَٰلَمِينَ", mark: { at: "strict", kind: "rule", label: "Madd" } },
];
const RANK: Record<CheckingLevel, number> = { beginner: 0, standard: 1, strict: 2 };
function savedLevel(): CheckingLevel {
  try {
    const p = JSON.parse(localStorage.getItem(READER_PREFS_KEY) ?? "null") as { level?: string; strictHarakat?: boolean } | null;
    if (p?.level === "beginner" || p?.level === "standard" || p?.level === "strict") return p.level;
    if (p?.strictHarakat) return "strict";
  } catch { /* ignore */ }
  return "standard";
}
/** Written into the reader's own settings, so the reader and this onboarding check the same way. */
function saveLevel(level: CheckingLevel) {
  try {
    const p = JSON.parse(localStorage.getItem(READER_PREFS_KEY) ?? "{}") as Record<string, unknown>;
    localStorage.setItem(READER_PREFS_KEY, JSON.stringify({ ...p, level, strictHarakat: level === "strict" }));
  } catch { /* ignore */ }
}

function LevelStep({ level, setLevel, onNext }: { level: CheckingLevel; setLevel: (l: CheckingLevel) => void; onNext: () => void }) {
  const current = LEVELS.find(l => l.id === level) ?? LEVELS[1];
  return <>
    <div className="hob-top">
      <h1 className="hob-title">How closely should Husn listen?</h1>
      <p className="hob-sub">You can change this any time in the reader's settings</p>
    </div>
    <div className="hob-center hob-pick-wrap">
      <div className="hob-preview" aria-label={`Example: ${current.caption}`}>
        <p className="hob-preview-head">Al-Fatihah · Ayah 2</p>
        <p className="hob-preview-ayah" lang="ar" dir="rtl">
          {PREVIEW.map(({ w, mark }) => {
            const on = !!mark && RANK[level] >= RANK[mark.at];
            return <span key={w} className={`hob-pw${on ? ` is-${mark!.kind}` : ""}`}><b>{w}</b><small dir="ltr">{mark?.label ?? "\u00a0"}</small></span>;
          })}
        </p>
        <p key={level} className="hob-preview-cap">{current.caption}</p>
      </div>
      <ul className="hob-pick is-levels" role="radiogroup" aria-label="Checking level">
        {LEVELS.map(l => <li key={l.id}><button type="button" role="radio" aria-checked={level === l.id} className={level === l.id ? "is-on" : ""}
          onClick={() => { setLevel(l.id); void triggerTick(); }}>
          <i className="hob-level-icon" aria-hidden="true">{l.icon}</i>
          <span><strong>{l.title}{l.tag && <em className={l.id === "strict" ? "is-gift" : ""}>{l.tag}</em>}</strong><small>{l.text}</small></span><Tick/>
        </button></li>)}
      </ul>
    </div>
    <div className="hob-bottom"><button type="button" className="hob-btn" onClick={onNext}>Continue</button></div>
  </>;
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
    <LanguagePicker/>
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
type Engine = typeof import("@/lib/hifz-ai");
type Session = { stream?: MediaStream; stop: () => Promise<unknown> };
const CHUNK = 8; // ayahs checked per session; the next chunk starts on the same mic before this one ends

function Recite({ level, onDone }: { level: CheckingLevel; onDone: (heard: boolean) => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [surah, setSurah] = useState<{ id: number; name: string; count: number } | null>(null);
  const [words, setWords] = useState<WordResult[]>([]);
  const [score, setScore] = useState<TajweedSummary>(() => tajweedToday());
  const [error, setError] = useState("");
  const session = useRef<Session | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const earlier = useRef<WordResult[]>([]); // finished chunks, still shown above the live one
  const surahId = useRef(0);
  const rolling = useRef(false);
  const counted = useRef(0);
  const alive = useRef(true);
  const ended = useRef(false);
  const scroller = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    alive.current = true;
    const off = onTajweedChange(() => { if (alive.current) setScore(tajweedToday()); });
    return () => {
      alive.current = false; off();
      void session.current?.stop().catch(() => {});
      stream.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  // keep the word being recited in view, like the reader
  useEffect(() => {
    const box = scroller.current;
    const cur = box?.querySelector<HTMLElement>(".is-now") ?? box?.querySelector<HTMLElement>(".is-pending");
    if (box && cur) box.scrollTo({ top: Math.max(0, cur.offsetTop - box.clientHeight * 0.35), behavior: "smooth" });
  }, [words]);

  const fail = (e: unknown) => {
    const n = e instanceof Error ? e.name : "";
    setError(n === "NotAllowedError" || n === "SecurityError" ? "Microphone access is off. Allow it in your phone settings, then try again." : "Couldn't start listening. Check your connection and try again.");
    setPhase("error");
    void triggerMicHaptic(false);
  };

  const begin = async () => {
    if (phase === "preparing" || phase === "searching" || phase === "following") return;
    ended.current = false;
    setError(""); setPhase("preparing"); setProgress(0); void triggerMicHaptic(true);
    try {
      const engine = await import("@/lib/hifz-ai");
      await engine.prepareChecker(p => { if (alive.current) setProgress(p); });
      if (!alive.current) return;
      setPhase("searching");
      const search = await engine.startVoiceSearch({ maxSeconds: 15, onError: fail, onAnswer: (a: SearchAnswer) => { if (alive.current) void found(engine, a); } });
      session.current = search;
    } catch (e) { if (alive.current) fail(e); }
  };

  const found = async (engine: Engine, a: SearchAnswer) => {
    if (ended.current) return;
    const m = a.matches[0];
    if (!a.confident || !m) { setPhase("idle"); setError("We couldn't catch that. Try reciting a little more clearly."); void triggerMicHaptic(false); return; }
    void triggerHaptic("medium");
    startTajweedSession();
    await jump(engine, m.now.sura, m.now.aya);
  };

  /** Starts (or moves) the live check to a surah and ayah, reusing the open mic. */
  const jump = async (engine: Engine, sura: number, aya: number) => {
    const chapters = await getChapters().catch(() => []);
    const ch = chapters.find(c => c.id === sura);
    const count = ch?.verses_count ?? aya;
    if (surahId.current !== sura) { earlier.current = []; setWords([]); }
    surahId.current = sura;
    setSurah({ id: sura, name: ch?.name_simple ?? `Surah ${sura}`, count });
    setPhase("following");
    await run(engine, sura, aya, count);
  };

  const run = async (engine: Engine, sura: number, first: number, count: number) => {
    const last = Math.min(count, first + CHUNK - 1);
    const old = session.current;
    try {
      const s: Session = await engine.startSmartRecite({
        passages: [{ sura, first, last }], level, stream: stream.current ?? undefined, keepStream: true, onError: fail,
        onElsewhere: p => { if (alive.current && !ended.current && !rolling.current) { rolling.current = true; earlier.current = []; void jump(engine, p.sura, p.aya).finally(() => { rolling.current = false; }); } },
        onUpdate: (r: CheckResult) => {
          if (!alive.current || ended.current) return;
          noteTajweedResult(r);
          counted.current = earlier.current.filter(judged).length + r.words.filter(judged).length;
          setWords([...earlier.current, ...r.words]);
          const done = r.words.length > 0 && r.reachedIndex >= r.words.length - 1;
          if (done && !rolling.current) {
            if (last < count) {
              // the next ayahs start on the same mic, so the reciter can simply keep going
              rolling.current = true;
              earlier.current = [...earlier.current, ...r.words];
              void run(engine, sura, last + 1, count).finally(() => { rolling.current = false; });
            } else setTimeout(() => void stop(true), 1200); // end of the surah
          }
        },
      });
      stream.current = s.stream ?? stream.current;
      session.current = s;
      if (old && old !== s) void old.stop().then(r => { if (r && typeof r === "object" && "words" in r) noteTajweedResult(r as CheckResult); }).catch(() => {});
    } catch (e) { if (alive.current) fail(e); }
  };

  const stop = async (heard: boolean) => {
    if (ended.current) return;
    ended.current = true;
    void triggerMicHaptic(false);
    const s = session.current; session.current = null;
    if (s) { const r = await s.stop().catch(() => null) as CheckResult | null; if (r && "words" in r) noteTajweedResult(r); }
    stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
    if (alive.current) onDone(heard && counted.current > 0);
  };

  const listening = phase === "searching" || phase === "following";
  const nowIndex = words.findIndex(w => w.status === "in_progress");
  const curAya = ayahOf(words[nowIndex] ?? [...words].reverse().find(w => w.status !== "pending")) || ayahOf(words[0]);
  return <>
    <div className="hob-top">
      <h1 className="hob-title">Recite any ayah you know</h1>
      <p className="hob-sub">{phase === "following" ? "Keep going, Husn is following every word" : "Husn will find it and follow along"}</p>
    </div>
    <div className={`hob-center hob-recite${phase === "following" ? " is-following" : ""}`}>
      {phase === "following" && words.length > 0 ? <>
        <div className="hob-live" ref={scroller} aria-live="polite">
          <p className="hob-ar" lang="ar" dir="rtl">{words.map((w, i) => {
            const aya = ayahOf(w), next = words[i + 1];
            return <span key={w.key}><span className={`is-${w.status}${w.issue ? " has-issue" : ""}${i === nowIndex ? " is-now" : ""}`}>{w.text}</span>{" "}{(!next || ayahOf(next) !== aya) && <span className="hob-mark">{arabicDigits(aya)}</span>}{" "}</span>;
          })}</p>
        </div>
        <p className="hob-place">{surah ? `${surah.name} · Ayah ${curAya}` : ""}</p>
        <LiveScore t={score}/>
      </> : <div className="hob-ayah" aria-live="polite">
        <p className="hob-ar is-hint" lang="ar" dir="rtl">قُلْ هُوَ ٱللَّهُ أَحَدٌ</p>
        <p className="hob-place">{phase === "searching" ? "Listening…" : phase === "following" ? "Found it, keep going" : "Tap and start reciting"}</p>
      </div>}
      <button type="button" className={`hob-orb${listening ? " is-live" : ""}${phase === "following" ? " is-small" : ""}`} onClick={() => listening ? void stop(true) : void begin()} aria-label={listening ? "I'm done" : "Start listening"}>
        <i/><i/><i/><span>{!listening && <MicIcon/>}</span>
      </button>
      {phase === "preparing" && <p className="hob-note">Getting Husn's listener ready · {Math.round(progress * 100)}%</p>}
      {phase === "searching" && <p className="hob-note">Start from any ayah</p>}
      {phase === "following" && <p className="hob-note">Tap the circle when you're done</p>}
      {error && <p className="hob-note is-error" role="alert">{error}</p>}
    </div>
    <div className="hob-bottom">
      <p className="hob-legal"><Lock/> Listened to on your phone · your voice is never saved or sent</p>
      <button type="button" className="hob-link" onClick={() => void stop(false)}>Skip for now</button>
    </div>
  </>;
}
const judged = (w: WordResult) => w.status === "correct" || w.status === "wrong";
function ayahOf(w: WordResult | undefined) { return w ? Number(w.key.split(":")[1]) : 0; }
function arabicDigits(n: number) { return String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[Number(d)]); }

/** Today's tajweed, live while reciting: overall accuracy and each rule once there were enough chances. */
function LiveScore({ t }: { t: TajweedSummary }) {
  return <div className="hob-live-score">
    <div className="hob-live-acc"><b>{t.accuracy ?? "–"}{t.accuracy !== null && <small>%</small>}</b><small>accuracy</small></div>
    <ul>{RULE_FAMILIES.map(r => <li key={r} className={t.rules[r] === null ? "is-wait" : ""}><b>{t.rules[r] === null ? "–" : `${t.rules[r]}%`}</b><small>{RULE_LABELS[r]}</small></li>)}</ul>
  </div>;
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

function NameStep({ name, setName, onNext }: { name: string; setName: (n: string) => void; onNext: () => void }) {
  const save = () => {
    try { if (name.trim()) localStorage.setItem(NAME_KEY, name.trim()); else localStorage.removeItem(NAME_KEY); } catch { /* ignore */ }
    onNext();
  };
  return <>
    <div className="hob-top"><h1 className="hob-title">What should we call you?</h1><p className="hob-sub">So Husn can greet you by name</p></div>
    <div className="hob-center">
      <input className="hob-name" value={name} onChange={e => { const v = e.target.value.slice(0, 40); setName(v.charAt(0).toUpperCase() + v.slice(1)); }} autoCapitalize="words" placeholder="Your name" autoComplete="given-name" aria-label="Your name" onKeyDown={e => { if (e.key === "Enter") save(); }}/>
      <p className="hob-note">{name.trim() ? `Assalamu alaikum, ${name.trim()}` : "Skip it and we'll simply call you friend"}</p>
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
    const loc = await resolveLocation(false, true).catch(() => null);
    setBusy(false);
    if (loc) setLoc(loc); else { setError("Couldn't get your location. You can type a city instead."); setTyping(true); }
  };
  const find = async () => {
    if (!query.trim()) return;
    setBusy(true); setError("");
    const loc = await lookupCity(query).catch(() => null);
    setBusy(false);
    if (loc) { setLoc(loc); setTyping(false); } else setError("We couldn't find that city. Try the city name on its own, or add the country.");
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
      {!label && !typing && <div className="hob-sample" aria-label="Example prayer times">
        <p className="hob-city">Example</p>
        <p className="hob-next">Asr <span>in 1h 12m</span></p>
        <p className="hob-sub">3:24 PM</p>
        <ul className="hob-times">{[["Fajr", "5:28"], ["Dhuhr", "11:58"], ["Asr", "3:24"], ["Maghrib", "4:46"], ["Isha", "6:04"]].map(([n, t]) => <li key={n}><small>{n}</small><b>{t}</b></li>)}</ul>
        <p className="hob-note">Your own times appear once we know your city.</p>
      </div>}
      {label && <>
        <p className="hob-city">{label}</p>
        {next ? <p className="hob-next">{PRAYER_LABELS[next.id]} <span>{inText}</span></p> : <p className="hob-next is-small">Today's prayers</p>}
        {next && <p className="hob-sub">{next.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p>}
        {slots && <ul className="hob-times">{slots.filter(s => s.id !== "sunrise").map(s => <li key={s.id}><small>{PRAYER_LABELS[s.id]}</small><b>{s.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "")}</b></li>)}</ul>}
      </>}
      {typing && <form className="hob-search" onSubmit={e => { e.preventDefault(); void find(); }}>
        <Search/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="City, and country if you like" aria-label="City" autoFocus/>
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
function Tick() { return <svg className="hob-tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>; }
function MoonIcon() { return <Svg><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/></Svg>; }
