import { useEffect, useRef, useState } from "react";
import { Check, Pause, Play, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getChapterAudio, getVerseByKey, type ChapterAudio } from "@/lib/quran";
import { quranPlayer } from "@/lib/quran-player";
import { recitationPlayer } from "@/lib/recitation-player";
import { useAiRecitation } from "@/components/recite/use-ai-recitation";
import type { CheckResult } from "@/lib/hifz-ai";
import { SHEIKH_DEFAULTS, sheikhPlan, turnMistakes, turnState, type SheikhMode as Mode } from "./sheikh-rules";
import "./enhancements.css";

type Stage = "idle" | "sheikh" | "you" | "fix" | "paused" | "done";
type Score = { key: string; clean: boolean; tries: number };
const ayah = (key: string) => key.split(":")[1];

/**
 * Recite with a Sheikh. "Take turns": the qari recites an ayah, the student recites the next one
 * (checked live), and so on. "Repeat after": the qari recites, the student repeats the same ayah.
 * A mistake: the qari recites that ayah once more and the student tries again (up to 2 more tries).
 */
export function SheikhMode({ keys, reciter, close, highlight, level }: { keys: string[]; reciter: number; close: () => void; highlight?: (keys: string[], hidden: boolean) => void; level?: { strictHarakat?: boolean; beginner?: boolean } }) {
  const [settings, setSettings] = useState(SHEIKH_DEFAULTS);
  const [stage, setStage] = useState<Stage>("idle");
  const [step, setStep] = useState(0);
  const [current, setCurrent] = useState("");
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Score[]>([]);
  const [last, setLast] = useState<CheckResult | null>(null);
  const [error, setError] = useState("");
  const token = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const release = useRef<(() => void) | null>(null);
  const finishTurn = useRef(false);
  const chapters = useRef(new Map<string, Promise<ChapterAudio>>());
  const ai = useAiRecitation(0, true, [], false, level);
  const aiRef = useRef(ai); aiRef.current = ai;
  const mark = useRef(highlight); mark.current = highlight;
  const keyString = keys.join(",");
  const plan = sheikhPlan(keys, settings.mode);
  const running = stage === "sheikh" || stage === "you" || stage === "fix";

  useEffect(() => { let canceled = false; void Promise.all(keys.map(getVerseByKey)).then((v) => { if (!canceled) setTexts(Object.fromEntries(v.map((a) => [a.key, a.text]))); }).catch(() => { if (!canceled) setError("The ayat couldn’t load. Please retry."); }); return () => { canceled = true; }; }, [keyString]);
  useEffect(() => () => { token.current++; audio.current?.pause(); release.current?.(); aiRef.current.cancel(); mark.current?.([], false); }, []);

  function halt(next: Stage = "idle") { token.current++; audio.current?.pause(); release.current?.(); release.current = null; aiRef.current.cancel(); mark.current?.([], false); setStage(next); }
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  function chapterAudio(key: string) {
    const id = `${reciter}:${key.split(":")[0]}`;
    let hit = chapters.current.get(id);
    if (!hit) { hit = getChapterAudio(reciter, Number(key.split(":")[0])); hit.catch(() => chapters.current.delete(id)); chapters.current.set(id, hit); }
    return hit;
  }
  async function ayahMs(key: string) {
    try { const t = (await chapterAudio(key)).timings.find((x) => x.key === key); return t ? (t.to - t.from) / settings.speed : 6000; } catch { return 6000; }
  }
  async function playAyah(key: string, id: number) {
    const data = await chapterAudio(key);
    if (token.current !== id) return;
    const timing = data.timings.find((t) => t.key === key);
    if (!timing) throw new Error("This reciter has no ayah timestamps. Choose another reciter in the reader.");
    const a = new Audio(data.url); audio.current = a; a.playbackRate = settings.speed;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = () => { if (settled) return; settled = true; a.pause(); a.ontimeupdate = null; release.current = null; resolve(); };
      release.current = finish;
      a.onloadedmetadata = () => { a.currentTime = timing.from / 1000; };
      a.ontimeupdate = () => { if (a.currentTime >= timing.to / 1000 || token.current !== id) finish(); };
      a.onended = finish; a.onerror = () => { finish(); reject(new Error("The qari’s audio couldn’t play. Check your connection and retry.")); };
      void a.play().catch((e) => { finish(); reject(e); });
    });
  }
  /** One student turn: listen until they finish the ayah. Returns the result, "silent" or null (stopped). */
  async function listen(key: string, id: number): Promise<CheckResult | "silent" | "download" | null> {
    const [sura, aya] = key.split(":").map(Number);
    const started = await aiRef.current.request({ sura, first: aya, last: aya });
    if (token.current !== id) { aiRef.current.cancel(); return null; }
    if (started === "download") return "download";
    if (aiRef.current.phase === "error") throw new Error(aiRef.current.error || "The microphone couldn’t start.");
    const limit = await ayahMs(key);
    const t0 = performance.now();
    let heard = 0, changed = t0;
    finishTurn.current = false;
    for (;;) {
      await sleep(200);
      if (token.current !== id) return null;
      const r = aiRef.current.result;
      const n = r?.heard?.length ?? (r?.words.filter((w) => w.status !== "pending").length ?? 0);
      const now = performance.now();
      if (n !== heard) { heard = n; changed = now; }
      if (r) setLast(r);
      const state = finishTurn.current ? "done" : turnState(r, heard, now - changed, now - t0, limit);
      if (state === "silent") { await aiRef.current.stop(); return "silent"; }
      if (state === "done") return (await aiRef.current.stop()) ?? r ?? null;
    }
  }
  async function run(from = 0) {
    halt(); quranPlayer.pause(); recitationPlayer.pause();
    const id = token.current; setError(""); setLast(null);
    if (from === 0) setScores([]);
    try {
      for (let i = from; i < plan.length; i++) {
        const turn = plan[i];
        if (token.current !== id) return;
        setStep(i); setCurrent(turn.key); setLast(null);
        if (turn.who === "sheikh") {
          setStage("sheikh"); mark.current?.([turn.key], false);
          await playAyah(turn.key, id);
          continue;
        }
        for (let tries = 0; ; tries++) {
          setStage("you"); setLast(null); mark.current?.([turn.key], settings.hide);
          const result = await listen(turn.key, id);
          if (token.current !== id || result === null) return;
          if (result === "download") { setStage("idle"); setError("Download the checker below, then start again."); return; }
          if (result === "silent") { audio.current?.pause(); mark.current?.([], false); setStep(i); setStage("paused"); return; }
          setLast(result);
          const wrong = turnMistakes(result);
          if (!wrong.length || !settings.correct || tries >= settings.tries) {
            setScores((s) => [...s.filter((x) => x.key !== turn.key), { key: turn.key, clean: !wrong.length, tries }]);
            break;
          }
          // a mistake: hear the ayah once more, then try again
          setStage("fix"); mark.current?.([turn.key], false);
          await sleep(900);
          if (token.current !== id) return;
          await playAyah(turn.key, id);
          if (token.current !== id) return;
        }
        await sleep(350);
      }
      if (token.current === id) { mark.current?.([], false); setStage("done"); }
    } catch (e) {
      if (token.current === id) { halt(); setError(e instanceof Error ? e.message : "Recite with a Sheikh couldn’t start. Please retry."); }
    }
  }

  const status = stage === "sheikh" ? `The sheikh recites ayah ${ayah(current)}` : stage === "you" ? (ai.phase === "listening" ? `Your turn: ayah ${ayah(current)}` : "Getting the mic ready…") : stage === "fix" ? `Listen once more, then try ayah ${ayah(current)} again` : stage === "paused" ? "Paused: we didn’t hear you." : stage === "done" ? "Ma shā’ Allāh, done!" : "";
  const clean = scores.filter((s) => s.clean).length;
  const words = stage !== "sheikh" && last?.words.length ? last.words : null;
  const segment = <T extends string | number | boolean>(value: T, options: [T, string][], set: (v: T) => void) => <div className="q2-segments">{options.map(([v, label]) => <Button key={String(v)} size="sm" disabled={running} variant={value === v ? "default" : "outline"} onClick={() => set(v)}>{label}</Button>)}</div>;

  return <Dialog open onOpenChange={(v) => { if (!v) { halt(); close(); } }}><DialogContent className="hx-panel max-h-[85dvh] overflow-y-auto" aria-describedby={undefined}><DialogTitle>Recite with a Sheikh</DialogTitle>
    <div className="q2-setting-row"><span>Mode</span>{segment<Mode>(settings.mode, [["turns", "Take turns"], ["repeat", "Repeat after"]], (mode) => setSettings((s) => ({ ...s, mode })))}</div>
    <p className="hx-sheikh-hint">{settings.mode === "turns" ? "The sheikh recites one ayah, you recite the next." : "The sheikh recites an ayah, you repeat the same one."}</p>
    <div className="q2-setting-row"><span>Speed</span>{segment(settings.speed, [[.75, "0.75×"], [1, "1×"], [1.25, "1.25×"]], (speed) => setSettings((s) => ({ ...s, speed })))}</div>
    <label className="q2-setting-row">Correct my mistakes<Switch aria-label="Correct my mistakes" disabled={running} checked={settings.correct} onCheckedChange={(correct) => setSettings((s) => ({ ...s, correct }))} /></label>
    <label className="q2-setting-row">Hide my ayah (test my memory)<Switch aria-label="Hide my ayah" disabled={running} checked={settings.hide} onCheckedChange={(hide) => setSettings((s) => ({ ...s, hide }))} /></label>

    {stage !== "idle" && <div className={`hx-sheikh-stage hx-sheikh-${stage}`} role="status" aria-live="polite">
      <strong>{status}</strong>
      {plan.length > 0 && <small>{Math.min(step + 1, plan.length)} / {plan.length}</small>}
    </div>}
    <div className={`hx-echo-text ${stage === "you" && settings.hide ? "hx-echo-hidden" : ""}`} dir="rtl">
      {words ? words.map((w) => <span key={w.key} className={`hx-sheikh-word hx-sheikh-${w.status}`}>{w.text} </span>)
        : (current ? [current] : keys.slice(0, 1)).map((key) => <span className="hx-echo-current" key={key}>{texts[key]} </span>)}
    </div>
    {stage === "done" && <p className="hx-status"><Check size={14} className="inline text-accent" /> {clean} of {scores.length} of your ayat clean{scores.some((s) => s.tries) ? ` · ${scores.filter((s) => s.tries).length} fixed after hearing it again` : ""}.</p>}
    {error && <p role="alert">{error}</p>}
    {ai.phase === "download" && <><p>Download the checker once (30 MB). Wi‑Fi recommended.</p><Button onClick={() => { void ai.confirm().then(() => ai.stop()); }}>Download checker</Button></>}
    {ai.phase === "loading" && ai.progress > 0 && ai.progress < 1 && <p className="hx-status">Preparing the checker… {Math.round(ai.progress * 100)}%</p>}

    {stage === "paused"
      ? <div className="q2-segments"><Button onClick={() => void run(step)}><Play />Continue</Button><Button variant="outline" onClick={() => void run(0)}><RotateCcw />Start over</Button></div>
      : <Button onClick={running ? () => halt() : () => void run(0)} disabled={!keys.length}>{running ? <Square /> : stage === "done" ? <RotateCcw /> : <Play />}{running ? "Stop" : stage === "done" ? "Again" : "Start"}</Button>}
    {running && stage === "you" && <Button variant="ghost" onClick={() => { finishTurn.current = true; }}><Pause />I’m done with this ayah</Button>}
  </DialogContent></Dialog>;
}
