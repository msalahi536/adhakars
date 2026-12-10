/** "You": play exactly one word of the user's own recording.
 *
 *  An <audio> element can't do this: seeking inside a recorded webm/mp4 lands on the nearest
 *  keyframe (early, often in the previous word) and `timeupdate`, the only stop signal, fires
 *  every ~0.25 s, so the clip runs into the next word or two. Instead the recording is decoded
 *  once into PCM (as soon as the sheet opens, so the first tap is instant) and the word is cut
 *  from the samples with Web Audio: start and stop are exact to the sample, with a 6 ms fade on
 *  both edges so the cut doesn't click.
 */
import type { CheckResult } from "./checker";
import { clipFor, wordTimeline, type WordSpan } from "./replay";

const FADE = 0.006;

type Ctx = AudioContext;
const AudioCtor = () => (typeof window === "undefined" ? undefined
  : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);

export interface WordClipPlayer {
  /** Start decoding now (call when the sheet opens). Safe to call repeatedly. */
  prepare(): void;
  /** Play the user's own version of `key`. Resolves false when there is nothing to play.
   *  `span` widens the clip (an added word plays the second before the word it was said before). */
  play(key: string, onEnd?: () => void, span?: { before?: number; after?: number }): Promise<boolean>;
  stop(): void;
  dispose(): void;
}

/** Whether the user said this word at all (a skipped word has no audio of its own). */
export const heardWord = (result: CheckResult, key: string) => {
  const w = result.words.find(x => x.key === key);
  return !!w && w.status !== "skipped" && w.at !== undefined && w.end !== undefined;
};
/** Mistake rows of a finished recitation: wrong and skipped words, then words added before a word
 *  (extras of kind "extra"; repeats are not mistakes). Matches mistakeCount. */
export function mistakeRows(result: CheckResult): { key: string; text: string; added: boolean; word?: CheckResult["words"][number] }[] {
  const rows: { key: string; text: string; added: boolean; word?: CheckResult["words"][number] }[] =
    result.words.filter(w => w.status === "wrong" || w.status === "skipped").map(w => ({ key: w.key, text: w.text, added: false, word: w }));
  const seen = new Set<string>();
  for (const e of result.extras ?? []) {
    if (e.kind !== "extra" || seen.has(e.atKey)) continue;
    seen.add(e.atKey);
    const w = result.words.find(x => x.key === e.atKey);
    rows.push({ key: e.atKey, text: w?.text ?? e.atKey, added: true, word: w });
  }
  const order = (k: string) => k.split(":").map(Number);
  return rows.sort((a, b) => { const x = order(a.key), y = order(b.key); return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]! || Number(a.added) - Number(b.added); });
}

export function createWordClipPlayer(recording: Blob | null, result: CheckResult, timeline: WordSpan[] = wordTimeline(result)): WordClipPlayer {
  let ctx: Ctx | null = null;
  let decoding: Promise<AudioBuffer | null> | null = null;
  let current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  let disposed = false;

  const context = () => {
    if (ctx) return ctx;
    const C = AudioCtor();
    ctx = C ? new C() : null;
    return ctx;
  };
  const decode = () => {
    if (!recording) return Promise.resolve(null);
    if (!decoding) {
      decoding = (async () => {
        const c = context();
        if (!c) return null;
        try { return await c.decodeAudioData(await recording.arrayBuffer()); } catch { return null; }
      })();
    }
    return decoding;
  };
  const stop = () => {
    const c = current; current = null;
    if (!c) return;
    c.src.onended = null;
    try { c.src.stop(); } catch { /* already stopped */ }
    c.src.disconnect(); c.gain.disconnect();
  };

  return {
    prepare() { void decode(); },
    async play(key, onEnd, span) {
      stop();
      if (disposed || !heardWord(result, key)) return false;
      const c = context();
      if (!c) return false;
      // resume inside the tap (iOS keeps a context silent until a gesture resumes it)
      if (c.state === "suspended") void c.resume().catch(() => undefined);
      const clip = clipFor(timeline, result, key, span);
      const buf = await decode();
      if (!clip || !buf || disposed) return false;
      const from = Math.min(Math.max(0, clip.from), buf.duration);
      const len = Math.min(clip.to, buf.duration) - from;
      if (len <= 0.02) return false;
      const src = c.createBufferSource(), gain = c.createGain();
      src.buffer = buf; src.connect(gain); gain.connect(c.destination);
      const t0 = c.currentTime + 0.01;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(1, t0 + FADE);
      gain.gain.setValueAtTime(1, t0 + len - FADE);
      gain.gain.linearRampToValueAtTime(0, t0 + len);
      src.onended = () => { if (current?.src === src) { current = null; onEnd?.(); } };
      src.start(t0, from, len);
      current = { src, gain };
      return true;
    },
    stop,
    dispose() { disposed = true; stop(); void ctx?.close().catch(() => undefined); ctx = null; },
  };
}
