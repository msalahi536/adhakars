/** "You": play exactly one word of the user's own recording.
 *
 *  Seeking an <audio> element inside the recorded webm/mp4 lands on the nearest keyframe (early,
 *  often in the previous word) and `timeupdate`, the only stop signal, fires every ~0.25 s, so
 *  the clip ran into the next word or two. Web Audio cuts exactly but on iPhone it is muted by
 *  the ring/silent switch and needs an unlocked context, so the button seemed dead.
 *
 *  So: the recording is decoded once into PCM when the sheet opens, each mistake's word is cut
 *  from the samples (exact to the sample, 6 ms fades so it doesn't click) into its own tiny WAV,
 *  and that WAV plays through a plain <audio> element like the qari's word. The clips are built
 *  before any tap, so play() starts synchronously inside the tap (iOS refuses play() after an
 *  await).
 */
import type { CheckResult } from "./checker";
import { clipFor, wordTimeline, type WordSpan } from "./replay";

const FADE = 0.006;

const AudioCtor = () => (typeof window === "undefined" ? undefined
  : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);

export interface WordClipPlayer {
  /** Start decoding now (call when the sheet opens). Safe to call repeatedly. */
  /** Decode now and build these clips ahead of the taps (call when the sheet opens). */
  prepare(spans?: { key: string; span?: { before?: number; after?: number } }[]): void;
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

/** 16-bit mono WAV of `samples` (already faded). */
export function encodeWav(samples: Float32Array, rate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) { const x = Math.max(-1, Math.min(1, samples[i]!)); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return new Blob([buf], { type: "audio/wav" });
}

/** The samples of [from, to) seconds, mixed to mono, with FADE-long ramps on both ends. */
export function sliceSamples(buf: { sampleRate: number; numberOfChannels: number; length: number; getChannelData(c: number): Float32Array }, from: number, to: number): Float32Array {
  const a = Math.max(0, Math.floor(from * buf.sampleRate)), b = Math.min(buf.length, Math.ceil(to * buf.sampleRate));
  const out = new Float32Array(Math.max(0, b - a));
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < out.length; i++) out[i]! += d[a + i]! / buf.numberOfChannels; }
  const f = Math.min(Math.floor(FADE * buf.sampleRate), out.length >> 1);
  for (let i = 0; i < f; i++) { const g = i / f; out[i]! *= g; out[out.length - 1 - i]! *= g; }
  return out;
}

export function createWordClipPlayer(recording: Blob | null, result: CheckResult, timeline: WordSpan[] = wordTimeline(result)): WordClipPlayer {
  let decoding: Promise<AudioBuffer | null> | null = null;
  const urls = new Map<string, string>();
  let audio: HTMLAudioElement | null = null, disposed = false;

  const decode = () => {
    if (!recording) return Promise.resolve(null);
    decoding ??= (async () => {
      const C = AudioCtor();
      if (!C) return null;
      // decoding needs no user gesture and no running context; close it straight after
      const ctx = new C();
      try { return await ctx.decodeAudioData(await recording.arrayBuffer()); } catch { return null; } finally { void ctx.close().catch(() => undefined); }
    })();
    return decoding;
  };
  const idOf = (key: string, span?: { before?: number; after?: number }) => span ? `${key}|${span.before ?? ""}|${span.after ?? ""}` : key;
  const build = (buf: AudioBuffer, key: string, span?: { before?: number; after?: number }) => {
    const id = idOf(key, span);
    if (urls.has(id)) return urls.get(id)!;
    const clip = clipFor(timeline, result, key, span);
    if (!clip) return null;
    const samples = sliceSamples(buf, clip.from, Math.min(clip.to, buf.duration));
    if (samples.length < buf.sampleRate * 0.02) return null;
    const url = URL.createObjectURL(encodeWav(samples, buf.sampleRate));
    urls.set(id, url);
    return url;
  };
  const stop = () => { if (audio) { audio.onended = null; audio.pause(); audio = null; } };
  const start = (url: string, onEnd?: () => void) => {
    stop();
    const a = new Audio(url); audio = a;
    a.onended = () => { if (audio === a) { audio = null; onEnd?.(); } };
    return a.play().then(() => true, () => { if (audio === a) audio = null; return false; });
  };

  return {
    prepare(spans?: { key: string; span?: { before?: number; after?: number } }[]) {
      void decode().then(buf => { if (buf && !disposed) for (const s of spans ?? []) if (heardWord(result, s.key)) build(buf, s.key, s.span); });
    },
    play(key, onEnd, span) {
      if (disposed || !heardWord(result, key)) return Promise.resolve(false);
      const ready = urls.get(idOf(key, span));
      // ready: play inside the tap. Not yet decoded: try after decoding (works on desktop; iOS may refuse).
      if (ready) return start(ready, onEnd);
      return decode().then(buf => { const url = buf && !disposed ? build(buf, key, span) : null; return url ? start(url, onEnd) : false; });
    },
    stop,
    dispose() { disposed = true; stop(); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); },
  };
}
