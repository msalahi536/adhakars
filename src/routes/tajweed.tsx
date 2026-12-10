import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Check, CheckCircle2, ChevronRight, Loader2, Mic, Search, UserRound } from "lucide-react";
import { toast } from "sonner";
import { StudentMarkLegend } from "@/components/quran-v2/StudentMarkLegend";
import { UnifiedReader } from "@/components/quran-v2/UnifiedReader";
import { matchesSurahSearch } from "@/components/quran-v2/reader-rules";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { reciteChaptersOptions } from "@/lib/recite/data";
import {
  groupTeacherNotes,
  hasUnreadTeacherNotes,
  readTajweedProfile,
  TAJWEED_NOTES_SEEN_KEY,
  tajweedResultCounts,
  writeTajweedProfile,
  type TajweedDispute,
  type TajweedFeedbackSession,
  type TajweedProfile,
  type TajweedSaveState,
  type TajweedSessionStart,
  type TajweedTake,
  type TeacherWordLabel,
} from "@/lib/tajweed-beta";
import { disputeTajweedWord, readTajweedFeedback, registerTajweedTester, renameTajweedTester, startTajweedSession } from "@/lib/tajweed-beta.functions";
import { flushTajweedOutbox, saveTajweedTake } from "@/lib/tajweed-outbox";
import "./tajweed.css";

type Search = { teacher?: string };
type Summary = { sessionId: string; words: number; red: number; grey: number; gold: number; status: "saving" | "saved" | "queued" | "error" };

export const Route = createFileRoute("/tajweed")({
  validateSearch: (search: Record<string, unknown>): Search => typeof search.teacher === "string" && search.teacher.trim() ? { teacher: search.teacher.trim().slice(0, 100) } : {},
  head: () => ({
    meta: [
      { title: "Tajweed Beta | Sahih Al-Adhkar" },
      { name: "description", content: "A private teacher-invited Tajweed beta: recite Quran, receive word-level feedback and share takes securely with your teacher." },
      { property: "og:title", content: "Tajweed Beta | Sahih Al-Adhkar" },
      { property: "og:description", content: "Recite Quran, review your Tajweed marks and share private takes with your teacher." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TajweedBetaPage,
});

function teacherLabels(value: unknown): TeacherWordLabel[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const label = item as Record<string, unknown>;
    return typeof label.word_key === "string" && typeof label.word_text === "string" && typeof label.label === "string"
      ? [{ word_key: label.word_key, word_text: label.word_text, label: label.label }]
      : [];
  });
}

function TajweedBetaPage() {
  const { teacher } = Route.useSearch();
  const [profile, setProfile] = useState<TajweedProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [sittingId, setSittingId] = useState("");
  const [feedback, setFeedback] = useState<TajweedFeedbackSession[]>([]);
  const [notesSeen, setNotesSeen] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<TajweedSaveState>("idle");
  // One-time voice checker download: null until it actually starts moving, 1 once it is ready.
  const [checker, setChecker] = useState<number | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const sessionReady = useRef(new Map<string, Promise<boolean>>());
  const register = useServerFn(registerTajweedTester);
  const beginSession = useServerFn(startTajweedSession);
  const rename = useServerFn(renameTajweedTester);
  const disputeWord = useServerFn(disputeTajweedWord);
  const getFeedback = useServerFn(readTajweedFeedback);

  const onSaveState = useCallback((state: TajweedSaveState, sessionId: string) => {
    setSaveState(state);
    setSummary((old) => old?.sessionId === sessionId ? { ...old, status: state === "idle" ? old.status : state } : old);
  }, []);

  const loadFeedback = useCallback(async (current: TajweedProfile) => {
    try {
      const result = await getFeedback({ data: { testerId: current.id, credential: current.credential } });
      setFeedback(result.sessions.map((session) => ({ ...session, teacher_labels: teacherLabels(session.teacher_labels) })));
    } catch {
      // Notes are optional and never block reciting.
    }
  }, [getFeedback]);

  useEffect(() => {
    const saved = readTajweedProfile();
    setProfile(saved);
    setSittingId(crypto.randomUUID());
    setNotesSeen(window.localStorage.getItem(TAJWEED_NOTES_SEEN_KEY));
    setReady(true);
    // Start the one-time checker download right away so it is ready before the first take.
    setChecker(0);
    void import("@/lib/hifz-ai").then((ai) => ai.prepareChecker((p) => setChecker(p))).then(() => setChecker(1)).catch(() => setChecker(1));
    if (saved) {
      void loadFeedback(saved);
      void flushTajweedOutbox(saved, onSaveState);
    }
  }, [loadFeedback, onSaveState]);

  useEffect(() => {
    if (!profile) return;
    const retry = () => void flushTajweedOutbox(profile, onSaveState);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [profile, onSaveState]);

  const openProfile = () => {
    if (!profile) return;
    setNameDraft(profile.name);
    setProfileOpen(true);
    const latest = feedback.reduce((value, session) => session.reviewed_at && session.reviewed_at > value ? session.reviewed_at : value, "");
    if (latest) {
      window.localStorage.setItem(TAJWEED_NOTES_SEEN_KEY, latest);
      setNotesSeen(latest);
    }
  };

  const prepareTake = (take: TajweedSessionStart) => {
    if (!profile) return;
    const request = beginSession({ data: { testerId: profile.id, credential: profile.credential, session: take } })
      .then(() => true)
      .catch(() => false);
    sessionReady.current.set(take.sessionId, request);
  };

  const completeTake = (take: TajweedTake) => {
    if (!profile) return;
    const counts = tajweedResultCounts(take.result);
    setSummary({ sessionId: take.sessionId, ...counts, status: "saving" });
    void saveTajweedTake(profile, take, onSaveState).catch(() => {
      setSaveState("idle");
      setSummary((old) => old?.sessionId === take.sessionId ? { ...old, status: "error" } : old);
    });
  };

  const sendDispute = async (dispute: TajweedDispute) => {
    if (!profile) throw new Error("Beta profile unavailable");
    let ready = await sessionReady.current.get(dispute.sessionId);
    if (!ready) {
      ready = await beginSession({ data: { testerId: profile.id, credential: profile.credential, session: {
        sessionId: dispute.sessionId,
        sittingId,
        startedAt: new Date().toISOString(),
        passages: [{ sura: Number(dispute.wordKey.split(":")[0]), first: Number(dispute.wordKey.split(":")[1]), last: Number(dispute.wordKey.split(":")[1]) }],
      } } }).then(() => true).catch(() => false);
    }
    if (!ready) throw new Error("Take is not ready");
    await disputeWord({ data: { testerId: profile.id, credential: profile.credential, dispute } });
  };

  const bridge = useMemo(() => profile ? {
    testerName: profile.name,
    sittingId,
    hasNewNotes: hasUnreadTeacherNotes(feedback, notesSeen),
    saveState,
    onEditProfile: openProfile,
    onTakeStart: prepareTake,
    onTake: completeTake,
    onDispute: sendDispute,
  } : undefined, [profile, sittingId, feedback, notesSeen, saveState]);

  if (!ready) return <main className="tajweed-page grid min-h-dvh place-items-center"><Loader2 className="animate-spin" aria-label="Opening Tajweed beta" /></main>;
  if (!profile) return <><CheckerStatus progress={checker}/><Consent teacher={teacher ?? ""} onComplete={setProfile} register={register} /></>;
  if (selected) return <>
    <UnifiedReader chapterId={selected} beta={bridge} back={() => { setSelected(null); void loadFeedback(profile); }} />
    <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} name={nameDraft} setName={setNameDraft} saving={nameSaving} save={async () => {
      if (!nameDraft.trim()) return;
      setNameSaving(true);
      try {
        await rename({ data: { testerId: profile.id, credential: profile.credential, name: nameDraft.trim() } });
        const next = { ...profile, name: nameDraft.trim() };
        writeTajweedProfile(next);
        setProfile(next);
        setProfileOpen(false);
        toast("Name updated");
      } catch (error) {
        toast(error instanceof Error ? error.message : "Couldn’t update your name.");
      } finally { setNameSaving(false); }
    }} feedback={feedback} />
    <TakeSummary summary={summary} close={() => setSummary(null)} />
  </>;

  return <main className="tajweed-page min-h-dvh">
    <CheckerStatus progress={checker}/>
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 pb-10 pt-[max(24px,env(safe-area-inset-top))]">
      <header className="tajweed-picker-header">
        <div>
          <span className="label-caps">Teacher-invited beta</span>
          <h1>Recite. Reflect. Improve.</h1>
          <p>Choose a surah, then tap the microphone and recite at your own pace.</p>
        </div>
        <Button variant="outline" className="tajweed-profile-chip" onClick={openProfile}><UserRound size={14}/>Beta · {profile.name}{hasUnreadTeacherNotes(feedback, notesSeen)&&<i aria-label="New teacher notes"/>}</Button>
      </header>
      <TeacherNotes sessions={feedback} />
      <StudentMarkLegend />
      <SurahPicker select={setSelected} />
    </div>
    <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} name={nameDraft} setName={setNameDraft} saving={nameSaving} save={async () => {
      if (!nameDraft.trim()) return;
      setNameSaving(true);
      try {
        await rename({ data: { testerId: profile.id, credential: profile.credential, name: nameDraft.trim() } });
        const next = { ...profile, name: nameDraft.trim() };
        writeTajweedProfile(next);
        setProfile(next);
        setProfileOpen(false);
        toast("Name updated");
      } catch (error) { toast(error instanceof Error ? error.message : "Couldn’t update your name."); }
      finally { setNameSaving(false); }
    }} feedback={feedback} />
    <TakeSummary summary={summary} close={() => setSummary(null)} />
  </main>;
}

/** Bottom-anchored progress for the one-time voice checker download. */
function CheckerStatus({ progress }: { progress: number | null }) {
  if (progress === null || progress >= 1) return null;
  const percent = Math.round(progress * 100);
  return <div className="tajweed-checker-status" role="status">
    <span>Downloading voice checker · {percent}%</span>
    <i aria-hidden="true"><span style={{ width: `${percent}%` }}/></i>
  </div>;
}

function Consent({ teacher, onComplete, register }: {
  teacher: string;
  onComplete: (profile: TajweedProfile) => void;
  register: ReturnType<typeof useServerFn<typeof registerTajweedTester>>;
}) {
  const [name, setName] = useState("");
  const [teacherName, setTeacherName] = useState(teacher);
  const [consent, setConsent] = useState(false);
  const [under18, setUnder18] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !consent || (under18 && !guardian)) {
      setError("Add your name and complete the consent choices to start.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await register({ data: {
        name: name.trim(),
        ...(teacherName.trim() ? { teacher: teacherName.trim() } : {}),
        under18,
        consent: true,
        ...(under18 ? { guardianConsent: true as const } : {}),
      } });
      writeTajweedProfile(result);
      onComplete(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t start the beta. Please try again.");
    } finally { setBusy(false); }
  };

  return <main className="tajweed-page min-h-dvh">
    <form onSubmit={start} className="tajweed-consent mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8">
      <div className="tajweed-welcome-icon"><Mic size={24}/></div>
      <span className="label-caps">Teacher-invited beta</span>
      <h1>Tajweed Beta</h1>
      <p className="tajweed-intro">Recite to the app, it marks your tajweed, and your teacher reviews it. Your recitations are saved to help improve the app for everyone.</p>
      <section className="tajweed-form-card">
        <label className="tajweed-field">Full name <span>Required</span><Input required maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your full name"/></label>
        <label className="tajweed-field">Teacher <span>Optional</span><Input maxLength={100} value={teacherName} onChange={(event) => setTeacherName(event.target.value)} placeholder="Teacher’s name"/></label>
        <label className="tajweed-check-row"><Checkbox checked={consent} onCheckedChange={(value) => setConsent(value === true)} required/><span>I agree that my recitations are recorded and saved to improve the app and for my teacher to review.</span></label>
        <div className="tajweed-underage">
          <p>Under 18? You can still join, but only with a parent’s or guardian’s permission.</p>
          <label className="tajweed-check-row"><Checkbox checked={under18} onCheckedChange={(value) => { setUnder18(value === true); if (!value) setGuardian(false); }}/><span>I’m under 18</span></label>
          {under18&&<label className="tajweed-check-row tajweed-guardian"><Checkbox checked={guardian} onCheckedChange={(value) => setGuardian(value === true)} required/><span>My parent/guardian agreed.</span></label>}
        </div>
        {error&&<p className="tajweed-error" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy?<><Loader2 className="animate-spin"/>Starting…</>:<>Start<ChevronRight/></>}</Button>
      </section>
      <p className="tajweed-privacy-note"><Check size={13}/>Your recordings are private and never publicly listed.</p>
    </form>
  </main>;
}

function SurahPicker({ select }: { select: (id: number) => void }) {
  const chapters = useQuery(reciteChaptersOptions);
  const [query, setQuery] = useState("");
  const list = (chapters.data ?? []).filter((chapter) => matchesSurahSearch(chapter, query));
  return <section className="tajweed-surahs">
    <label className="q2-search"><Search size={17}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Arabic or English surah name…" aria-label="Search surahs"/></label>
    {chapters.isLoading&&<div className="grid place-items-center py-12"><Loader2 className="animate-spin"/></div>}
    {chapters.isError&&<p className="tajweed-error" role="alert">Surahs couldn’t load. Check your connection and reopen this page.</p>}
    <div className="tajweed-surah-list">
      {list.map((chapter) => <button key={chapter.id} onClick={() => select(chapter.id)}>
        <span className="tajweed-surah-number">{chapter.id}</span>
        <span><strong>{chapter.name_simple}</strong><small>{chapter.translated_name.name} · {chapter.verses_count} ayat</small></span>
        <span className="tajweed-surah-arabic" dir="rtl">{chapter.name_arabic}</span>
        <ChevronRight size={16}/>
      </button>)}
      {!list.length&&!chapters.isLoading&&<p className="tajweed-empty">No surah matches that search.</p>}
    </div>
  </section>;
}

function TeacherNotes({ sessions }: { sessions: TajweedFeedbackSession[] }) {
  const groups = groupTeacherNotes(sessions);
  if (!groups.length) return null;
  return <section className="tajweed-notes" aria-label="Your teacher’s notes">
    <h2>Your teacher’s notes</h2>
    {groups.map((group) => <article key={group.sittingId}>
      <time dateTime={group.date}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(group.date))}</time>
      {group.notes.map((note) => <p key={note}>{note}</p>)}
      {!!group.labels.length&&<div>{group.labels.map((label, index) => <span key={`${label.word_key}-${index}`}><strong dir="rtl">{label.word_text}</strong><small>{label.label}</small></span>)}</div>}
    </article>)}
  </section>;
}

function ProfileDialog({ open, onOpenChange, name, setName, saving, save, feedback }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  setName: (name: string) => void;
  saving: boolean;
  save: () => Promise<void>;
  feedback: TajweedFeedbackSession[];
}) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="tajweed-dialog">
    <DialogTitle>Beta profile</DialogTitle><DialogDescription>Edit your name and read your teacher’s latest feedback.</DialogDescription>
    <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="tajweed-profile-form">
      <label className="tajweed-field">Full name<Input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)}/></label>
      <Button type="submit" disabled={saving||!name.trim()}>{saving?<Loader2 className="animate-spin"/>:"Save name"}</Button>
    </form>
    <TeacherNotes sessions={feedback}/>
  </DialogContent></Dialog>;
}

function TakeSummary({ summary, close }: { summary: Summary | null; close: () => void }) {
  return <Dialog open={!!summary} onOpenChange={(open) => { if (!open) close(); }}><DialogContent className="tajweed-dialog tajweed-summary">
    {summary&&<>
      {summary.status === "saving" ? <Loader2 className="animate-spin"/> : summary.status === "error" ? <Mic/> : <CheckCircle2/>}
      <DialogTitle>{summary.status === "saving" ? "Saving your recitation…" : summary.status === "error" ? "This take couldn’t be saved" : summary.status === "queued" ? "Saved on this device ✓" : "Saved ✓"}</DialogTitle>
      <DialogDescription>{summary.status === "error" ? "Please keep this page open and try another take when your connection returns." : summary.status === "queued" ? "It will sync automatically when you’re back online. Your teacher may review it after that." : summary.status === "saving" ? "You can close this and keep reciting." : "Your teacher may review this."}</DialogDescription>
      <div className="tajweed-summary-counts"><span><strong>{summary.words}</strong>Words recited</span><span><strong>{summary.red}</strong>Red</span><span><strong>{summary.grey}</strong>Blue · unsure</span><span><strong>{summary.gold}</strong>Gold · tips</span></div>
      <StudentMarkLegend />
      <Button onClick={close}>Continue</Button>
    </>}
  </DialogContent></Dialog>;
}
