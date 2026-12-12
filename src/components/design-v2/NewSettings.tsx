/* New-design (dark) Profile and Settings, from the owner's approved mockups. Profile is the entry (the avatar on
   every page opens it): sign in to back up progress (Apple, Google or a 6-digit email code through Supabase
   auth), account and delete account, then Settings with Display, Reminders, Prayer times, Data and About.
   Every setting reads and writes the same stores as the classic Settings page. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import {
  ALargeSmall, Bell, BookOpen, CloudUpload, Lock, Check, ChevronLeft, ChevronRight, Database, FileText, Flame, Heart, Highlighter, Info,
  Languages, LogOut, Mail, MapPin, Mic, ScrollText, Settings2, Sparkles, Star, Sun, Moon, Trash2, Type, UserRound, Vibrate, Volume2, GraduationCap, Scale,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { KidModeSetup } from "./KidMode";
import { ClassesPanel, useSignedIn } from "./Classes";
import { Switch } from "@/components/ui/switch";
import { HomeSky } from "@/components/home/HomeSky";
import { VoiceLabUnlock } from "@/components/VoiceLabUnlock";
import { HusnLogo } from "./HusnLogo";
import { useHomeDemo, setHomeDemo } from "./design-gate";
import { getDisplay, setDisplay, triggerHaptic, triggerTick, type DisplayPrefs } from "@/lib/theme";
import { getLifetime, getStreak, resetAllProgress, resetToday } from "@/lib/storage";
import {
  getNotificationPrefs, setNotificationPrefs, requestNotificationPermission, checkNotificationPermission, applyReminders,
  scheduleReminder, cancelReminder, isNativePlatform, getJumuahNotificationEnabled, setJumuahNotificationEnabled,
  scheduleJumuahNotification, cancelJumuahNotification, type NotificationPrefs, type Reminder,
} from "@/lib/notifications";
import { getPrayerSettings, setPrayerSettings, lookupCity, resolveLocation, CALC_METHODS, type PrayerSettings } from "@/lib/prayer-times";
import { rescheduleAdhanNotifications } from "@/lib/adhan-notifications";
import {
  getPeriodNotificationsEnabled, getSunnahNotificationEnabled, setPeriodNotificationsEnabled, setStreakNotificationsEnabled,
  setMistakesNotificationEnabled, getMistakesNotificationEnabled, setSunnahNotificationEnabled, getStreakNotificationsEnabled,
} from "@/lib/smart-notifications";
import { requestAppReview } from "@/lib/rate-app";
import { loadState as loadHifz } from "@/lib/hifz";
import { loadState as loadArabic, LESSONS, lessonStatus, localDay } from "@/lib/arabic";
import { deleteMyAccount } from "@/lib/account.functions";
import { deleteSamples } from "@/components/recite/sample-client";
import "./library.css";
import "./settings-v2.css";

const APP_VERSION = "1.0.3";
const CONTACT_EMAIL = "msalahi536@gmail.com";
const READER_PREFS_KEY = "quran-v2:preferences";
const LANG_NAMES: Record<string, string> = { en: "English", ar: "العربية", ur: "اردو", id: "Bahasa Indonesia", ms: "Bahasa Melayu", tr: "Türkçe", fr: "Français", bn: "বাংলা", es: "Español", de: "Deutsch" };

type View = "profile" | "account" | "settings" | "display" | "reminders" | "prayer" | "data" | "about" | "classes";

/* ---------------- shared pieces ---------------- */

function readLocal(key: string) { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } }

function Page({ title, back, backLabel = "Back", children, footer }: { title: string; back: () => void; backLabel?: string; children: ReactNode; footer?: ReactNode }) {
  return <><HomeSky tone="quran"/><main className="new-library st2-page">
    <div className="nl-top"><button type="button" className="nl-circle" aria-label={backLabel} onClick={() => { void triggerTick(); back(); }}><ChevronLeft/></button></div>
    <h1 className="nl-title">{title}</h1>
    {children}
    {footer}
  </main></>;
}

function Group({ label, children }: { label?: string; children: ReactNode }) {
  return <section className="st2-section">{label && <h2>{label}</h2>}<div className="st2-group">{children}</div></section>;
}

function Row({ icon, label, sub, value, onClick, danger = false, tag }: { icon?: ReactNode; label: string; sub?: string; value?: string; onClick?: () => void; danger?: boolean; tag?: string }) {
  const body = <>{icon && <span className="st2-icon">{icon}</span>}<span className="st2-main"><strong>{label}{tag && <em>{tag}</em>}</strong>{sub && <small>{sub}</small>}</span>{value && <span className="st2-value">{value}</span>}{onClick && <ChevronRight className="st2-chev"/>}</>;
  return onClick
    ? <button type="button" className={`st2-row${danger ? " is-danger" : ""}`} onClick={() => { void triggerTick(); onClick(); }}>{body}</button>
    : <div className={`st2-row${danger ? " is-danger" : ""}`}>{body}</div>;
}

function Toggle({ icon, label, sub, value, onChange }: { icon?: ReactNode; label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return <div className="st2-row">
    {icon && <span className="st2-icon">{icon}</span>}
    <span className="st2-main"><strong>{label}</strong>{sub && <small>{sub}</small>}</span>
    <Switch checked={value} onCheckedChange={v => { void triggerTick(); onChange(v); }} aria-label={label}/>
  </div>;
}

/** Bottom sheet: slides up, swipe down or tap outside to close. */
function Sheet({ open, close, children, label }: { open: boolean; close: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current; if (!el || !open) return;
    const onSwipe = () => close();
    el.addEventListener("dv-swipe-close", onSwipe);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { el.removeEventListener("dv-swipe-close", onSwipe); window.removeEventListener("keydown", onKey); };
  }, [open, close]);
  if (!open) return null;
  return <div className="st2-scrim" onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="st2-sheet" role="dialog" aria-modal="true" aria-label={label} data-swipe-close="" ref={ref}><i className="st2-grab" aria-hidden="true"/>{children}</div>
  </div>;
}

function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void supabase.auth.getUser().then(({ data }) => { if (alive) { setUser(data.user ?? null); setReady(true); } }).catch(() => { if (alive) setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  return { user, ready };
}

const providerName = (u: User) => {
  const p = u.app_metadata?.provider;
  return p === "apple" ? "Apple" : p === "google" ? "Google" : "Email";
};

/* ---------------- entry ---------------- */

export function NewSettings() {
  const [view, setView] = useState<View>("profile");
  const navigate = useNavigate();
  useEffect(() => { document.querySelector(".st2-page")?.scrollTo({ top: 0 }); }, [view]);
  const go = (v: View) => setView(v);
  const home = () => { if (window.history.length > 1) window.history.back(); else void navigate({ to: "/app" }); };
  switch (view) {
    case "profile": return <ProfilePage back={home} go={go}/>;
    case "account": return <AccountPage back={() => go("profile")}/>;
    case "classes": return <ClassesPage back={() => go("settings")}/>;
    case "settings": return <SettingsPage back={() => go("profile")} go={go}/>;
    case "display": return <DisplayPage back={() => go("settings")}/>;
    case "reminders": return <RemindersPage back={() => go("settings")}/>;
    case "prayer": return <PrayerPage back={() => go("settings")}/>;
    case "data": return <DataPage back={() => go("settings")}/>;
    case "about": return <AboutPage back={() => go("settings")}/>;
  }
}

/* ---------------- profile ---------------- */

function useStats() {
  const demo = useHomeDemo();
  const [s, setS] = useState({ streak: 0, adhkar: 0, pages: 0, lesson: 1, level: "standard", lang: "en", name: "" });
  useEffect(() => {
    const hifz = loadHifz();
    const pages = hifz ? Object.values(hifz.pages).filter(r => r.stage === "sabqi" || r.stage === "manzil").length : 0;
    let lesson = 1;
    try { const a = loadArabic(localDay()); lesson = Math.min(30, LESSONS.filter(l => lessonStatus(a, l) === "passed").length + 1); } catch { /* new device */ }
    let level = "standard";
    try { const p = JSON.parse(readLocal(READER_PREFS_KEY) || "null") as { level?: string; strictHarakat?: boolean } | null; level = p?.level ?? (p?.strictHarakat ? "strict" : "standard"); } catch { /* default */ }
    setS({ streak: getStreak().current, adhkar: getLifetime().total, pages, lesson, level, lang: readLocal("husn:language") || "en", name: readLocal("husn:name") });
  }, []);
  return demo ? { ...s, streak: 21, adhkar: 1240, pages: 108, name: s.name || "Ahmed" } : s;
}

function ProfilePage({ back, go }: { back: () => void; go: (v: View) => void }) {
  const { user, ready } = useUser();
  const st = useStats();
  const [emailOpen, setEmailOpen] = useState(false);
  const [error, setError] = useState("");
  const full = (user?.user_metadata?.["full_name"] ?? user?.user_metadata?.["name"]) as string | undefined;
  const name = st.name || full || "Friend";
  const oauth = async (provider: "apple" | "google") => {
    setError(""); void triggerHaptic("light");
    const { error: e } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/app/settings` } });
    if (e) setError(`Sign in with ${provider === "apple" ? "Apple" : "Google"} isn't switched on yet. Try email for now.`);
  };
  const level = st.level === "strict" ? "Strict" : st.level === "beginner" ? "Beginner" : "Standard";
  return <Page title="Profile" back={back} backLabel="Close profile">
    <div className="st2-who">
      <span className="st2-avatar">{name.charAt(0).toUpperCase() || <UserRound/>}</span>
      <span><strong>{name.charAt(0).toUpperCase() + name.slice(1)}</strong>
        <small>{!ready ? " " : user ? <><Check/>{user.email ?? providerName(user)}</> : "Not signed in"}</small></span>
    </div>

    {ready && !user && <section className="st2-backup">
      <strong>Back up your progress</strong>
      <p>Keep your adhkar, hifz and Arabic progress if you change phones.</p>
      <button type="button" className="st2-auth is-apple" onClick={() => void oauth("apple")}><AppleMark/>Continue with Apple</button>
      <button type="button" className="st2-auth" onClick={() => void oauth("google")}><GoogleMark/>Continue with Google</button>
      <button type="button" className="st2-auth" onClick={() => { void triggerTick(); setEmailOpen(true); }}><Mail/>Continue with email</button>
      {error && <p className="st2-error" role="status">{error}</p>}
    </section>}
    {ready && !user && <p className="st2-hint">Everything still works without an account.</p>}

    <div className="st2-stats">
      <div><b>{st.streak}-day</b><small>streak</small></div>
      <div><b>{st.adhkar.toLocaleString()}</b><small>adhkar</small></div>
      <div><b>{st.pages}</b><small>pages memorized</small></div>
    </div>

    <div className="st2-group st2-section">
      <Row icon={<Mic/>} label="Recitation level" sub={level} tag={level === "Strict" ? "Free until Ramadan" : undefined}/>
      <Row icon={<Languages/>} label="Language" value={LANG_NAMES[st.lang] ?? "English"}/>
      <Row icon={<GraduationCap/>} label="Arabic progress" value={`Lesson ${st.lesson} of 30`}/>
      {user && <Row icon={<UserRound/>} label="Account" onClick={() => go("account")}/>}
      <Row icon={<Settings2/>} label="Settings" onClick={() => go("settings")}/>
    </div>
    <EmailSheet open={emailOpen} close={() => setEmailOpen(false)}/>
  </Page>;
}

function AppleMark() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.1-1.2 2.9-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.4-1-2.4-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z"/></svg>; }
function GoogleMark() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3zM12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22zm-5.6-8c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.6L6.4 14zM12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.8 9.4 6 12 6z"/></svg>; }

function EmailSheet({ open, close }: { open: boolean; close: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const codeRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => { if (!open) { setStep("email"); setCode(""); setError(""); } }, [open]);
  useEffect(() => { if (step === "code") setTimeout(() => codeRef.current?.focus(), 250); }, [step]);
  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Enter a valid email address."); return; }
    setBusy(true); setError("");
    const { error: e } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (e) { setError("The code couldn't be sent. Please try again in a minute."); return; }
    void triggerHaptic("light"); setStep("code");
  };
  const verify = async (token: string) => {
    setBusy(true); setError("");
    const { error: e } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: "email" });
    setBusy(false);
    if (e) { setError("That code didn't work. Check it, or send a new one."); setCode(""); void triggerHaptic("heavy"); return; }
    void triggerHaptic("double"); close();
  };
  return <Sheet open={open} close={close} label="Sign in with email">
    {step === "email" ? <>
      <h2>Sign in with email</h2>
      <label className="st2-field"><Mail/><input type="email" inputMode="email" autoComplete="email" autoCapitalize="off" placeholder="you@email.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void send(); }} aria-label="Email address"/></label>
      {error && <p className="st2-error" role="status">{error}</p>}
      <button type="button" className="st2-btn" disabled={busy} onClick={() => void send()}>{busy ? "Sending…" : "Send code"}</button>
    </> : <>
      <h2>Check your inbox</h2>
      <p className="st2-sheet-sub">We sent a 6-digit code to {email.trim()}</p>
      <label className="st2-code" onClick={() => codeRef.current?.focus()}>
        <input ref={codeRef} value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="6-digit code"
          onChange={e => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6) void verify(v); }}/>
        {Array.from({ length: 6 }, (_, i) => <span key={i} className={i === code.length ? "is-now" : ""}>{code[i] ?? ""}</span>)}
      </label>
      {error && <p className="st2-error" role="status">{error}</p>}
      <button type="button" className="st2-link" disabled={busy} onClick={() => void send()}>{busy ? "…" : "Resend code"}</button>
    </>}
  </Sheet>;
}

/* ---------------- account ---------------- */

function BackupGroup() {
  const [last, setLast] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const read = () => void import("@/lib/backup").then((m) => setLast(m.lastBackupAt()));
    read();
    window.addEventListener("husn:backup-update", read);
    return () => window.removeEventListener("husn:backup-update", read);
  }, []);
  const now = async () => {
    setBusy(true); setFailed(false);
    const { syncBackup, lastBackupAt } = await import("@/lib/backup");
    const ok = await syncBackup();
    setBusy(false); setFailed(!ok); setLast(lastBackupAt());
  };
  const when = last ? new Date(last).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Not yet";
  return <Group label="Backup">
    <Row icon={<CloudUpload/>} label={busy ? "Backing up…" : "Back up now"} value={failed ? "Didn't work, try again" : when} onClick={busy ? undefined : () => void now()}/>
  </Group>;
}

function AccountPage({ back }: { back: () => void }) {
  const { user, ready } = useUser();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (ready && !user) { const t = setTimeout(back, 800); return () => clearTimeout(t); } }, [ready, user]);
  const signOut = async () => { void triggerHaptic("light"); await supabase.auth.signOut(); back(); };
  const remove = async () => {
    setBusy(true); setError("");
    try {
      try { await deleteSamples(); } catch { /* no recordings */ }
      await deleteMyAccount();
      await supabase.auth.signOut();
      void triggerHaptic("heavy"); back();
    } catch { setError("The account couldn't be deleted. Please try again."); setBusy(false); }
  };
  return <Page title="Account" back={back}>
    {user && <>
      <Group label="Account">
        <Row label="Email" value={user.email ?? "Not shared"}/>
        <Row label="Signed in with" value={providerName(user)}/>
      </Group>
      <BackupGroup/>
      <Group label="Session">
        <Row icon={<LogOut/>} label="Sign out" onClick={() => void signOut()}/>
      </Group>
      <Group label="Danger zone">
        <Row icon={<Trash2/>} label="Delete account" onClick={() => setConfirm(true)} danger/>
      </Group>
      <p className="st2-note">Deletes your account and anything it saved online, like your progress backup and recitation reports. Progress on this phone stays.</p>
    </>}
    <Sheet open={confirm} close={() => setConfirm(false)} label="Delete account">
      <h2>Delete account?</h2>
      <p className="st2-sheet-sub">This permanently erases your account and what it saved online. Your progress on this phone stays.</p>
      {error && <p className="st2-error" role="status">{error}</p>}
      <button type="button" className="st2-btn is-danger" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete"}</button>
      <button type="button" className="st2-link" onClick={() => setConfirm(false)}>Cancel</button>
    </Sheet>
  </Page>;
}

/* ---------------- settings hub ---------------- */

function useDisplay() {
  const [d, setD] = useState<DisplayPrefs>(getDisplay);
  const update = (patch: Partial<DisplayPrefs>) => { const n = { ...getDisplay(), ...patch }; setD(n); setDisplay(n); window.dispatchEvent(new Event("adhkar:display-update")); };
  return [d, update] as const;
}

function SettingsPage({ back, go }: { back: () => void; go: (v: View) => void }) {
  const [d, update] = useDisplay();
  const [prayer, setPrayer] = useState<PrayerSettings>(getPrayerSettings);
  const demo = useHomeDemo();
  const navigate = useNavigate();
  const method = prayer.source === "jakim" ? "JAKIM" : CALC_METHODS.find(m => m.id === prayer.method)?.name ?? "Auto";
  const [kidOpen, setKidOpen] = useState(false);
  return <Page title="Settings" back={back}>
    <Sheet open={kidOpen} close={() => setKidOpen(false)} label="Kid mode"><h2>Kid mode</h2><KidModeSetup done={() => setKidOpen(false)}/></Sheet>
    <Group label="Appearance">
      <Row icon={<ALargeSmall/>} label="Display" sub="Text size and what to show" onClick={() => go("display")}/>
      <Row icon={<BookOpen/>} label="Personalize mushaf" onClick={() => { try { localStorage.removeItem("quran-v2:personalized"); } catch { /* blocked */ } void navigate({ to: "/app/quran", search: { s: 1 } as never }); }}/>
    </Group>
    <Group label="Qur'an">
      <Toggle icon={<Languages/>} label="Show translation" value={d.showTranslation} onChange={v => update({ showTranslation: v })}/>
      <Toggle icon={<Type/>} label="Show transliteration" value={d.showTransliteration} onChange={v => update({ showTransliteration: v })}/>
      <Toggle icon={<Highlighter/>} label="Word-by-word highlighting" value={d.quranWordHighlight} onChange={v => update({ quranWordHighlight: v })}/>
      <Toggle icon={<ScrollText/>} label="Follow recitation" value={d.quranAutoScroll} onChange={v => update({ quranAutoScroll: v })}/>
    </Group>
    <Group label="Prayer times">
      <Row icon={<MapPin/>} label="Location" value={prayer.location?.label.split(",")[0] ?? "Not set"} onClick={() => go("prayer")}/>
      <Row icon={<BookOpen/>} label="Calculation method" value={method.replace(/ \(.*\)$/, "")} onClick={() => go("prayer")}/>
      {prayer.source !== "jakim" && <Toggle icon={<Scale/>} label="Hanafi Asr" value={prayer.hanafi} onChange={v => { const n = { ...getPrayerSettings(), hanafi: v }; setPrayer(n); setPrayerSettings(n); void rescheduleAdhanNotifications(n); }}/>}
      <Row icon={<Volume2/>} label="Adhan sounds" sub="Set for each prayer on the Salah page" onClick={() => void navigate({ to: "/app/salah" })}/>
    </Group>
    <Group label="Family">
      <Row icon={<Lock/>} label="Kid mode" sub="Lock the app to the Quran with a PIN" onClick={() => setKidOpen(true)}/>
      <Row icon={<GraduationCap/>} label="Classes" sub="Join a teacher's class, or teach one" onClick={() => go("classes")}/>
    </Group>
    <Group label="Support and feedback">
      <Row icon={<Bell/>} label="Reminders" onClick={() => go("reminders")}/>
      <Toggle icon={<Vibrate/>} label="Vibration on tap" value={d.haptics} onChange={v => update({ haptics: v })}/>
      <Row icon={<Database/>} label="Data" onClick={() => go("data")}/>
      <Row icon={<Info/>} label="About" onClick={() => go("about")}/>
    </Group>
    <Group label="Preview">
      <Toggle icon={<Sparkles/>} label="Demo data" sub="Sample numbers on Home. Your real progress stays." value={demo} onChange={setHomeDemo}/>
    </Group>
  </Page>;
}

/* ---------------- display ---------------- */

function DisplayPage({ back }: { back: () => void }) {
  const [d, update] = useDisplay();
  const navigate = useNavigate();
  return <Page title="Display" back={back}>
    <Group label="Live preview">
      <div className={`st2-preview${d.arabicLarge ? " is-large" : ""}`}>
        {d.showArabic && <p lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>}
        {d.showTransliteration && <small className="is-tr">Bismillāhir-raḥmānir-raḥīm</small>}
        {d.showTranslation && <small>In the name of Allah, the Most Compassionate, the Most Merciful</small>}
      </div>
    </Group>
    <Group label="Arabic text size">
      <div className="st2-size">
        <span className="is-small">A</span>
        <div className="st2-size-track" role="radiogroup" aria-label="Arabic text size">
          {[false, true].map(large => <button key={String(large)} type="button" role="radio" aria-checked={d.arabicLarge === large} aria-label={large ? "Large" : "Standard"} className={d.arabicLarge === large ? "is-on" : ""} onClick={() => { void triggerTick(); update({ arabicLarge: large }); }}/>)}
          <i style={{ left: d.arabicLarge ? "100%" : "0%" }} aria-hidden="true"/>
        </div>
        <span className="is-big">A</span>
      </div>
    </Group>
    <Group label="Preferences">
      <Row icon={<BookOpen/>} label="Personalize mushaf" onClick={() => { try { localStorage.removeItem("quran-v2:personalized"); } catch { /* blocked */ } void navigate({ to: "/app/quran", search: { s: 1 } as never }); }}/>
      <Toggle icon={<Languages/>} label="Show Arabic" value={d.showArabic} onChange={v => update({ showArabic: v })}/>
      <Toggle icon={<Languages/>} label="Show translation" value={d.showTranslation} onChange={v => update({ showTranslation: v })}/>
      <Toggle icon={<Type/>} label="Show transliteration" value={d.showTransliteration} onChange={v => update({ showTransliteration: v })}/>
    </Group>
  </Page>;
}

/* ---------------- reminders ---------------- */

const fmt = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

function RemindersPage({ back }: { back: () => void }) {
  const [native, setNative] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [prefs, setPrefs] = useState<NotificationPrefs>(getNotificationPrefs);
  const [jumuah, setJumuah] = useState(getJumuahNotificationEnabled);
  const [sunnah, setSunnah] = useState(getSunnahNotificationEnabled);
  const [period, setPeriod] = useState(getPeriodNotificationsEnabled);
  const [streak, setStreak] = useState(getStreakNotificationsEnabled);
  const [mistakes, setMistakes] = useState(getMistakesNotificationEnabled);
  const prayer = getPrayerSettings();
  useEffect(() => {
    setNative(isNativePlatform());
    let alive = true;
    void checkNotificationPermission().then(v => { if (alive) { setAllowed(v); if (v) void applyReminders(getNotificationPrefs()); } });
    return () => { alive = false; };
  }, []);
  const enable = async () => {
    setError("");
    const r = await requestNotificationPermission();
    if (r.granted) { setAllowed(true); await applyReminders(prefs); if (getJumuahNotificationEnabled()) await scheduleJumuahNotification(); }
    else setError(r.reason === "denied" ? "Notifications are off for Husn. Turn them on in your phone's Settings." : "Notifications aren't available on this device.");
  };
  const save = (n: NotificationPrefs) => { setPrefs(n); setNotificationPrefs(n); };
  const updateReminder = async (id: number, patch: Partial<Reminder>) => {
    const n = { ...prefs, reminders: prefs.reminders.map(r => r.id === id ? { ...r, ...patch } : r) };
    save(n);
    const r = n.reminders.find(x => x.id === id); if (!r) return;
    if (r.enabled && allowed) { const res = await scheduleReminder(r); if (!res.ok) setError(`Couldn't schedule "${r.label}".`); } else await cancelReminder(r.id);
  };
  const add = () => {
    const r: Reminder = { id: prefs.nextId, label: "Reminder", hour: new Date().getHours(), minute: 0, enabled: true };
    save({ reminders: [...prefs.reminders, r], nextId: prefs.nextId + 1 });
    if (allowed) void scheduleReminder(r);
  };
  const remove = async (id: number) => { await cancelReminder(id); save({ ...prefs, reminders: prefs.reminders.filter(r => r.id !== id) }); };

  return <Page title="Reminders" back={back}>
    {!native ? <p className="st2-note is-top">Reminders work in the Husn app on your phone, where they arrive as notifications even offline.</p>
      : allowed === false ? <section className="st2-backup">
        <strong>Turn on reminders</strong>
        <p>Husn reminds you on your phone at the times you choose. No internet needed.</p>
        <button type="button" className="st2-auth is-apple" onClick={() => void enable()}><Bell/>Allow notifications</button>
        {error && <p className="st2-error" role="status">{error}</p>}
      </section> : allowed && <>
        <Group label="Daily alerts">
          {prefs.reminders.map((r, i) => {
            const smart = r.id === 1 || r.id === 2;
            const follows = smart && !r.customTime && !!prayer.location;
            return <div key={r.id} className="st2-row">
              <span className="st2-icon">{i % 2 === 0 ? <Sun/> : <Moon/>}</span>
              <span className="st2-main">
                {smart ? <strong>{r.label}</strong> : <input className="st2-inline" value={r.label} aria-label="Reminder name" onChange={e => void updateReminder(r.id, { label: e.target.value })}/>}
                <small>
                  {follows ? (r.id === 1 ? "5 min after Fajr" : "5 min after Asr") : <input type="time" className="st2-time" value={fmt(r.hour, r.minute)} aria-label={`${r.label} time`} onChange={e => { const [h, m] = e.target.value.split(":").map(Number); void updateReminder(r.id, { hour: h || 0, minute: m || 0 }); }}/>}
                  {smart && prayer.location && <button type="button" className="st2-mini" onClick={() => void updateReminder(r.id, { customTime: !r.customTime })}>{follows ? "Set a time" : "Follow prayer times"}</button>}
                  {!smart && <button type="button" className="st2-mini" onClick={() => void remove(r.id)}>Remove</button>}
                </small>
              </span>
              <Switch checked={r.enabled} onCheckedChange={v => { void triggerTick(); void updateReminder(r.id, { enabled: v }); }} aria-label={r.label}/>
            </div>;
          })}
          <button type="button" className="st2-row st2-add" onClick={() => { void triggerTick(); add(); }}>+ Add a reminder</button>
        </Group>
        <Group label="Gentle nudges">
          <Toggle icon={<Sun/>} label="Jumu'ah" sub="Friday morning sunnahs" value={jumuah} onChange={v => { setJumuah(v); setJumuahNotificationEnabled(v); void (v ? scheduleJumuahNotification() : cancelJumuahNotification()); }}/>
          <Toggle icon={<Sparkles/>} label="Sunnah of the day" sub="A sunnah to revive each morning" value={sunnah} onChange={v => { setSunnah(v); setSunnahNotificationEnabled(v); }}/>
          <Toggle icon={<Flame/>} label="Streak reminder" sub="An evening nudge if your streak is at risk" value={streak} onChange={v => { setStreak(v); setStreakNotificationsEnabled(v); }}/>
          <Toggle icon={<BookOpen/>} label="Recitation review" sub="When words from your recitations need fixing" value={mistakes} onChange={v => { setMistakes(v); setMistakesNotificationEnabled(v); }}/>
          <Toggle icon={<Heart/>} label="Period Companion" sub="Only if you use the Period Companion" value={period} onChange={v => { setPeriod(v); setPeriodNotificationsEnabled(v); }}/>
        </Group>
        <p className="st2-note">Hifz reminders are set on the Hifz page.</p>
        {error && <p className="st2-error" role="status">{error}</p>}
      </>}
  </Page>;
}

/* ---------------- prayer times ---------------- */

function PrayerPage({ back }: { back: () => void }) {
  const [p, setP] = useState<PrayerSettings>(getPrayerSettings);
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const update = (patch: Partial<PrayerSettings>) => { const n = { ...getPrayerSettings(), ...patch }; setP(n); setPrayerSettings(n); void rescheduleAdhanNotifications(n); };
  const useMine = async () => { setBusy(true); setMsg(""); const loc = await resolveLocation(true); setBusy(false); if (!loc) { setMsg("We couldn't get your location. Type a city instead."); return; } update({ location: loc }); void triggerHaptic("light"); };
  const search = async () => { if (!city.trim()) return; setBusy(true); setMsg(""); const loc = await lookupCity(city); setBusy(false); if (!loc) { setMsg("We couldn't find that place. Try a city and country."); return; } update({ location: loc }); setCity(""); void triggerHaptic("light"); };
  const chosen = p.source === "jakim" ? "jakim" : String(p.method);
  return <Page title="Prayer times" back={back}>
    <Group>
      <div className="st2-row">
        <span className="st2-icon"><MapPin/></span>
        <span className="st2-main"><strong>{p.location?.label ?? "No location yet"}</strong></span>
        <button type="button" className="st2-mini is-pill" disabled={busy} onClick={() => void useMine()}>{busy ? "…" : "Use my location"}</button>
      </div>
      <label className="st2-row st2-city"><input value={city} onChange={e => setCity(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void search(); }} placeholder="Or type a city" aria-label="City"/>{city.trim() && <button type="button" className="st2-mini is-pill" onClick={() => void search()}>Set</button>}</label>
    </Group>
    {msg && <p className="st2-error" role="status">{msg}</p>}
    <Group label="Calculation method">
      {[...CALC_METHODS.map(m => ({ id: String(m.id), name: m.name })), { id: "jakim", name: "JAKIM Malaysia" }].map(m =>
        <button key={m.id} type="button" className="st2-row st2-pick" aria-pressed={chosen === m.id} onClick={() => { void triggerTick(); update(m.id === "jakim" ? { source: "jakim" } : { source: "aladhan", method: Number(m.id) }); }}>
          <span className="st2-main"><strong>{m.name}</strong></span>{chosen === m.id && <Check className="st2-check"/>}
        </button>)}
    </Group>
    {p.source !== "jakim" && <Group label="Asr school">
      <div className="st2-seg" style={{ ["--i" as string]: p.hanafi ? 1 : 0 }}>
        <span aria-hidden="true"/>
        <button type="button" aria-pressed={!p.hanafi} className={!p.hanafi ? "is-on" : ""} onClick={() => { void triggerTick(); update({ hanafi: false }); }}>Standard</button>
        <button type="button" aria-pressed={p.hanafi} className={p.hanafi ? "is-on" : ""} onClick={() => { void triggerTick(); update({ hanafi: true }); }}>Hanafi</button>
      </div>
    </Group>}
  </Page>;
}

/* ---------------- data ---------------- */

function DataPage({ back }: { back: () => void }) {
  const [ask, setAsk] = useState<"today" | "all" | null>(null);
  const [note, setNote] = useState("");
  const run = () => {
    if (ask === "today") { resetToday(); window.dispatchEvent(new Event("adhkar:streak-update")); setNote("Today's progress was reset."); }
    if (ask === "all") { resetAllProgress(); setNote("All progress was reset."); }
    void triggerHaptic("heavy"); setAsk(null);
  };
  return <Page title="Data" back={back}>
    <Group>
      <Row label="Reset today's progress" sub="Clears today's adhkar, tasbih and checklist" danger onClick={() => setAsk("today")}/>
      <Row label="Reset all progress" sub="Every day's counts, your streak and lifetime totals" danger onClick={() => setAsk("all")}/>
    </Group>
    <p className="st2-note">Hifz and Arabic progress aren't affected. Progress lives on this phone.</p>
    {note && <p className="st2-note is-ok" role="status">{note}</p>}
    <Sheet open={!!ask} close={() => setAsk(null)} label="Confirm reset">
      <h2>{ask === "all" ? "Reset all progress?" : "Reset today's progress?"}</h2>
      <p className="st2-sheet-sub">{ask === "all" ? "This wipes every day's counts, your streak and lifetime totals. It can't be undone." : "This clears today's adhkar, tasbih and checklist."}</p>
      <button type="button" className={`st2-btn${ask === "all" ? " is-danger" : ""}`} onClick={run}>Reset</button>
      <button type="button" className="st2-link" onClick={() => setAsk(null)}>Cancel</button>
    </Sheet>
  </Page>;
}

/* ---------------- about ---------------- */

function AboutPage({ back }: { back: () => void }) {
  return <Page title="About" back={back}>
    <div className="st2-about"><HusnLogo className="st2-logo"/><span className="st2-version">Husn · Version <VoiceLabUnlock version={APP_VERSION}/></span></div>
    <Group>
      <Row icon={<Star/>} label="Rate the app" onClick={() => void requestAppReview()}/>
      <a className="st2-row" href={`mailto:${CONTACT_EMAIL}`}><span className="st2-icon"><Mail/></span><span className="st2-main"><strong>Contact and feedback</strong></span><ChevronRight className="st2-chev"/></a>
      <Link className="st2-row" to="/app/privacy"><span className="st2-icon"><FileText/></span><span className="st2-main"><strong>Privacy policy</strong></span><ChevronRight className="st2-chev"/></Link>
      <Link className="st2-row" to="/app/terms"><span className="st2-icon"><FileText/></span><span className="st2-main"><strong>Terms of service</strong></span><ChevronRight className="st2-chev"/></Link>
      <Link className="st2-row" to="/app/licenses"><span className="st2-icon"><FileText/></span><span className="st2-main"><strong>Open-source licenses</strong></span><ChevronRight className="st2-chev"/></Link>
      <Link className="st2-row" to="/app/acknowledgements"><span className="st2-icon"><Heart/></span><span className="st2-main"><strong>Acknowledgements</strong></span><ChevronRight className="st2-chev"/></Link>
    </Group>
    <p className="st2-note is-center">Every dhikr and du'a in Husn is from authentic narrations, with its source on each card.</p>
  </Page>;
}

function ClassesPage({ back }: { back: () => void }) {
  const signedIn = useSignedIn();
  return <Page title="Classes" back={back}><ClassesPanel signedIn={signedIn}/></Page>;
}
