import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CheckCircle2, ChevronLeft, Loader2, Pause, Play, RotateCcw, Save, SkipForward } from "lucide-react";
import { unzipSync, strFromU8 } from "fflate";
import { toast } from "sonner";
import type { CheckResult, WordResult } from "@/lib/hifz-ai";
import { completeTeacherTake, deleteTeacherLabel, getTeacherSitting, saveTeacherLabel, saveTeacherNote } from "@/lib/teacher.functions";
import { teacherMarkedWords, teacherTakeRange, teacherTimeText, type TeacherExportSession, type TeacherLabel, type TeacherMarkedWord, type TeacherSitting } from "@/lib/teacher";
import { reciteChaptersOptions } from "@/lib/recite/data";
import { Button } from "@/components/ui/button";

const RATES = [0.75, 1, 1.25] as const;
const labelId = (sessionId: string, wordKey: string) => `${sessionId}:${wordKey}`;

type LoadedTake = { result: CheckResult; audioUrl: string };

function validDebug(value: unknown): value is { result: CheckResult } {
  if (!value || typeof value !== "object") return false;
  const result = (value as { result?: unknown }).result;
  return !!result && typeof result === "object" && Array.isArray((result as CheckResult).words);
}

/** Downloads one take's private ZIP and keeps its recording in memory only. */
async function loadTake(session: TeacherExportSession): Promise<LoadedTake> {
  const response = await fetch(session.signedUrl);
  if (!response.ok) throw new Error("A recording couldn’t be downloaded");
  const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const debug = files["debug.json"];
  const recording = Object.entries(files).find(([name]) => /^recording\.(webm|m4a|mp4)$/.test(name));
  if (!debug || !recording) throw new Error("A recitation ZIP is incomplete");
  const document = JSON.parse(strFromU8(debug)) as unknown;
  if (!validDebug(document)) throw new Error("A recitation result is invalid");
  const mime = recording[0].endsWith("webm") ? "audio/webm" : "audio/mp4";
  return { result: document.result, audioUrl: URL.createObjectURL(new Blob([recording[1]], { type: mime })) };
}

export function TeacherReview({ sitting, token, onBack, onExpired }: {
  sitting: TeacherSitting;
  token: string;
  onBack: () => void;
  onExpired: () => void;
}) {
  const queryClient = useQueryClient();
  const getSitting = useServerFn(getTeacherSitting);
  const saveLabel = useServerFn(saveTeacherLabel);
  const clearLabel = useServerFn(deleteTeacherLabel);
  const saveNote = useServerFn(saveTeacherNote);
  const completeTake = useServerFn(completeTeacherTake);
  const chapters = useQuery(reciteChaptersOptions);
  const names = useMemo(() => new Map((chapters.data ?? []).map((chapter) => [chapter.id, chapter.name_simple])), [chapters.data]);

  const query = useQuery({
    queryKey: ["teacher-sitting", sitting.id, sitting.testerId],
    queryFn: () => getSitting({ data: { token, sittingId: sitting.id, testerId: sitting.testerId } }),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });

  const takes = useMemo(() => [...(query.data?.sessions ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)), [query.data]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = takes.find((take) => take.id === selectedId) ?? takes.find((take) => !take.reviewed) ?? takes[0] ?? null;

  const [labels, setLabels] = useState<Record<string, TeacherLabel>>({});
  const [loaded, setLoaded] = useState<LoadedTake | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [note, setNote] = useState("");
  const [noteState, setNoteState] = useState<"idle" | "saving" | "saved">("idle");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [doneBusy, setDoneBusy] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const noteDirty = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState<number>(1);

  useEffect(() => {
    if (!query.data) return;
    setLabels(Object.fromEntries(query.data.labels.map((label) => [labelId(label.session_id, label.word_key), label])));
  }, [query.data]);

  useEffect(() => {
    if (query.error instanceof Error && query.error.message.includes("sign in")) onExpired();
  }, [query.error, onExpired]);

  // Only the selected take is opened, so its player always has real audio.
  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null; }
    setLoaded(null); setLoadError(""); setLoading(true);
    setPlaying(false); setTime(0); setDuration(0);
    void (async () => {
      try {
        const take = await loadTake(selected);
        if (cancelled) { URL.revokeObjectURL(take.audioUrl); return; }
        urlRef.current = take.audioUrl;
        setLoaded(take);
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "A recording couldn’t be opened");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [selected?.id, selected?.signedUrl]);

  useEffect(() => {
    noteDirty.current = false;
    setNote(selected?.teacher_notes ?? "");
    setNoteState("idle");
  }, [selected?.id, selected?.teacher_notes]);

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    if (noteTimer.current) clearTimeout(noteTimer.current);
  }, []);

  const marked = useMemo<TeacherMarkedWord[]>(() => loaded ? teacherMarkedWords(loaded.result, query.data?.disputes.filter((dispute) => dispute.session_id === selected?.id) ?? []) : [], [loaded, query.data?.disputes, selected?.id]);
  const words = useMemo<WordResult[]>(() => loaded ? loaded.result.words.filter((word) => word.status !== "pending" && word.status !== "in_progress") : [], [loaded]);
  const ayahs = useMemo(() => [...new Set(words.map((word) => word.key.split(":").slice(0, 2).join(":")))], [words]);
  const gold = useMemo(() => new Set((loaded?.result.polish ?? []).flatMap((tip) => tip.keys)), [loaded]);

  const wordColour = (word: WordResult): "red" | "blue" | "gold" | "plain" =>
    word.status === "unsure" ? "blue" : word.status === "wrong" || word.status === "skipped" ? "red" : gold.has(word.key) ? "gold" : "plain";

  // ---- audio ----
  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().catch(() => toast("Tap the player again to start the recording."));
    else audio.pause();
  }, []);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || seconds, seconds));
  }, []);

  const changeRate = useCallback((value: number) => {
    setRate(value);
    const audio = audioRef.current;
    if (audio) audio.playbackRate = value;
  }, []);

  // ---- word verdicts ----
  const setVerdict = useCallback(async (row: TeacherMarkedWord, verdict: "app_right" | "app_wrong") => {
    if (!selected) return;
    const id = labelId(selected.id, row.key);
    const existing = labels[id];
    if (existing?.teacher_verdict === verdict) {
      setLabels((old) => { const next = { ...old }; delete next[id]; return next; });
      setBusyKey(id);
      try {
        await clearLabel({ data: { token, sessionId: selected.id, wordKey: row.key } });
      } catch (error) {
        if (existing) setLabels((old) => ({ ...old, [id]: existing }));
        if (error instanceof Error && error.message.includes("sign in")) onExpired();
        else toast(error instanceof Error ? error.message : "Verdict couldn’t be cleared");
      } finally { setBusyKey(null); }
      return;
    }
    const optimistic: TeacherLabel = {
      id: existing?.id ?? crypto.randomUUID(),
      session_id: selected.id,
      word_key: row.key,
      word_text: row.text,
      app_status: row.appStatus,
      app_issue: row.appIssue,
      teacher_verdict: verdict,
      teacher_type: null,
      note: null,
      created_at: existing?.created_at ?? new Date().toISOString(),
    };
    setLabels((old) => ({ ...old, [id]: optimistic }));
    setBusyKey(id);
    try {
      const result = await saveLabel({ data: { token, label: {
        sessionId: selected.id,
        wordKey: row.key,
        wordText: row.text,
        appStatus: row.appStatus,
        appIssue: row.appIssue,
        verdict,
        type: null,
      } } });
      setLabels((old) => ({ ...old, [id]: result.label }));
    } catch (error) {
      setLabels((old) => {
        const next = { ...old };
        if (existing) next[id] = existing; else delete next[id];
        return next;
      });
      if (error instanceof Error && error.message.includes("sign in")) onExpired();
      else toast(error instanceof Error ? error.message : "Verdict couldn’t be saved");
    } finally { setBusyKey(null); }
  }, [clearLabel, labels, onExpired, saveLabel, selected, token]);

  // ---- notes ----
  const editNote = (value: string) => {
    setNote(value);
    noteDirty.current = true;
    setNoteState("saving");
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => {
      const sessionId = selected?.id;
      if (!sessionId || !noteDirty.current) return;
      void saveNote({ data: { token, sessionId, note: value.trim() } })
        .then(() => setNoteState("saved"))
        .catch((error: unknown) => {
          setNoteState("idle");
          if (error instanceof Error && error.message.includes("sign in")) onExpired();
          else toast(error instanceof Error ? error.message : "Your note couldn’t be saved");
        });
    }, 900);
  };

  const finish = async () => {
    if (!selected) return;
    if (noteTimer.current) clearTimeout(noteTimer.current);
    setDoneBusy(true);
    try {
      if (noteDirty.current) await saveNote({ data: { token, sessionId: selected.id, note: note.trim() } });
      await completeTake({ data: { token, sessionId: selected.id } });
      noteDirty.current = false;
      toast("Take reviewed ✓");
      await queryClient.invalidateQueries({ queryKey: ["teacher-sitting"] });
      await queryClient.invalidateQueries({ queryKey: ["teacher-directory"] });
      const next = takes.find((take) => take.id !== selected.id && !take.reviewed);
      if (next) setSelectedId(next.id);
      else onBack();
    } catch (error) {
      if (error instanceof Error && error.message.includes("sign in")) onExpired();
      else toast(error instanceof Error ? error.message : "Couldn’t mark this take done");
    } finally { setDoneBusy(false); }
  };

  const first = sitting.sessions[0];
  const progress = `${takes.filter((take) => take.reviewed).length}/${takes.length}`;

  return <main className="teacher-page teacher-review-page min-h-dvh">
    <header className="teacher-review-header">
      <Button variant="ghost" size="sm" onClick={onBack}><ChevronLeft/>All sittings</Button>
      <div><span className="label-caps">Review</span><h1>{first?.tester_name}{first?.under_18 && <small>Under 18</small>}</h1></div>
      <span className="teacher-review-total">{progress} reviewed</span>
    </header>

    <div className="teacher-review-layout">
      <aside className="teacher-takes">
        <div className="teacher-section-heading"><div><span className="label-caps">Recordings</span><h2>This student</h2></div><span>{progress}</span></div>
        <select className="teacher-take-select" aria-label="Choose a recording" value={selected?.id ?? ""} onChange={(event) => setSelectedId(event.target.value)}>
          {takes.map((take) => <option key={take.id} value={take.id}>{teacherTakeRange(take, names)} · {formatTakeDate(take.created_at)}{take.reviewed ? " · reviewed" : ""}</option>)}
        </select>
        <div className="teacher-take-list">
          {query.isLoading && <div className="teacher-loading"><Loader2 className="animate-spin"/>Loading private session…</div>}
          {!!query.error && <p className="teacher-error" role="alert">{query.error.message}</p>}
          {takes.map((take) => <button key={take.id} className={`teacher-take-row ${selected?.id === take.id ? "is-selected" : ""}`} onClick={() => setSelectedId(take.id)}>
            <span className="teacher-take-row-main">
              <strong>{teacherTakeRange(take, names)}</strong>
              <small>{formatTakeDate(take.created_at)}</small>
            </span>
            <span className="teacher-take-row-counts"><i className="is-red">{take.red_count}</i><i className="is-blue">{take.grey_count}</i><i className="is-gold">{take.gold_count}</i></span>
            {take.reviewed && <span className="teacher-take-row-done"><CheckCircle2/>Reviewed ✓</span>}
          </button>)}
          {!takes.length && !query.isLoading && <div className="teacher-empty"><CheckCircle2/><h3>No uploaded takes</h3><p>This student’s recitations will appear here after their private upload finishes.</p></div>}
        </div>
      </aside>

      <section className="teacher-take">
        {loading && <div className="teacher-loading"><Loader2 className="animate-spin"/>Opening this recording…</div>}
        {!!loadError && <p className="teacher-error" role="alert">{loadError}</p>}

        {loaded && selected && <>
          <div className="teacher-player" role="group" aria-label="Recording player">
            <Button variant="ghost" size="icon" aria-label="Play or pause" onClick={toggle}>{playing ? <Pause/> : <Play/>}</Button>
            <Button variant="ghost" size="sm" onClick={() => seek((audioRef.current?.currentTime ?? 0) - 5)}><RotateCcw/>5s</Button>
            <input className="teacher-scrubber" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(time, duration || 0)} aria-label="Recording position" onChange={(event) => seek(Number(event.target.value))}/>
            <span className="teacher-time">{clock(time)} / {clock(duration)}</span>
            <Button variant="ghost" size="sm" onClick={() => seek((audioRef.current?.currentTime ?? 0) + 5)}>5s<SkipForward/></Button>
            <span className="teacher-rates">{RATES.map((value) => <button key={value} className={rate === value ? "is-selected" : ""} onClick={() => changeRate(value)}>{value}×</button>)}</span>
          </div>
          <audio ref={audioRef} src={loaded.audioUrl} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} onEnded={() => setPlaying(false)}/>

          <div className="teacher-legend" aria-label="What the colours mean">
            <span className="is-red"><i/>Red = the app marked a mistake</span>
            <span className="is-blue"><i/>Blue = the app wasn’t sure what it heard: please check</span>
            <span className="is-gold"><i/>Gold = a small tip, not a mistake</span>
            <span className="is-plain"><i/>Plain = the app heard it correctly</span>
          </div>

          <div className="teacher-ayahs">
            {ayahs.map((ayah) => <section key={ayah}>
              <div className="teacher-ayah-heading"><span>Ayah {ayah}</span></div>
              <p className="teacher-arabic-line" dir="rtl">
                {words.filter((word) => word.key.startsWith(`${ayah}:`)).map((word) => <span key={word.key} className={`teacher-arabic-word is-${wordColour(word)}`}>{word.text}</span>)}
              </p>
            </section>)}
          </div>

          <div className="teacher-marks">
            <div className="teacher-section-heading"><div><span className="label-caps">Word by word</span><h2>What the app marked, and why</h2></div><span>{marked.length}</span></div>
            {!marked.length && <p className="teacher-plain-note">The app heard every word correctly. Use the note below for anything it missed.</p>}
            {marked.map((row) => {
              const id = labelId(selected.id, row.key);
              const verdict = labels[id]?.teacher_verdict;
              return <article key={row.key} className="teacher-mark-row">
                <span className={`teacher-mark-dot is-${row.colour}`}/>
                <div className="teacher-mark-body">
                  <strong dir="rtl">{row.text}</strong>
                  <small>{ayahLabel(row.key, names)} · {row.why}</small>
                  {row.dispute && <span className="teacher-dispute-tag">Student says they said it right</span>}
                </div>
                <div className="teacher-mark-chips">
                  <button className={`is-right ${verdict === "app_right" ? "is-on" : ""}`} onClick={() => void setVerdict(row, "app_right")}><Check/>Right</button>
                  <button className={`is-wrong ${verdict === "app_wrong" ? "is-on" : ""}`} onClick={() => void setVerdict(row, "app_wrong")}>✗ Wrong</button>
                  {busyKey === id && <Loader2 className="animate-spin" aria-label="Saving"/>}
                </div>
              </article>;
            })}
          </div>

          <div className="teacher-notes">
            <label className="teacher-notes-label">Your notes: what the app got right, got wrong, or missed
              <textarea value={note} maxLength={5000} onChange={(event) => editNote(event.target.value)} placeholder="e.g. Right on ٱلصِّرَٰطَ. Wrong on بِسْمِ, it was fine. Missed: weak ghunnah on إِنَّ."/>
            </label>
            <div className="teacher-notes-foot">
              <small role="status">{noteState === "saving" ? <><Loader2 className="animate-spin"/>Saving…</> : noteState === "saved" ? <><Save/>Saved</> : "Autosaves as you type"}</small>
              <Button size="lg" onClick={() => void finish()} disabled={doneBusy || loading}>{doneBusy ? <Loader2 className="animate-spin"/> : <CheckCircle2/>}Done ✓</Button>
            </div>
          </div>
        </>}
      </section>
    </div>
  </main>;
}

function formatTakeDate(value: string) {
  return teacherTimeText(value);
}

/** "Al-Fātiḥah · ayah 3" for one marked word's row. */
function ayahLabel(key: string, names: Map<number, string>) {
  const [sura, aya] = key.split(":");
  const number = Number(sura);
  return `${names.get(number) ?? `Surah ${sura}`} · ayah ${aya}`;
}

function clock(seconds: number) {
  if (!Number.isFinite(seconds)) return "0:00";
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
