/**
 * Live hifz checking: microphone -> recognizer -> checker -> word states for the mushaf.
 *
 *   const session = await startListening({ sura: 67, first: 1, last: 4, modelUrl, onUpdate })
 *   ... onUpdate(result) fires every ~0.3 s with every word's status
 *   const final = await session.stop()
 */
import { SR } from "./fbank";
import { LamListener } from "./lam";
import { MAKHRAJ, SIFAT, SifatListener } from "./sifat";
import { frameEnergy, maddHeld, maddHold, nasalHeld, nasalHold, startHold, syllableUnit, type MaddHold } from "./madd";
import { buildReference, check, loadSurah, type CheckResult } from "./checker";
import { DEFAULT_MODEL_URL, QuranRecognizer } from "./recognizer";
import { cachedAsset } from "./assets";
import { RecitationTracker } from "./tracker";
import { polishTips, type Lean } from "./polish";

let shared: Promise<QuranRecognizer> | null = null;

/** Load the model once per app session (first time downloads ~30 MB, then cached). */
export function getRecognizer(modelUrl = DEFAULT_MODEL_URL, onProgress?: (p: number) => void) {
  shared ??= QuranRecognizer.create({ modelUrl, variant: "own", onProgress }).catch((e) => {
    shared = null; // let the user retry (e.g. after reconnecting)
    throw e;
  });
  return shared;
}

export async function prepareChecker(onProgress?: (p: number) => void) {
  await getRecognizer(DEFAULT_MODEL_URL, onProgress);
  // Whole-Quran index (voice search, follow-along, mutashabihat), then the answer keys, so everything works offline.
  await cachedAsset("/hifz-ai/quran-index.json");
  // Cache answer keys before confirming the one-time download is ready offline.
  for (let start = 1; start <= 114; start += 8) {
    await Promise.all(Array.from({ length: Math.min(8, 115 - start) }, (_, i) =>
      cachedAsset(`/hifz-ai/ayat/${String(start + i).padStart(3, "0")}.json`)));
  }
}

export interface ListenSession {
  stream: MediaStream; // pass to <ReciteStrip stream> for live waveform bars
  stop(): Promise<CheckResult>;
}

export async function startListening(opts: {
  sura: number;
  first: number;
  last: number;
  modelUrl?: string;
  onUpdate: (r: CheckResult) => void;
  /** Live madd meter: called while a long (4 / 6 count) madd is being held, with how full it is,
   *  once more with done: true when the next letter comes, then null. */
  onHold?: (h: MaddHold | null) => void;
  onProgress?: (p: number) => void;
  onError?: (error: unknown) => void;
  stream?: MediaStream;
  /** Caller owns the supplied stream across consecutive pages. Errors still stop it. */
  keepStream?: boolean;
  passages?: { sura: number; first: number; last: number }[];
  /** "all" (lessons): the whole range must be recited, unreached words count as skipped.
   *  "reached" (free reading): judge only as far as the reciter got; the rest stays pending. */
  finish?: "all" | "reached";
  /** Strict harakat (opt-in, beta): also flag a wrong harakah or vowel length when every letter of
   *  the word was right (checked against Hafs 'an 'Asim). Result words carry `issue`. */
  strictHarakat?: boolean;
  /** Beginner level: fewer red words (see tracker BEGINNER); unsure words are shown as correct. */
  beginner?: boolean;
}): Promise<ListenSession> {
  const passages = opts.passages ?? [opts];
  const [rec, references] = await Promise.all([getRecognizer(opts.modelUrl, opts.onProgress), Promise.all(passages.map(async (r) => buildReference(await loadSurah(r.sura), r.sura, r.first, r.last)))]);
  const reference = { words: references.flatMap((r, index) => {
    const offset = references.slice(0, index).reduce((n, part) => n + Array.from(part.norm).length, 0);
    return r.words.map((w) => ({ ...w, s: w.s + offset, e: w.e + offset }));
  }), norm: references.map((r) => r.norm).join("") };
  rec.restart();

  const stream = opts.stream ?? await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
  });
  try {
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  let ctx: AudioContext;
  try {
    ctx = new Ctx({ sampleRate: SR }); // ask for 16 kHz; resample below if refused
  } catch {
    ctx = new Ctx();
  }
  await ctx.resume(); // iOS starts contexts suspended
  const src = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const ratio = ctx.sampleRate / SR;

  let heard = "";
  let conf: number[] = [];
  const times: number[] = [];
  let queue = Promise.resolve();
  let failure: unknown;
  let stopped: Promise<CheckResult> | undefined;
  let last: CheckResult = check(reference, "", false);
  // follows the reciter word by word: re-reading, redoing and starting anywhere move it back, words
  // are only judged once the reciter has clearly moved past them, nothing said means no mistakes
  const tracker = new RecitationTracker(reference, opts.finish ?? "all", { strictHarakat: opts.strictHarakat, beginner: opts.beginner });
  // strict: the lam of Allah, heavy or light, judged from the sound (the model writes it the same)
  // strict, with a model that gives its inner layers: lam of Allah, ra (heavy / light) and the qalqalah
  // bounce, judged by the sifat checkers trained on the teachers' mistake library (sifat.ts)
  let sifat: SifatListener | undefined;
  rec.onLayers = undefined;
  if (opts.strictHarakat) {
    const lam = new LamListener();
    rec.onFeatures = (rows) => lam.push(rows);
    tracker.lam = (t) => lam.heavy(t);
    if (rec.hasLayers) {
      const s = (sifat = new SifatListener());
      rec.onLayers = (t, a, b, f) => s.push(t, a, b, f);
      tracker.lam = (t) => s.score("lam", t);
      tracker.lamSure = SIFAT.sure.lam;
      tracker.sifat = (rule, t) => s.score(rule, t);
    }
  } else rec.onFeatures = undefined;

  const toMono16k = (input: Float32Array): Float32Array => {
    if (ratio === 1) return input.slice();
    const n = Math.floor(input.length / ratio);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // simple averaging resampler (fine for speech at 44.1/48 kHz -> 16 kHz)
      const a = Math.floor(i * ratio);
      const b = Math.min(input.length, Math.floor((i + 1) * ratio));
      let s = 0;
      for (let j = a; j < b; j++) s += input[j];
      out[i] = s / Math.max(1, b - a);
    }
    return out;
  };

  let audioT = 0; // seconds of audio given to the model so far (the clock the sound times use)
  const energy: number[] = []; // loudness of every 10 ms (strict level: the qalqalah bounce)
  const leans: Lean[] = []; // strict level: letters leaning toward a similar letter (polish tips)
  // makhraj letters the sifat checker listens to: a lean under its "sure" (red) is a gold tip instead,
  // from the checker (half sure or more; studio reciters' letters get there 0-0.6% of the time)
  const mkSaid: { letter: string; time: number }[] = [];
  // kasra / damma heard (not the vowel of a starting hamza: ٱهْدِنَا's i is short by nature): weak ones
  // twice or more on the page -> gold tip
  const vowSaid: { v: "ِ" | "ُ"; time: number }[] = [];
  let prevTok = "", prevT = -9, startT = 0; // a vowel in the first 0.6 s after a start / pause is not judged
  const VOW_SETTLE = 0.6;
  const MK_TIP = 0.5;
  const withTips = (r: CheckResult): CheckResult => {
    if (!opts.strictHarakat) return r;
    if (!sifat) return { ...r, polish: polishTips(leans, r.words, times) };
    const s = sifat;
    const mine = mkSaid.map((x) => ({ letter: x.letter, partner: MAKHRAJ[x.letter].like[0], score: s.score(`mk:${x.letter}`, x.time) ?? -1, time: x.time }));
    const limits = Object.fromEntries(Object.keys(MAKHRAJ).map((k) => [k, MK_TIP]));
    const vow = vowSaid.map((x) => {
      const p = s.score(x.v === "ِ" ? "kasra" : "damma", x.time);
      return { letter: x.v, partner: "·", score: p === undefined ? -1 : 1 - p, time: x.time };
    });
    const vlim = { "ِ": SIFAT.sure.kasra, "ُ": SIFAT.sure.damma };
    return { ...r, polish: [...polishTips(leans.filter((l) => !(l.letter in MAKHRAJ)), r.words, times), ...polishTips(mine, r.words, times, limits), ...polishTips(vow, r.words, times, vlim)] };
  };
  let holding: MaddHold | null = null;
  let ended: number | undefined; // when the last hold ended (its final length stays shown a while)
  let endedShort = false; // ...and it was too short: then it stays until the reciter holds a madd again
  const ayahEnds = new Set(reference.words.filter((w, i, all) => all[i + 1]?.key.split(":").slice(0, 2).join(":") !== w.key.split(":").slice(0, 2).join(":")).map((w) => w.key));
  const ayahStarts = reference.words.map((w, i, all) => (i === 0 || all[i - 1].key.split(":").slice(0, 2).join(":") !== w.key.split(":").slice(0, 2).join(":") ? i : -1)).filter((i) => i >= 0);
  const hold = () => {
    if (!opts.onHold) return;
    const chars = Array.from(heard).map((c, i) => ({ c, t: times[i] }));
    const unit = syllableUnit(chars);
    // the word being said; between words (the model heard only the madd so far), the word after the last one heard
    const cur = last.words.find((w) => w.status === "in_progress");
    let key = cur?.key, from = cur?.at;
    if (!cur) {
      let i = last.words.length - 1;
      while (i >= 0 && (last.words[i].status === "pending" || last.words[i].end === undefined)) i--;
      if (i >= 0 && last.words[i + 1]) { key = last.words[i + 1].key; from = last.words[i].end! + 1; }
    }
    const ph = key !== undefined && from !== undefined ? reference.words.find((w) => w.key === key)?.ph : undefined;
    // nothing placed yet (the very start: الٓمٓ, or جَآءَ when starting An-Nasr mid-page): find the
    // word from the letters heard against each ayah's opening
    let h = key !== undefined ? maddHold(chars, audioT, unit, ph !== undefined ? { from: from!, ph } : undefined) : startHold(chars, audioT, unit, reference.words, ayahStarts);
    if (h?.key) key = h.key;
    if (h && h.need === 4 && key && ayahEnds.has(key)) h = null;
    // no madd held: a ghunnah or hidden nun being held (the same meter, 2 counts)
    if (!h) { const nh = nasalHold(chars, audioT); if (nh) h = nh; }
    if (h) { h = { ...h, key }; holding = h; ended = undefined; endedShort = false; opts.onHold(h); }
    else if (holding) {
      const was = holding; holding = null; ended = audioT;
      const f = was.kind === "ghunnah" || was.kind === "ikhfa" ? nasalHeld(chars, unit, was.start!, was.kind) : maddHeld(chars, unit, was.start, was.need as 4 | 6);
      const fin = f ? { ...f, key: was.key } : { ...was, done: true };
      endedShort = !!fin.short;
      opts.onHold(fin);
    }
    // the final length stays up: a good one 1.5 s, a too-short one until the reciter holds a madd
    // again (going back to fix it: the meter comes back on the same word) or 12 s pass
    else if (ended !== undefined && audioT - ended > (endedShort ? 12 : 1.5)) { ended = undefined; endedShort = false; opts.onHold(null); }
  };
  // the phone's mic takes ~0.5 s after the tap to deliver real sound (the first buffers are silent
  // zeros): don't say "listening" before that, or a reciter who starts at once loses the first word
  // (Moe: "qul" missing from the recording itself when starting instantly)
  let heardMic: () => void = () => undefined;
  const micLive = new Promise<void>((resolve) => { heardMic = resolve; });
  node.onaudioprocess = (ev) => {
    const samples = toMono16k(ev.inputBuffer.getChannelData(0));
    for (let i = 0; i < samples.length; i += 64) if (samples[i] !== 0) { heardMic(); break; }
    // keep order: each chunk waits for the previous one
    if (failure || stopped) return;
    queue = queue.then(async () => {
      const em = await rec.accept(samples);
      audioT += samples.length / SR;
      if (opts.strictHarakat) for (const v of frameEnergy(samples)) energy.push(v);
      if (!em.length) { hold(); return; }
      for (const e of em) {
        heard += e.token;
        for (let k = 0; k < e.token.length; k++) { conf.push(e.prob); times.push(e.time); }
        if (e.lean) leans.push({ letter: e.token[0], partner: e.lean.partner, score: e.lean.score, time: e.time });
        if (sifat && e.frame !== undefined) sifat.mark(e.time, e.frame);
        if (sifat && e.token[0] in MAKHRAJ) mkSaid.push({ letter: e.token[0], time: e.time });
        if (e.time - prevT > 0.35) startT = e.time; // the model starts fresh after a pause (bismi's i read thin)
        if (sifat && (e.token === "ِ" || e.token === "ُ") && prevTok !== "ء" && e.time - startT >= VOW_SETTLE) vowSaid.push({ v: e.token, time: e.time });
        prevTok = e.token;
        prevT = e.time;
      }
      last = withTips({ ...tracker.update(heard, conf, times, energy), heard, conf: [...conf], times: [...times] });
      opts.onUpdate(last);
      hold();
    }).catch((error) => {
      failure = error;
      node.disconnect(); src.disconnect(); stream.getTracks().forEach((t) => t.stop());
      void ctx.close().catch(() => undefined);
      opts.onError?.(error);
    });
  };
  src.connect(node);
  node.connect(ctx.destination);
  await Promise.race([micLive, new Promise((r) => setTimeout(r, 2000))]);

  return {
    stream,
    stop() {
      stopped ??= (async () => {
      node.disconnect();
      src.disconnect();
      if (!opts.keepStream) stream.getTracks().forEach((t) => t.stop());
      await queue;
      if (failure) throw failure;
      for (const e of await rec.flush()) {
        heard += e.token;
        for (let k = 0; k < e.token.length; k++) { conf.push(e.prob); times.push(e.time); }
        if (e.lean) leans.push({ letter: e.token[0], partner: e.lean.partner, score: e.lean.score, time: e.time });
        if (sifat && e.frame !== undefined) sifat.mark(e.time, e.frame);
        if (sifat && e.token[0] in MAKHRAJ) mkSaid.push({ letter: e.token[0], time: e.time });
        if (e.time - prevT > 0.35) startT = e.time; // the model starts fresh after a pause (bismi's i read thin)
        if (sifat && (e.token === "ِ" || e.token === "ُ") && prevTok !== "ء" && e.time - startT >= VOW_SETTLE) vowSaid.push({ v: e.token, time: e.time });
        prevTok = e.token;
        prevT = e.time;
      }
      await ctx.close();
      last = withTips({ ...tracker.finish(heard, conf, times, energy), heard, conf: [...conf], times: [...times] });
      opts.onUpdate(last);
      return last;
      })().finally(() => { if (ctx.state !== "closed") void ctx.close().catch(() => undefined); });
      return stopped;
    },
  };
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    throw error;
  }
}
