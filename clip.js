(() => {
  var __defProp = Object.defineProperty;
  var __returnValue = (v) => v;
  function __exportSetter(name, newValue) {
    this[name] = __returnValue.bind(null, newValue);
  }
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true,
        set: __exportSetter.bind(all, name)
      });
  };

  // src/lib/hifz-ai/word-clip.ts
  var exports_word_clip = {};
  __export(exports_word_clip, {
    createWordClipPlayer: () => createWordClipPlayer,
    encodeWav: () => encodeWav,
    heardWord: () => heardWord,
    mistakeRows: () => mistakeRows,
    sliceSamples: () => sliceSamples
  });

  // src/lib/hifz-ai/replay.ts
  var REPORT_DELAY = 0.2;
  var WORD_TAIL = 0.05;
  var AYAH_END_HOLD = 0.7;
  var PAUSE = 0.3;
  var MAX_WORD = 2.2;
  function wordTimeline(result, opts = {}) {
    const t = result.times;
    if (!t?.length)
      return [];
    const shift = (opts.delay ?? REPORT_DELAY) - (opts.offset ?? 0);
    const spans = [];
    for (const w of result.words) {
      if (w.at === undefined || w.end === undefined)
        continue;
      const start = Math.max(0, (t[w.at] ?? 0) - shift);
      const end = Math.max(start + 0.2, (t[w.end] ?? 0) + (opts.offset ?? 0) + WORD_TAIL);
      spans.push({ key: w.key, start, end });
    }
    for (let i = 0;i < spans.length; i++) {
      const next = spans[i + 1];
      const gap = next ? next.start - spans[i].end : Infinity;
      if (gap < PAUSE)
        continue;
      spans[i].end = next ? Math.min(spans[i].end + AYAH_END_HOLD, next.start - 0.2) : spans[i].end + AYAH_END_HOLD;
      if (next)
        next.start = Math.max(spans[i].end + 0.05, next.start - 0.15);
    }
    for (let i = 1;i < spans.length; i++)
      if (spans[i].start < spans[i - 1].start)
        spans[i].start = spans[i - 1].start;
    for (let i = 0;i + 1 < spans.length; i++)
      spans[i].end = Math.min(spans[i].end, Math.max(spans[i].start + 0.2, spans[i + 1].start));
    return spans;
  }
  function clipFor(timeline, result, key, opts = {}) {
    const before = opts.before ?? 0.05;
    const after = opts.after ?? 0.08;
    const own = timeline.find((s) => s.key === key);
    if (own)
      return { from: Math.max(0, own.start - before), to: Math.min(own.end, own.start + MAX_WORD) + after };
    const order = result.words.map((w) => w.key);
    const i = order.indexOf(key);
    if (i < 0)
      return null;
    const prev = [...timeline].reverse().find((s) => order.indexOf(s.key) < i);
    const next = timeline.find((s) => order.indexOf(s.key) > i);
    if (!prev && !next)
      return null;
    const from = Math.max(0, (prev?.end ?? next.start) - 0.45);
    const to = Math.min((next?.start ?? prev.end) + 0.45, from + MAX_WORD);
    return { from, to };
  }

  // src/lib/hifz-ai/word-clip.ts
  var FADE = 0.006;
  var AudioCtor = () => typeof window === "undefined" ? undefined : window.AudioContext ?? window.webkitAudioContext;
  var heardWord = (result, key) => {
    const w = result.words.find((x) => x.key === key);
    return !!w && w.status !== "skipped" && w.at !== undefined && w.end !== undefined;
  };
  function mistakeRows(result) {
    const rows = result.words.filter((w) => w.status === "wrong" || w.status === "skipped").map((w) => ({ key: w.key, text: w.text, added: false, word: w }));
    const seen = new Set;
    for (const e of result.extras ?? []) {
      if (e.kind !== "extra" || seen.has(e.atKey))
        continue;
      seen.add(e.atKey);
      const w = result.words.find((x) => x.key === e.atKey);
      rows.push({ key: e.atKey, text: w?.text ?? e.atKey, added: true, word: w });
    }
    const order = (k) => k.split(":").map(Number);
    return rows.sort((a, b) => {
      const x = order(a.key), y = order(b.key);
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || Number(a.added) - Number(b.added);
    });
  }
  function encodeWav(samples, rate) {
    const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
    const str = (o, t) => {
      for (let i = 0;i < t.length; i++)
        v.setUint8(o + i, t.charCodeAt(i));
    };
    str(0, "RIFF");
    v.setUint32(4, 36 + samples.length * 2, true);
    str(8, "WAVE");
    str(12, "fmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    str(36, "data");
    v.setUint32(40, samples.length * 2, true);
    for (let i = 0;i < samples.length; i++) {
      const x = Math.max(-1, Math.min(1, samples[i]));
      v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true);
    }
    return new Blob([buf], { type: "audio/wav" });
  }
  function sliceSamples(buf, from, to) {
    const a = Math.max(0, Math.floor(from * buf.sampleRate)), b = Math.min(buf.length, Math.ceil(to * buf.sampleRate));
    const out = new Float32Array(Math.max(0, b - a));
    for (let c = 0;c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0;i < out.length; i++)
        out[i] += d[a + i] / buf.numberOfChannels;
    }
    const f = Math.min(Math.floor(FADE * buf.sampleRate), out.length >> 1);
    for (let i = 0;i < f; i++) {
      const g = i / f;
      out[i] *= g;
      out[out.length - 1 - i] *= g;
    }
    return out;
  }
  function createWordClipPlayer(recording, result, timeline = wordTimeline(result)) {
    let decoding = null;
    const urls = new Map;
    let audio = null, disposed = false;
    const decode = () => {
      if (!recording)
        return Promise.resolve(null);
      decoding ??= (async () => {
        const C = AudioCtor();
        if (!C)
          return null;
        const ctx = new C;
        try {
          return await ctx.decodeAudioData(await recording.arrayBuffer());
        } catch {
          return null;
        } finally {
          ctx.close().catch(() => {
            return;
          });
        }
      })();
      return decoding;
    };
    const idOf = (key, span) => span ? `${key}|${span.before ?? ""}|${span.after ?? ""}` : key;
    const build = (buf, key, span) => {
      const id = idOf(key, span);
      if (urls.has(id))
        return urls.get(id);
      const clip = clipFor(timeline, result, key, span);
      if (!clip)
        return null;
      const samples = sliceSamples(buf, clip.from, Math.min(clip.to, buf.duration));
      if (samples.length < buf.sampleRate * 0.02)
        return null;
      const url = URL.createObjectURL(encodeWav(samples, buf.sampleRate));
      urls.set(id, url);
      return url;
    };
    const stop = () => {
      if (audio) {
        audio.onended = null;
        audio.pause();
        audio = null;
      }
    };
    const start = (url, onEnd) => {
      stop();
      const a = new Audio(url);
      audio = a;
      a.onended = () => {
        if (audio === a) {
          audio = null;
          onEnd?.();
        }
      };
      return a.play().then(() => true, () => {
        if (audio === a)
          audio = null;
        return false;
      });
    };
    return {
      prepare(spans) {
        decode().then((buf) => {
          if (buf && !disposed) {
            for (const s of spans ?? [])
              if (heardWord(result, s.key))
                build(buf, s.key, s.span);
          }
        });
      },
      play(key, onEnd, span) {
        if (disposed || !heardWord(result, key))
          return Promise.resolve(false);
        const ready = urls.get(idOf(key, span));
        if (ready)
          return start(ready, onEnd);
        return decode().then((buf) => {
          const url = buf && !disposed ? build(buf, key, span) : null;
          return url ? start(url, onEnd) : false;
        });
      },
      stop,
      dispose() {
        disposed = true;
        stop();
        urls.forEach((u) => URL.revokeObjectURL(u));
        urls.clear();
      }
    };
  }

  // ../../../tmp/claude-0/-home-claude/e4b43b5b-17ee-5254-afa0-ec5e907ee488/scratchpad/labsrc/clip.ts
  window.wordclip = exports_word_clip;
})();
