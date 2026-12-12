/**
 * Plays one Quran word in a qari's voice.
 *
 * Quran.com's word-by-word clips (audio.qurancdn.com/wbw/…) are missing for about 4% of words, almost always
 * the last word or two of an ayah (checked Dec 2026: 2:2:6-7, 18:5:15-16, 67:2:11 …), so a tap on those played
 * nothing. When the clip can't load, the same word is cut from Mishary Alafasy's full surah recitation using
 * Quran.com's word timings (chapter_recitations/7/{surah}?segments=true); the player seeks straight to it.
 */
import { getChapterAudio, type ChapterAudio } from "@/lib/quran";

const FALLBACK_RECITER = 7; // Mishary Rashid Alafasy (murattal), has word timings on Quran.com
const WBW = "https://audio.qurancdn.com/wbw/";
const chapters = new Map<number, Promise<ChapterAudio>>();
const missing = new Set<string>();

function chapter(s: number) {
  let p = chapters.get(s);
  if (!p) { p = getChapterAudio(FALLBACK_RECITER, s); p.catch(() => chapters.delete(s)); chapters.set(s, p); }
  return p;
}

export function wordClipUrl(key: string): string {
  const [s, a, w] = key.split(":").map((x) => x.padStart(3, "0"));
  return `${WBW}${s}_${a}_${w}.mp3`;
}

export interface QariWordOptions {
  /** The word's own clip URL, when the caller has it (else built from the key). */
  url?: string | null;
  rate?: number;
  /** Called with the element that is playing, so the caller can pause it later. */
  onAudio?: (a: HTMLAudioElement) => void;
  /** Called when the word finishes or fails. */
  onEnd?: () => void;
}

/** Play `key` ("sura:aya:word"). Resolves true once sound starts, false if neither source could play. */
export async function playQariWord(key: string, opts: QariWordOptions = {}): Promise<boolean> {
  const url = opts.url ?? wordClipUrl(key);
  if (!missing.has(url)) {
    const a = new Audio(url);
    if (opts.rate) a.playbackRate = opts.rate;
    opts.onAudio?.(a);
    a.onended = () => opts.onEnd?.();
    try { await a.play(); return true; } catch (e) {
      // NotAllowedError = no user gesture; the fallback would be blocked too
      if (e instanceof DOMException && e.name === "NotAllowedError") { opts.onEnd?.(); return false; }
      missing.add(url);
    }
  }
  return playFromSurah(key, opts);
}

async function playFromSurah(key: string, opts: QariWordOptions): Promise<boolean> {
  const [s, a, w] = key.split(":").map(Number);
  try {
    const ch = await chapter(s);
    const seg = ch.timings.find((t) => t.key === `${s}:${a}`)?.segments.find((x) => x[0] === w);
    if (!seg) throw new Error("no timing");
    const [, from, to] = seg;
    const el = new Audio(ch.url);
    el.preload = "auto";
    if (opts.rate) el.playbackRate = opts.rate;
    opts.onAudio?.(el);
    await new Promise<void>((ok, fail) => { el.onloadedmetadata = () => ok(); el.onerror = () => fail(new Error("load")); setTimeout(() => fail(new Error("timeout")), 12000); });
    el.currentTime = from / 1000;
    const stop = () => { if (el.currentTime * 1000 >= to + 60) { el.pause(); el.ontimeupdate = null; opts.onEnd?.(); } };
    el.ontimeupdate = stop;
    el.onpause = () => { el.ontimeupdate = null; };
    await el.play();
    // timeupdate fires only every ~250ms: also stop on a timer for short words
    setTimeout(() => { if (!el.paused) { el.pause(); opts.onEnd?.(); } }, ((to - from) + 120) / (opts.rate ?? 1));
    return true;
  } catch {
    opts.onEnd?.();
    return false;
  }
}
