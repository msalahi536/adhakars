import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, CheckCircle2, ChevronRight, Download, FileClock, GraduationCap, Loader2, LockKeyhole, LogOut, MessageSquareText, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { TeacherReview } from "@/components/teacher/TeacherReview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createTeacherExportZip, downloadTeacherZip } from "@/lib/teacher-export";
import { getTeacherExport, getTeacherStats, listTeacherSessions, teacherLogin } from "@/lib/teacher.functions";
import {
  defaultTeacherRange,
  groupTeacherSittings,
  TEACHER_SESSION_KEY,
  teacherRangeText,
  type TeacherRange,
  type TeacherSitting,
  type TeacherStats,
} from "@/lib/teacher";
import { reciteChaptersOptions } from "@/lib/recite/data";
import "./teacher.css";

type SavedTeacherSession = { token: string; expiresAt: string };
type Filter = "unreviewed" | "all" | "disputes";

export const Route = createFileRoute("/teacher")({
  head: () => ({
    meta: [
      { title: "Teacher Review | Sahih Al-Adhkar" },
      { name: "description", content: "Private teacher review for Tajweed beta recitations, word labels and student feedback." },
      { property: "og:title", content: "Teacher Review | Sahih Al-Adhkar" },
      { property: "og:description", content: "Private Tajweed recitation review for teachers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TeacherPage,
});

function readSavedTeacherSession(): SavedTeacherSession | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(TEACHER_SESSION_KEY) ?? "null") as Partial<SavedTeacherSession> | null;
    if (!value?.token || !value.expiresAt || new Date(value.expiresAt).getTime() <= Date.now()) return null;
    return value as SavedTeacherSession;
  } catch { return null; }
}

function TeacherPage() {
  const [session, setSession] = useState<SavedTeacherSession | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { setSession(readSavedTeacherSession()); setReady(true); }, []);
  const signOut = useCallback(() => { window.sessionStorage.removeItem(TEACHER_SESSION_KEY); setSession(null); }, []);
  if (!ready) return <main className="teacher-page grid min-h-dvh place-items-center"><Loader2 className="animate-spin" aria-label="Opening teacher review"/></main>;
  if (!session) return <TeacherLogin onLogin={setSession}/>;
  return <TeacherWorkspace session={session} onExpired={signOut}/>;
}

function TeacherLogin({ onLogin }: { onLogin: (session: SavedTeacherSession) => void }) {
  const login = useServerFn(teacherLogin);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await login({ data: { password } });
      window.sessionStorage.setItem(TEACHER_SESSION_KEY, JSON.stringify(result));
      onLogin(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t sign in. Please try again.");
    } finally { setBusy(false); }
  };
  return <main className="teacher-page teacher-login-page min-h-dvh">
    <form onSubmit={submit} className="teacher-login-card">
      <div className="teacher-login-icon"><GraduationCap/></div>
      <span className="label-caps">Private workspace</span>
      <h1>Teacher review</h1>
      <p>Review your students’ recitations, correct word labels and leave helpful feedback.</p>
      <label>Teacher password<Input type="password" required autoComplete="current-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter password"/></label>
      {error && <p className="teacher-error" role="alert">{error}</p>}
      <Button type="submit" size="lg" disabled={busy || !password}>{busy ? <Loader2 className="animate-spin"/> : <LockKeyhole/>}{busy ? "Checking…" : "Open review workspace"}</Button>
      <small><LockKeyhole/>Sessions and recordings stay private. This sign-in lasts two hours in this tab.</small>
    </form>
  </main>;
}

function TeacherWorkspace({ session, onExpired }: { session: SavedTeacherSession; onExpired: () => void }) {
  const list = useServerFn(listTeacherSessions);
  const statsRequest = useServerFn(getTeacherStats);
  const exportRequest = useServerFn(getTeacherExport);
  const queryClient = useQueryClient();
  const chapters = useQuery(reciteChaptersOptions);
  const [range, setRange] = useState<TeacherRange>(() => defaultTeacherRange());
  const [filter, setFilter] = useState<Filter>("unreviewed");
  const [studentId, setStudentId] = useState<string | null>(null);
  const [sitting, setSitting] = useState<TeacherSitting | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState("");
  const token = session.token;
  const directory = useQuery({
    queryKey: ["teacher-directory", token],
    queryFn: () => list({ data: { token } }),
    refetchOnWindowFocus: true,
  });
  const stats = useQuery({
    queryKey: ["teacher-stats", token, range.from, range.to],
    queryFn: () => statsRequest({ data: { token, range } }),
  });
  const names = useMemo(() => new Map((chapters.data ?? []).map((chapter) => [chapter.id, chapter.name_simple])), [chapters.data]);

  useEffect(() => {
    const error = directory.error ?? stats.error;
    if (error instanceof Error && error.message.includes("sign in")) onExpired();
  }, [directory.error, stats.error, onExpired]);
  useEffect(() => {
    if (!studentId && directory.data?.students.length) setStudentId(directory.data.students[0]!.id);
    if (studentId && directory.data && !directory.data.students.some((student) => student.id === studentId)) setStudentId(directory.data.students[0]?.id ?? null);
  }, [directory.data, studentId]);

  const disputes = useMemo(() => new Set(directory.data?.disputeSessionIds ?? []), [directory.data?.disputeSessionIds]);
  const sittings = useMemo(() => groupTeacherSittings((directory.data?.sessions ?? []).filter((session) => session.tester_id === studentId)).filter((item) => {
    if (filter === "unreviewed" && item.reviewed) return false;
    if (filter === "disputes" && !item.sessions.some((session) => disputes.has(session.id))) return false;
    return true;
  }), [directory.data?.sessions, disputes, filter, studentId]);

  const refresh = async () => {
    setSitting(null);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["teacher-directory"] }),
      queryClient.invalidateQueries({ queryKey: ["teacher-stats"] }),
      queryClient.invalidateQueries({ queryKey: ["teacher-sitting"] }),
    ]);
  };
  const exportZip = async () => {
    setExporting(true);
    setExportProgress("Preparing private links…");
    try {
      const data = await exportRequest({ data: { token, range } });
      if (!data.sessions.length) { toast("No uploaded recitations in this date range."); return; }
      const blob = await createTeacherExportZip(data, (completed, total) => setExportProgress(`Adding recitation ${completed}/${total}…`));
      downloadTeacherZip(blob, range);
      toast(`Exported ${data.sessions.length} ${data.sessions.length === 1 ? "session" : "sessions"}.`);
    } catch (error) {
      if (error instanceof Error && error.message.includes("sign in")) onExpired();
      else toast(error instanceof Error ? error.message : "Export couldn’t be created");
    } finally { setExporting(false); setExportProgress(""); }
  };

  if (sitting) return <TeacherReview sitting={sitting} token={token} onBack={() => void refresh()} onExpired={onExpired}/>;

  return <main className="teacher-page min-h-dvh">
    <div className="teacher-shell">
      <header className="teacher-header">
        <div className="teacher-brand"><span><GraduationCap/></span><div><small>Sahih Al-Adhkar</small><h1>Teacher review</h1></div></div>
        <Button variant="ghost" size="sm" onClick={onExpired}><LogOut/>Sign out</Button>
      </header>

      <section className="teacher-export-card">
        <div className="teacher-export-top"><div><span className="label-caps">Training export</span><h2>Review progress & export</h2><p>Export recordings, raw results, teacher labels and student disputes for the selected dates.</p></div><Button onClick={() => void exportZip()} disabled={exporting}>{exporting ? <Loader2 className="animate-spin"/> : <Download/>}{exporting ? "Exporting…" : "Export ZIP"}</Button></div>
        <div className="teacher-date-row"><label>From<input type="date" value={range.from} max={range.to} onChange={(event) => setRange((old) => ({ ...old, from: event.target.value }))}/></label><label>To<input type="date" value={range.to} min={range.from} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setRange((old) => ({ ...old, to: event.target.value }))}/></label><span>{exportProgress || "Defaults to the last seven days"}</span></div>
        <StatsStrip stats={stats.data} loading={stats.isLoading}/>
      </section>

      <div className="teacher-directory">
        <aside className="teacher-students">
          <div className="teacher-pane-title"><UsersRound/><div><span className="label-caps">Students</span><h2>Your testers</h2></div><span>{directory.data?.students.length ?? 0}</span></div>
          {directory.isLoading && <div className="teacher-loading"><Loader2 className="animate-spin"/>Loading students…</div>}
          {!!directory.error && <p className="teacher-error" role="alert">{directory.error.message}</p>}
          <div className="teacher-student-list">
            {directory.data?.students.map((student) => <button key={student.id} className={studentId === student.id ? "is-selected" : ""} onClick={() => setStudentId(student.id)}>
              <span className="teacher-student-avatar">{student.name.trim().charAt(0).toUpperCase()}</span>
              <span><strong>{student.name}</strong><small>{student.under18 ? "Under 18 · " : ""}{student.unreviewed ? `${student.unreviewed} unreviewed ${student.unreviewed === 1 ? "sitting" : "sittings"}` : "All reviewed"}</small></span>
              {!!student.unreviewed && <b>{student.unreviewed}</b>}
              <ChevronRight/>
            </button>)}
          </div>
          {!directory.isLoading && !directory.data?.students.length && <div className="teacher-empty"><FileClock/><h3>No uploaded takes yet</h3><p>Student recitations will appear here after their private upload finishes.</p></div>}
        </aside>

        <section className="teacher-sittings">
          <div className="teacher-pane-title"><div><span className="label-caps">Sittings</span><h2>{directory.data?.students.find((student) => student.id === studentId)?.name ?? "Select a student"}</h2></div></div>
          <div className="teacher-filters" aria-label="Filter sittings">{(["unreviewed", "all", "disputes"] as Filter[]).map((value) => <button key={value} className={filter === value ? "is-selected" : ""} onClick={() => setFilter(value)}>{value === "unreviewed" ? "Unreviewed" : value === "all" ? "All" : "Has disputes"}</button>)}</div>
          <div className="teacher-sitting-list">
            {sittings.map((item) => {
              const first = item.sessions[0]!;
              const totals = item.sessions.reduce((sum, session) => ({ red: sum.red + session.red_count, grey: sum.grey + session.grey_count, gold: sum.gold + session.gold_count }), { red: 0, grey: 0, gold: 0 });
              const hasDisputes = item.sessions.some((session) => disputes.has(session.id));
              return <button key={item.id} className="teacher-sitting-card" onClick={() => setSitting(item)}>
                <span className="teacher-sitting-date"><strong>{new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(first.created_at))}</strong><small>{new Intl.DateTimeFormat(undefined, { year: "numeric" }).format(new Date(first.created_at))}</small></span>
                <span className="teacher-sitting-main"><span>{!item.reviewed && <b className="teacher-unreviewed">Unreviewed</b>}{item.reviewed && <b className="teacher-reviewed"><CheckCircle2/>Reviewed</b>}{hasDisputes && <b className="teacher-disputed"><MessageSquareText/>Disputed</b>}</span><strong>{item.sessions.map((session) => teacherRangeText(session, names)).join(" · ")}</strong><small>{item.sessions.length} {item.sessions.length === 1 ? "take" : "takes"} · {new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(first.created_at))}</small></span>
                <span className="teacher-sitting-counts"><i className="is-red">{totals.red}</i><i className="is-grey">{totals.grey}</i><i className="is-gold">{totals.gold}</i><ChevronRight/></span>
              </button>;
            })}
          </div>
          {!sittings.length && !!studentId && <div className="teacher-empty"><CheckCircle2/><h3>{filter === "unreviewed" ? "All caught up" : filter === "disputes" ? "No disputes" : "No sittings yet"}</h3><p>{filter === "unreviewed" ? "This student has no unreviewed sittings." : "Try another filter or student."}</p></div>}
        </section>
      </div>
    </div>
  </main>;
}

function StatsStrip({ stats, loading }: { stats: TeacherStats | undefined; loading: boolean }) {
  const cells = [
    ["Sessions reviewed", loading ? "…" : String(stats?.reviewed ?? 0)],
    ["Red agreement", stats?.red.percent == null ? "—" : `${stats.red.percent}%`],
    ["Grey agreement", stats?.grey.percent == null ? "—" : `${stats.grey.percent}%`],
    ["Gold agreement", stats?.gold.percent == null ? "—" : `${stats.gold.percent}%`],
    ["Missed mistakes", String(stats?.missed ?? 0)],
  ];
  return <div className="teacher-stats-strip">{cells.map(([label, value]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>;
}
