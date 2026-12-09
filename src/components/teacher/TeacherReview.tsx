import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CheckCircle2, ChevronLeft, CircleHelp, Download, Loader2, Play, Plus, Save, Sparkles, X } from "lucide-react";
import { unzipSync, strFromU8 } from "fflate";
import { toast } from "sonner";
import type { CheckResult, WordResult } from "@/lib/hifz-ai";
import { completeTeacherSitting, getTeacherSitting, saveTeacherLabel } from "@/lib/teacher.functions";
import {
  teacherAyahClip,
  teacherPlayingWord,
  teacherReviewQueue,
  teacherWordClip,
  TEACHER_LABEL_TYPES,
  type ReviewItem,
  type TeacherExportSession,
  type TeacherLabel,
  type TeacherLabelType,
  type TeacherSitting,
  type TeacherVerdict,
} from "@/lib/teacher";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const categoryText = { disputed: "Student says they said this right", grey: "What happened here?", red: "Red mistake", gold: "Gold polish tip" } as const;
type LoadedTake = { session: TeacherExportSession; result: CheckResult; audioUrl: string };
type Editor = { item: ReviewItem; verdict: "different" | "missed" } | null;

function validDebug(value: unknown): value is { result: CheckResult } {
  if (!value || typeof value !== "object") return false;
  const result = (value as { result?: unknown }).result;
  return !!result && typeof result === "object" && Array.isArray((result as CheckResult).words);
}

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
  return { session, result: document.result, audioUrl: URL.createObjectURL(new Blob([recording[1]], { type: mime })) };
}

function labelId(sessionId: string, wordKey: string) { return `${sessionId}:${wordKey}`; }

export function TeacherReview({ sitting, token, onBack, onExpired }: {
  sitting: TeacherSitting;
  token: string;
  onBack: () => void;
  onExpired: () => void;
}) {
  const getSitting = useServerFn(getTeacherSitting);
  const saveLabel = useServerFn(saveTeacherLabel);
  const completeSitting = useServerFn(completeTeacherSitting);
  const query = useQuery({
    queryKey: ["teacher-sitting", sitting.id, sitting.testerId],
    queryFn: () => getSitting({ data: { token, sittingId: sitting.id, testerId: sitting.testerId } }),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });
  const [loaded, setLoaded] = useState<LoadedTake[]>([]);
  const [loadError, setLoadError] = useState("");
  const [labels, setLabels] = useState<Record<string, TeacherLabel>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor>(null);
  const [editType, setEditType] = useState<TeacherLabelType>("correct");
  const [editNote, setEditNote] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [missedMode, setMissedMode] = useState(false);
  const [note, setNote] = useState("");
  const [doneBusy, setDoneBusy] = useState(false);
  const [playhead, setPlayhead] = useState<{ sessionId: string; time: number } | null>(null);
  const audioRefs = useRef(new Map<string, HTMLAudioElement>());
  const clipRef = useRef<{ sessionId: string; to: number } | null>(null);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const audioUrls = useRef(new Set<string>());

  useEffect(() => {
    if (!query.data) return;
    setLabels(Object.fromEntries(query.data.labels.map((label) => [labelId(label.session_id, label.word_key), label])));
    setNote(query.data.sessions.find((session) => session.teacher_notes)?.teacher_notes ?? "");
    let cancelled = false;
    for (const url of audioUrls.current) URL.revokeObjectURL(url);
    audioUrls.current.clear();
    setLoaded([]);
    setLoadError("");
    void (async () => {
      for (const session of query.data.sessions) {
        try {
          const take = await loadTake(session);
          if (cancelled) { URL.revokeObjectURL(take.audioUrl); return; }
          audioUrls.current.add(take.audioUrl);
          setLoaded((old) => [...old, take]);
        } catch (error) {
          if (!cancelled) setLoadError(error instanceof Error ? error.message : "A recording couldn’t be opened");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [query.data]);

  useEffect(() => () => {
    for (const url of audioUrls.current) URL.revokeObjectURL(url);
    if (savedTimer.current) clearTimeout(savedTimer.current);
  }, []);

  useEffect(() => {
    if (query.error instanceof Error && query.error.message.includes("sign in")) onExpired();
  }, [query.error, onExpired]);

  const reviewTakes = useMemo(() => loaded.map((take) => ({
    sessionId: take.session.id,
    result: take.result,
    disputes: query.data?.disputes.filter((dispute) => dispute.session_id === take.session.id) ?? [],
  })), [loaded, query.data?.disputes]);
  const queue = useMemo(() => teacherReviewQueue(reviewTakes), [reviewTakes]);
  const active = queue.find((item) => item.id === activeId) ?? queue.find((item) => !labels[item.id]) ?? queue[0] ?? null;

  const pauseOthers = useCallback((sessionId: string) => {
    for (const [id, audio] of audioRefs.current) if (id !== sessionId) audio.pause();
  }, []);

  const playClip = useCallback((sessionId: string, clip: { from: number; to: number } | null) => {
    if (!clip) { toast("This word has no recording timing."); return; }
    const audio = audioRefs.current.get(sessionId);
    if (!audio) { toast("The recording is still loading."); return; }
    pauseOthers(sessionId);
    clipRef.current = { sessionId, to: clip.to };
    audio.currentTime = clip.from;
    void audio.play().catch(() => toast("Tap the recording player once, then try the word again."));
  }, [pauseOthers]);

  const playItem = useCallback((item: ReviewItem) => {
    setActiveId(item.id);
    const take = loaded.find((candidate) => candidate.session.id === item.sessionId);
    if (take) playClip(item.sessionId, teacherWordClip(take.result, item.word));
  }, [loaded, playClip]);

  const persist = useCallback(async (item: ReviewItem, verdict: TeacherVerdict, type: TeacherLabelType | null = null, labelNote = "") => {
    const id = item.id;
    const previous = labels[id];
    const optimistic: TeacherLabel = {
      id: previous?.id ?? crypto.randomUUID(),
      session_id: item.sessionId,
      word_key: item.word.key,
      word_text: item.word.text,
      app_status: item.appStatus,
      app_issue: item.appIssue,
      teacher_verdict: verdict,
      teacher_type: verdict === "different" || verdict === "missed" ? type : null,
      note: labelNote.trim() || null,
      created_at: previous?.created_at ?? new Date().toISOString(),
    };
    setLabels((old) => ({ ...old, [id]: optimistic }));
    setSavingId(id);
    setEditor(null);
    try {
      const result = await saveLabel({ data: { token, label: {
        sessionId: item.sessionId,
        wordKey: item.word.key,
        wordText: item.word.text,
        appStatus: item.appStatus,
        appIssue: item.appIssue,
        verdict,
        type: optimistic.teacher_type,
        ...(labelNote.trim() ? { note: labelNote.trim() } : {}),
      } } });
      setLabels((old) => ({ ...old, [id]: result.label }));
      setSavedId(id);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSavedId(null), 1400);
      const next = queue.find((candidate) => !labels[candidate.id] && candidate.id !== id);
      if (next) setActiveId(next.id);
    } catch (error) {
      setLabels((old) => {
        const next = { ...old };
        if (previous) next[id] = previous; else delete next[id];
        return next;
      });
      if (error instanceof Error && error.message.includes("sign in")) onExpired();
      else toast(error instanceof Error ? error.message : "Label couldn’t be saved");
    } finally { setSavingId(null); }
  }, [labels, onExpired, queue, saveLabel, token]);

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input,textarea,select,[contenteditable=true]") || editor || !active) return;
      if (event.key === "1") { event.preventDefault(); void persist(active, "app_right"); }
      if (event.key === "2") { event.preventDefault(); void persist(active, "app_wrong"); }
      if (event.key === "3") { event.preventDefault(); setEditType("correct"); setEditNote(""); setEditor({ item: active, verdict: "different" }); }
      if (event.code === "Space" && !target?.closest("button,a")) { event.preventDefault(); playItem(active); }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [active, editor, persist, playItem]);

  const openEditor = (item: ReviewItem, verdict: "different" | "missed") => {
    setActiveId(item.id);
    setEditType("correct");
    setEditNote("");
    setEditor({ item, verdict });
  };

  const plainEditor = (sessionId: string, word: WordResult) => openEditor({
    id: labelId(sessionId, word.key), sessionId, word, category: "red", appStatus: "correct", appIssue: word.issue ?? null,
  }, "missed");

  const finish = async () => {
    setDoneBusy(true);
    try {
      await completeSitting({ data: { token, sittingId: sitting.id, testerId: sitting.testerId, note: note.trim() } });
      toast("Sitting reviewed ✓");
      onBack();
    } catch (error) {
      if (error instanceof Error && error.message.includes("sign in")) onExpired();
      else toast(error instanceof Error ? error.message : "Couldn’t mark this sitting done");
    } finally { setDoneBusy(false); }
  };

  const first = sitting.sessions[0];
  return <main className="teacher-page teacher-review-page min-h-dvh">
    <header className="teacher-review-header">
      <Button variant="ghost" size="sm" onClick={onBack}><ChevronLeft/>All sittings</Button>
      <div><span className="label-caps">Review sitting</span><h1>{first?.tester_name}{first?.under_18 && <small>Under 18</small>}</h1></div>
      <span className="teacher-review-total">{sitting.sessions.length} {sitting.sessions.length === 1 ? "take" : "takes"}</span>
    </header>
    <div className="teacher-review-layout">
      <section className="teacher-queue" aria-label="Review queue">
        <div className="teacher-section-heading"><div><span className="label-caps">Priority order</span><h2>Review queue</h2></div><span>{queue.filter((item) => labels[item.id]).length}/{queue.length}</span></div>
        {query.isLoading && <div className="teacher-loading"><Loader2 className="animate-spin"/>Loading private session…</div>}
        {!!query.error && <p className="teacher-error" role="alert">{query.error.message}</p>}
        {!queue.length && !query.isLoading && <div className="teacher-empty-queue"><CheckCircle2/><h3>No marked words</h3><p>You can still add a missed mistake on any plain word below.</p></div>}
        <div className="teacher-queue-list">
          {queue.map((item, index) => {
            const label = labels[item.id];
            return <article key={item.id} className={`teacher-queue-card ${active?.id === item.id ? "is-active" : ""} ${label ? "is-labelled" : ""}`} onClick={() => setActiveId(item.id)}>
              <div className="teacher-queue-card-top"><span>{index + 1}</span><p>{categoryText[item.category]}</p><button aria-label={`Play ${item.word.text}`} onClick={(event) => { event.stopPropagation(); playItem(item); }}><Play/></button></div>
              <strong dir="rtl">{item.word.text}</strong>
              <small>{item.word.key}{item.appIssue ? ` · ${item.appIssue}` : ""}</small>
              {label && <div className="teacher-existing-label"><Check/>{label.teacher_verdict.replaceAll("_", " ")}{label.teacher_type ? ` · ${label.teacher_type}` : ""}</div>}
              <div className="teacher-verdicts">
                <button className="is-right" onClick={() => void persist(item, "app_right")}><Check/>App is right<kbd>1</kbd></button>
                <button className="is-wrong" onClick={() => void persist(item, "app_wrong")}><X/>App is wrong, they said it fine<kbd>2</kbd></button>
                <button onClick={() => openEditor(item, "different")}><span>✏️</span>Different mistake<kbd>3</kbd></button>
              </div>
              {savingId === item.id && <Loader2 className="teacher-save-state animate-spin" aria-label="Saving label"/>}
              {savedId === item.id && <Check className="teacher-save-state is-saved" aria-label="Label saved"/>}
            </article>;
          })}
        </div>
      </section>

      <section className="teacher-recitations">
        <div className="teacher-section-heading"><div><span className="label-caps">Source recitation</span><h2>Words & recording</h2></div><Button variant={missedMode ? "default" : "outline"} size="sm" onClick={() => setMissedMode((old) => !old)}><Plus/>{missedMode ? "Cancel" : "Add a missed mistake"}</Button></div>
        {missedMode && <p className="teacher-missed-hint">Tap any plain word, choose the mistake type and add an optional note.</p>}
        {loadError && <p className="teacher-error" role="alert">{loadError}</p>}
        {loaded.map((take, takeIndex) => <TakeReview key={take.session.id} take={take} takeIndex={takeIndex} labels={labels} missedMode={missedMode} playhead={playhead} audioRefs={audioRefs} clipRef={clipRef} pauseOthers={pauseOthers} playClip={playClip} plainEditor={plainEditor} setPlayhead={setPlayhead}/>) }
        {!query.isLoading && !loadError && !loaded.length && <div className="teacher-loading"><Loader2 className="animate-spin"/>Opening recordings…</div>}
      </section>
    </div>

    <section className="teacher-done-card">
      <div><span className="label-caps">Finish review</span><h2>Send clear feedback</h2><p>Your note and saved word labels will appear on this student’s Tajweed notes card.</p></div>
      <label>Optional note to the student<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={5000} placeholder="What should they focus on next?"/></label>
      <Button size="lg" onClick={() => void finish()} disabled={doneBusy || query.isLoading}>{doneBusy ? <Loader2 className="animate-spin"/> : <CheckCircle2/>}Done ✓</Button>
    </section>

    <Dialog open={!!editor} onOpenChange={(open) => { if (!open) setEditor(null); }}>
      <DialogContent className="teacher-editor-dialog">
        {editor && <>
          <DialogTitle>{editor.verdict === "missed" ? "Add a missed mistake" : "Choose the actual mistake"}</DialogTitle>
          <DialogDescription><span dir="rtl" className="teacher-editor-word">{editor.item.word.text}</span> {editor.item.word.key}</DialogDescription>
          <label className="teacher-field">Mistake type<select value={editType} onChange={(event) => setEditType(event.target.value as TeacherLabelType)}>{TEACHER_LABEL_TYPES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
          <label className="teacher-field">Optional short note<textarea value={editNote} onChange={(event) => setEditNote(event.target.value)} maxLength={2000} placeholder="A concise note for the student"/></label>
          <Button onClick={() => void persist(editor.item, editor.verdict, editType, editNote)}><Save/>Save label</Button>
        </>}
      </DialogContent>
    </Dialog>
  </main>;
}

function TakeReview({ take, takeIndex, labels, missedMode, playhead, audioRefs, clipRef, pauseOthers, playClip, plainEditor, setPlayhead }: {
  take: LoadedTake;
  takeIndex: number;
  labels: Record<string, TeacherLabel>;
  missedMode: boolean;
  playhead: { sessionId: string; time: number } | null;
  audioRefs: React.MutableRefObject<Map<string, HTMLAudioElement>>;
  clipRef: React.MutableRefObject<{ sessionId: string; to: number } | null>;
  pauseOthers: (sessionId: string) => void;
  playClip: (sessionId: string, clip: { from: number; to: number } | null) => void;
  plainEditor: (sessionId: string, word: WordResult) => void;
  setPlayhead: (value: { sessionId: string; time: number }) => void;
}) {
  const gold = new Set((take.result.polish ?? []).flatMap((tip) => tip.keys));
  const words = take.result.words.filter((word) => word.status !== "pending" && word.status !== "in_progress");
  const ayahs = [...new Set(words.map((word) => word.key.split(":").slice(0, 2).join(":")))];
  const currentKey = playhead?.sessionId === take.session.id ? teacherPlayingWord(take.result, playhead.time) : null;
  return <article className="teacher-take-card">
    <header><div><span>Take {takeIndex + 1}</span><time dateTime={take.session.created_at}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(take.session.created_at))}</time></div><a href={take.session.signedUrl} download={`${take.session.id}.zip`}><Download/>ZIP</a></header>
    <audio ref={(node) => { if (node) audioRefs.current.set(take.session.id, node); else audioRefs.current.delete(take.session.id); }} controls preload="none" src={take.audioUrl} onPlay={() => pauseOthers(take.session.id)} onPointerDown={() => { clipRef.current = null; }} onKeyDown={(event) => { if (event.key.startsWith("Arrow")) clipRef.current = null; }} onTimeUpdate={(event) => {
      const audio = event.currentTarget;
      setPlayhead({ sessionId: take.session.id, time: audio.currentTime });
      const clip = clipRef.current;
      if (clip?.sessionId === take.session.id && audio.currentTime >= clip.to) { audio.pause(); clipRef.current = null; }
    }}/>
    <div className="teacher-ayahs">
      {ayahs.map((ayah) => <section key={ayah}>
        <div className="teacher-ayah-heading"><span>Ayah {ayah}</span><button onClick={() => playClip(take.session.id, teacherAyahClip(take.result, ayah))}><Play/>Play ayah</button></div>
        <div className="teacher-arabic-line" dir="rtl">
          {words.filter((word) => word.key.startsWith(`${ayah}:`)).map((word) => {
            const status = word.status === "wrong" || word.status === "skipped" ? "red" : word.status === "unsure" ? "grey" : gold.has(word.key) ? "gold" : "plain";
            const id = labelId(take.session.id, word.key);
            return <button key={word.key} className={`teacher-arabic-word is-${status} ${currentKey === word.key ? "is-playing" : ""} ${labels[id] ? "has-label" : ""}`} onClick={() => {
              if (missedMode && status === "plain") plainEditor(take.session.id, word);
              else playClip(take.session.id, teacherWordClip(take.result, word));
            }} title={labels[id] ? `${labels[id].teacher_verdict}${labels[id].note ? ` · ${labels[id].note}` : ""}` : status}>{word.text}{labels[id] && <i/>}</button>;
          })}
        </div>
      </section>)}
    </div>
    <div className="teacher-take-counts"><span className="is-red">{take.session.red_count} red</span><span className="is-grey">{take.session.grey_count} grey</span><span className="is-gold"><Sparkles/>{take.session.gold_count} gold</span><span><CircleHelp/>{take.result.words.length} words</span></div>
  </article>;
}
