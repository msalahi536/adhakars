/**
 * Live recitation tracker: follows the reciter word by word and judges each word once.
 *
 * Why not re-check everything on every update (check())? A single forward alignment, re-solved
 * from scratch, has two failure modes on real recitation:
 *   - re-reading a few words after a breath is cheaper to explain as "the NEXT words, said a bit
 *     wrong" than as a repeat, so it ran AHEAD; a moment later more audio flipped the answer and it
 *     jumped BACK (the glitching);
 *   - added words were absorbed as slightly-wrong neighbours instead of being reported.
 *
 * The tracker instead:
 *   1. keeps a committed part (judged words, never revisited) and only aligns the new sounds;
 *   2. aligns them with an alignment that may JUMP BACK to any earlier word start (a re-read / redo)
 *      at a small cost, so a re-read follows the reciter back instead of running ahead;
 *   3. commits a word once the reciter has clearly moved on past it (a few matched sounds after it),
 *      so mistakes appear once and never flicker;
 *   4. reports leftover sounds between words that fit no nearby text as added words ("extra").
 * The newest attempt at a word wins: a mistake corrected by going back is cleared.
 */
import { LAM } from "./lam";
import { MAKHRAJ, qalTargets, raTargets, SIFAT, type SifatRule } from "./sifat";
import { WAQF_LA, WAQF_LAZIM } from "./waqf";
import { aridLength, aridInconsistent, ghunnahShort, ikhfaShort, maddShort, qalqalahBurst, QALQALAH, syllableUnit } from "./madd";
import { harakahIssue, strictLetterIssue, writtenTajweed, isVowel, judgeWord, lev, normalize, same, skeleton, type CheckResult, type ExtraSpeech, type Reference, type WordResult, type WordStatus } from "./checker";

/** Tunables (measured on real spliced recitations, see live.test.ts). */
export const TRACKER = {
  jump: 3, // cost of going back to an earlier word start (≈ 3 mismatched letters)
  skip: 6, // cost of jumping ahead to a later word start (skipped words; one short word can also be deleted letter by letter)
  backWords: 40, // how far back a re-read / redo may go
  startAyah: 1, // first sounds: cost of starting at a later ayah instead of the range start
  startWord: 2.5, // ... or in the middle of an ayah
  commitAfter: 4, // a word is final once this many matching consonants follow it
  minExtra: 3, // consonants of unexplained speech that count as added words
  farWords: 8, // a jump back further than this needs twice the evidence before words are judged
  aheadWords: 40, // how far ahead the reciter can be found again
  skipToSurah: 3,
  skipToAyah: 5, // leaving out the rest of an ayah / a whole ayah // finishing (or cutting short) a surah and starting the next one
  farBack: 3, // extra cost for going back many words (0.06 per word)
  sureStart: 7,
  decideStart: 16, // consonants after which the start is decided even if another place is close in cost
  ambiguous: 3, // another start place this close in cost: not sure where the reciter began yet // consonants needed before showing a start anywhere but the passage start
  swapConf: 0.95, // a single swapped letter is a mistake when the model is at least this sure of it
  verify: 4, // a jump back is believed once this many consonants after it match (at most 1 off)
};
/**
 * Is this leftover speech a word's worth? 3+ consonants, or 2 solid ones (وَمَا, مِن, بِمَا): soft
 * letters a breath or a restart can make (ء ه ع ح, the nasal ں) do not count towards 2.
 */
const SOFT = new Set(["ء", "ه", "ع", "ح", "ں"]);
export function wordsWorth(sk: string[]): boolean {
  const solid = sk.filter((c) => !SOFT.has(c)).length;
  return solid >= 2 || (sk.length >= TRACKER.minExtra && solid >= 1);
}
/** Exactly one letter differs, the letters are not alike or soft, and the model was sure of it. */
/** the model's lowest confidence on a letter of a word (vowels, the nasal ں and the bounce ڇ left out) */
export function letterConf(heard: { c: string; p: number }[]): number {
  let m = 1;
  for (const h of heard) if (h.c.trim() && !isVowel(h.c) && h.c !== "ں" && h.c !== "ڇ") m = Math.min(m, h.p);
  return m;
}

/** Beginner level: how sure the model must be of every letter of a word before it turns red. */
export const BEGINNER = { letterConf: 0.9 };

/** How sure the model must be of a ي heard as و (or و as ي) for it to count as a swapped word. */
export const LONG_VOWEL_SWAP_CONF = 0.85;
export function letterSwap(expected: string, heard: { c: string; p: number }[], minConf = TRACKER.swapConf): boolean {
  const nasal = (c: string) => (c === "ں" ? "ن" : c);
  const exp = skeleton(expected).map(nasal);
  const got: { c: string; p: number }[] = [];
  for (const h of heard) {
    const k = skeleton(h.c)[0];
    if (!k) continue;
    const c = nasal(k);
    if (got.length && got[got.length - 1].c === c) { got[got.length - 1].p = Math.max(got[got.length - 1].p, h.p); continue; }
    got.push({ c, p: h.p });
  }
  if (got.length !== exp.length || exp.length < 2) return false;
  const diff = exp.map((c, i) => i).filter((i) => exp[i] !== got[i].c);
  if (diff.length !== 1) return false;
  const i = diff[0], e = exp[i], h = got[i].c;
  // a long ī said as ū (or the other way) inside the word changes the word itself (ٱلْعَٰلَمِينَ said
  // "al-'alamūn"): a clear mistake when the model is very sure; a ي / و glide anywhere else is left alone
  const ya = (c: string) => c === "ي" || c === "ى";
  if (i > 0 && ((ya(e) && h === "و") || (e === "و" && ya(h)))) return got[i].p >= Math.max(minConf, LONG_VOWEL_SWAP_CONF);
  if (same(e, h) || SOFT.has(e) || SOFT.has(h) || e === "ي" || e === "و" || h === "ي" || h === "و") return false;
  return got[i].p >= minConf;
}
const BAN = 1 << 20; // key = tail index * BAN + ref index

const subCost = (a: string, b: string) => {
  if (a === b) return 0;
  const va = isVowel(a), vb = isVowel(b);
  if (va && vb) return 0.5;
  if (va !== vb) return 2; // never let a vowel stand in for a consonant: letters stay with their own word
  return same(a, b) ? 0.5 : 1;
};
// vowels, a glottal onset (ء: restarting a word after a tiny stop) and the tanween nasal (ں) come
// and go in real recitation: cheap to add or drop, so they never pull letters across word boundaries
const gapCost = (c: string) => (isVowel(c) || c === "ء" || c === "ں" ? 0.5 : 1);

/** Edit cost of saying `heard` for `expected`, with the tracker's letter costs. */
function editCost(expected: string[], heard: string[]): number {
  let prev = [0];
  for (let j = 1; j <= heard.length; j++) prev[j] = prev[j - 1] + gapCost(heard[j - 1]);
  for (let i = 1; i <= expected.length; i++) {
    const cur = [prev[0] + gapCost(expected[i - 1])];
    for (let j = 1; j <= heard.length; j++) cur[j] = Math.min(prev[j] + gapCost(expected[i - 1]), cur[j - 1] + gapCost(heard[j - 1]), prev[j - 1] + subCost(expected[i - 1], heard[j - 1]));
    prev = cur;
  }
  return prev[heard.length];
}

/** Cheapest match of `pat` anywhere inside `text` (soft letter classes). Returns [cost, start, end]. */
function bestSub(pat: string[], text: string[]): [number] {
  let prev = new Array(text.length + 1).fill(0);
  for (let i = 1; i <= pat.length; i++) {
    const cur = [i];
    for (let j = 1; j <= text.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (same(pat[i - 1], text[j - 1]) ? 0 : 1));
    prev = cur;
  }
  return [Math.min(...prev)];
}

/**
 * Said around the recitation but not part of it: the isti'adha and basmala before (also Quran words:
 * the basmala's ٱللَّه matched إِلَّا مَا شَاءَ ٱللَّهُ in Al-A'la and jumped the reader to ayah 7), and
 * آمين after Al-Fatiha. They are cut out of what was heard (unless the passage itself contains them).
 */
const OPENERS = [
  "ءَعُۥۥذُبِللَااهِسسَمِۦۦعِلعَلِۦۦمِمِنَششَيطَاانِررَجِۦۦم", // a'udhu billahi s-sami'i l-'alimi mina sh-shaytani r-rajim
  "ءَعُۥۥذُبِللَااهِمِنَششَيطَاانِررَجِۦۦم", // a'udhu billahi mina sh-shaytani r-rajim
  "بِسمِللَااهِررَحمَاانِررَحِۦۦم", // bismillahi r-rahmani r-rahim
].map((o) => skeleton(o));
const OPENER_NAME: ("istiadha" | "basmala")[] = ["istiadha", "istiadha", "basmala"];
/** where each basmala word ends, in skeleton letters: بسم | الله | الرحمن | الرحيم */
const BASMALA_ENDS = (() => {
  const ends: number[] = []; let prev = "", n = 0;
  for (const w of ["بِسمِ", "للَااهِ", "ررَحمَاانِ", "ررَحِۦۦم"]) { for (const c of skeleton(w)) { if (c !== prev) n++; prev = c; } ends.push(n); }
  return ends;
})();
const FATIHA_END = skeleton("ضضَاالِۦۦن"); // ...wa la d-dallin
const AMIN = skeleton("ءَاامِۦۦن");

/** Edit distance of `q` against the best-matching stretch of `seg`: [cost, start, end). */
function fitIn(q: string[], seg: string[]): [number, number, number] {
  const m = seg.length;
  let prev = new Array(m + 1).fill(0), ps = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const cur = [i], cs = [0];
    for (let j = 1; j <= m; j++) {
      const a = prev[j - 1] + (q[i - 1] === seg[j - 1] || same(q[i - 1], seg[j - 1]) ? 0 : 1), b = prev[j] + 1, c = cur[j - 1] + 1;
      if (a <= b && a <= c) { cur[j] = a; cs[j] = ps[j - 1]; } else if (b <= c) { cur[j] = b; cs[j] = ps[j]; } else { cur[j] = c; cs[j] = cs[j - 1]; }
    }
    prev = cur; ps = cs;
  }
  let e = 0;
  for (let j = 1; j <= m; j++) if (prev[j] < prev[e]) e = j;
  return [prev[e], ps[e], e];
}
const prefixDist = (q: string[], pat: string[]) => {
  // q against the start of pat (q may be shorter): best over prefix lengths
  let prev = Array.from({ length: pat.length + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const cur = [i];
    for (let j = 1; j <= pat.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (same(q[i - 1], pat[j - 1]) ? 0 : 1));
    prev = cur;
  }
  return Math.min(...prev);
};

type Step = { op: "m" | "i" | "d" | "j"; i: number; j: number; from?: number }; // ref index i, tail index j (m = match/sub); jumps: from -> i

interface Occurrence {
  word: number; // index in reference.words
  steps: Step[];
  complete: boolean; // reached the word's last letter
  firstJ: number;
  lastJ: number; // tail index after the last sound used (exclusive)
}

interface Judged {
  result: WordResult;
  extras: ExtraSpeech[];
  inside: boolean; // a word skipped between two words said in the same go (a real skip, even in a redo)
}

/** A pause this long (s) after a word = the reciter stopped there. */
const STOP_GAP = 0.5;
/** The vowel heard at a stop must be at least this sure (studio reciters: 1 ayah end in 600 heard so). */
const STOP_VOWEL_CONF = 0.5;
/** dB below the word's loudest moment that counts as silence. */
const STOP_QUIET = 25;

// Strict level, a vowel inside a word: judged from this confidence. Phase 8 is a little less sure of
// vowels than Phase 6 (it no longer "corrects" them), so 0.75 hid real mistakes - Laiba's ٱلْوَتْرِ
// said "wutr" was heard at 0.62. 0.6 on 500 studio ayat (9,763 words): clean flags unchanged at 11.
const HARAKAH_MID = 0.6;
// Strict level: tajweed slips the model writes as said (see writtenTajweed), when it is 80% sure.
// 16 QDAT people Phase 8 never heard: short madd 11/20, no ghunnah 6/7, clear nun 6/11 now shown
// (before: 0, 1, 1); none of their correct ones flagged. 500 studio ayat: 4 more madd flags in 9,763 words.
const WRITTEN_TJ = true;
const WRITTEN_TJ_CONF = 0.8;

export class RecitationTracker {
  private ref: string[];
  private wordStart: number[];
  private wordOf: Int32Array; // ref char -> word index
  private isWordStart: Uint8Array;
  private ayahFirst: Uint8Array;
  // committed state
  private pos = 0; // ref char index the reciter is at after the committed words
  private hcut = 0; // normalized heard index: sounds before it are committed
  private started = false;
  private committed = new Map<number, WordResult>(); // word index -> result (newest attempt)
  private extras: ExtraSpeech[] = [];
  private reached = 0; // furthest ref char ever reached
  private startWord = -1; // where the recitation began
  private dropped: [number, number][] = []; // raw heard index ranges cut out (isti'adha, basmala, amin)
  private openers: string[][];
  private openerNames: ("istiadha" | "basmala")[];
  private opened: { istiadha?: "saying" | "said"; basmala?: "saying" | "said"; basmalaWords?: number } = {};
  private amin: boolean;
  private aminZone: [number, number]; // ref chars of Al-Fatiha's last ayah

  private raw: { c: string; p: number; t?: number }[] = []; // everything heard, as heard (harakat + length kept), and when
  private pace: number | undefined; // the reciter's plain-syllable time (madd.ts), worked out once per step
  private energy: number[] | undefined; // loudness per 10 ms (qalqalah at a stop)
  /** beginner: a word turns red only when the model clearly heard a different word (see BEGINNER) */
  constructor(private reference: Reference, private finishMode: "all" | "reached" = "all", private opts: { strictHarakat?: boolean; beginner?: boolean } = {}) {
    this.ref = Array.from(reference.norm);
    this.wordStart = reference.words.map((w) => w.s);
    this.wordOf = new Int32Array(this.ref.length + 1).fill(reference.words.length - 1);
    this.isWordStart = new Uint8Array(this.ref.length + 1);
    this.ayahFirst = new Uint8Array(reference.words.length);
    reference.words.forEach((w, k) => {
      for (let i = w.s; i < w.e; i++) this.wordOf[i] = k;
      this.isWordStart[w.s] = 1;
      this.ayahFirst[k] = w.key.endsWith(":1") ? 1 : 0;
    });
    const refSk = skeleton(reference.norm);
    // a passage that itself contains the basmala (Al-Fatiha 1:1, An-Naml 27:30) keeps it as text
    const keep = OPENERS.map((o) => fitIn(o, refSk)[0] > 1);
    this.openers = OPENERS.filter((_, k) => keep[k]);
    this.openerNames = OPENER_NAME.filter((_, k) => keep[k]);
    this.amin = reference.words.some((w) => w.key === "1:7:9");
    // "amin" is only said right after Al-Fatiha: elsewhere ءَامَنُوا (2:9, 2:13…) sounds the same
    const f7 = reference.words.findIndex((w) => w.key.startsWith("1:7:"));
    const f9 = reference.words.findIndex((w) => w.key === "1:7:9");
    this.aminZone = f7 >= 0 && f9 >= 0 ? [reference.words[f7].s, reference.words[f9].e] : [-1, -1];
  }

  /** Cut isti'adha / basmala / amin out of the not-yet-committed sounds. True = still saying one. */
  private cutOpeners(rec: string[], idx: number[], final = false): boolean {
    const sk: string[] = [], at: number[] = [];
    for (let k = this.hcut; k < rec.length; k++) {
      const c = skeleton(rec[k])[0];
      if (c && sk[sk.length - 1] !== c) { sk.push(c); at.push(k); }
    }
    const raw = (k: number) => (k < idx.length ? idx[k] : (idx[idx.length - 1] ?? 0) + 1);
    const endRaw = (e: number) => (e < at.length ? raw(at[e]) : raw(rec.length));
    for (const [k, o] of this.openers.entries()) {
      if (sk.length < o.length * 0.7) continue;
      const [cost, b, e] = fitIn(o, sk);
      // cut once it is over (its last letter arrives a moment late: wait for the next sound)
      if (e > b && cost <= Math.floor(o.length * 0.25) && (e < sk.length || final)) {
        this.dropped.push([raw(at[b]), endRaw(e)]);
        this.opened[this.openerNames[k]] = "said";
        if (this.openerNames[k] === "basmala") this.opened.basmalaWords = 4;
        return true;
      }
    }
    if (this.amin && this.pos >= this.aminZone[0] && this.pos <= this.aminZone[1] && sk.length >= FATIHA_END.length + 2) {
      const pat = [...FATIHA_END, ...AMIN];
      const [cost, b, e] = fitIn(pat, sk);
      if (cost <= 1 && e - b >= pat.length - 1 && e >= sk.length - 1) {
        const from = e - AMIN.length;
        if (sk[from] === "ء" || sk[from + 1] === "م") { this.dropped.push([raw(at[from]), endRaw(e)]); return true; }
      }
    }
    // nothing placed yet and the sounds so far are the start of an opener: wait for it to finish
    if (!this.started && sk.length >= 2) {
      for (const [k, o] of this.openers.entries()) {
        if (sk.length <= o.length + 1 && prefixDist(sk, o) <= Math.max(1, Math.floor(Math.min(sk.length, o.length) * 0.25))) {
          const name = this.openerNames[k];
          if (this.opened[name] !== "said") {
            this.opened[name] = "saying";
            // words done: a word counts once the first letter of the next one is heard (its end is then sure)
            if (name === "basmala") this.opened.basmalaWords = BASMALA_ENDS.filter((e) => e < sk.length).length;
          }
          this.waiting = true;
          return false;
        }
      }
    }
    this.waiting = false;
    return false;
  }
  private waiting = false;
  private lastCost = 0;
  /**
   * Before anything is judged: could the reciter just as well have started in another ayah? Several
   * ayat open the same way (Al-Baqarah 2:68 / 2:69 / 2:70 قَالُوا ادْعُ لَنَا رَبَّكَ يُبَيِّن لَّنَا مَا…):
   * keep following without judging until the words tell them apart.
   */
  private ambiguousStart(tail: string[], occ: Occurrence[]): boolean {
    const best = this.lastCost;
    const ayah = (k: number) => this.reference.words[k].key.split(":").slice(0, 2).join(":");
    const a0 = ayah(occ[0].word);
    const banned = new Set<number>();
    this.reference.words.forEach((w, k) => { if (ayah(k) === a0) banned.add(-1 - k); });
    this.alignOnce(tail, banned);
    const alt = this.lastCost;
    this.lastCost = best;
    return alt - best < TRACKER.ambiguous;
  }
  private superseded: WordResult[] = []; // earlier tries of words that were then re-recited
  /**
   * Went wrong, then went back and recited it right (e.g. continued into a similar ayah from
   * elsewhere, realised, and restarted the ayah): the correct re-read wins, but the wrong try is
   * still a mistake. Report it as added words where it happened, when it really differed from the
   * text (3+ real letter changes in a run of words). A word merely cut short before a breath and
   * re-read (its sounds are the word's opening) is not a wrong try.
   */
  private wrongTries(tries: WordResult[]) {
    if (!tries.length) return;
    const order = new Map(this.reference.words.map((w, i) => [w.key, i]));
    const sorted = tries.filter((t) => t.heard && t.status !== "correct").sort((a, b) => order.get(a.key)! - order.get(b.key)!);
    let run: WordResult[] = [];
    const flush = () => {
      let changes = 0;
      const heard: string[] = [];
      for (const t of run) {
        const exp = skeleton(t.expected), got = skeleton(t.heard ?? "");
        const cut = got.length < exp.length && lev(exp.slice(0, got.length), got) === 0;
        if (cut) continue;
        changes += lev(exp, got);
        heard.push(...got);
      }
      if (changes >= 3 && wordsWorth(heard) && !this.extras.some((x) => x.atKey === run[0].key && x.kind === "extra")) {
        this.extras.push({ atKey: run[0].key, heard: heard.join(""), kind: "extra" });
      }
      run = [];
    };
    for (const t of sorted) {
      if (run.length && order.get(t.key)! !== order.get(run[run.length - 1].key)! + 1) flush();
      run.push(t);
    }
    flush();
  }

  /** Going back: a few words (a breath) is cheap, far back (another surah's opening) less so. */
  private backCost(i: number) {
    const back = Math.max(0, this.wordOf[Math.min(this.pos, this.ref.length - 1)] - this.wordOf[i]);
    // redoing from the start of an ayah is the most natural way back, even a long way back
    if (this.ayahFirst[this.wordOf[i]]) return TRACKER.jump + Math.min(1, back * 0.02);
    return TRACKER.jump + Math.min(TRACKER.farBack, back * 0.06);
  }
  /** A word-final qalqalah letter (raw index `last`) at a stop said flat: no burst after it. A stop =
   *  nothing heard for 0.5 s after the word (char index `after` = the first sound after it). */
  /**
   * The reciter stopped after this word (a pause of STOP_GAP s or more, or nothing after it) and the
   * model heard a short vowel after its last letter. Only when the text's last sound is a letter:
   * a word that ends on a long vowel (عَلِيمًا -> عَلِيمَا) keeps it at a stop.
   */
  private vowelStop(ph: string, last: number, after: number): boolean {
    // a qalqalah letter's bounce sounds like a short vowel (حَمِيدْ heard "حَمِۦدڇَ"), and so does a
    // rolled ر at a stop (ٱلْقَرَارِ heard "قَرَارَ" from a studio reciter): not judged here
    const end = Array.from(ph).pop();
    if (!end || isVowel(end) || end === "ڇ" || end === "ر") return false;
    let k = after - 1;
    while (k > last && this.raw[k].c === "ڇ") k--;
    const v = this.raw[k];
    if (!v || !"َُِ".includes(v.c) || v.p < STOP_VOWEL_CONF || v.t === undefined) return false;
    // the vowel must come after the word's last letter (not a vowel inside it)
    if (k <= last && !isVowel(this.raw[last].c)) return false;
    const next = this.raw[after]?.t;
    if (next === undefined) return this.finished;
    if (next - v.t < STOP_GAP || !this.energy) return false;
    // a real stop is silence (the model's own timing has gaps inside joined recitation too):
    // 0.25 s, within the next second, far below how loud the word was
    const fps = QALQALAH.fps, a = Math.max(0, Math.floor((v.t - 0.4) * fps)), b = Math.floor(v.t * fps);
    let peak = -Infinity;
    for (let i = a; i <= b && i < this.energy.length; i++) peak = Math.max(peak, this.energy[i]);
    let run = 0;
    for (let i = b; i < Math.min(this.energy.length, b + fps); i++) {
      run = this.energy[i] < peak - STOP_QUIET ? run + 1 : 0;
      if (run >= 0.25 * fps) return true;
    }
    return false;
  }
  /** Scores the lam of Allah heard at a time (0 light .. 1 heavy), set by the listener in strict mode. */
  lam?: (t: number) => number | undefined;
  /** How sure `lam` must be of the other way (the sifat checker is calibrated differently from the old one). */
  lamSure = LAM.sure;
  /** Strict, models with inner layers: scores a ra (0 light .. 1 heavy) or a qalqalah letter (0 flat ..
   *  1 bounced) heard at a time (sifat.ts). */
  sifat?: (rule: SifatRule | `mk:${string}`, t: number) => number | undefined;
  /** Did the reciter stop right after the sound at raw index `last` (first sound after it: `after`)?
   *  A gap of STOP_GAP s, nothing heard after it at the end, or (with loudness) real silence. */
  private stoppedAfter(last: number, after: number): boolean {
    const t = this.raw[last]?.t;
    if (t === undefined) return false;
    const next = this.raw[after]?.t;
    if (next === undefined) return this.finished;
    return next - t >= STOP_GAP;
  }
  /** Started this word after a pause (a restart): the time before its first sound. */
  private pausedBefore(from: number): boolean {
    const a = this.raw[from - 1]?.t, b = this.raw[from]?.t;
    return a === undefined ? b !== undefined : b !== undefined && b - a >= STOP_GAP;
  }
  /**
   * A ra said heavy where the Mushaf has it light or the other way (strict, sifat checker), or a sakin
   * qalqalah letter said flat (no bounce). Only clear calls: the checker sure at SIFAT.sure, and the
   * heard letters lined up one to one with the text's (a word heard with one ra too many is not judged).
   */
  private sifatWrong(from: number, to: number, ph: string): "ra" | "qalqalah" | "makhraj" | "ikhfa" | "shaddah" | "madd" | undefined {
    if (!this.sifat) return undefined;
    let last = to - 1;
    while (last > from && (isVowel(this.raw[last].c) || this.raw[last].c === "ڇ")) last--;
    const stopped = this.stoppedAfter(to - 1, to);
    const heard = this.raw.slice(from, to);
    // the n-th run of a letter in what was heard -> its raw index
    const runs = (letter: string) => {
      const out: number[] = [];
      heard.forEach((x, i) => { if (x.c === letter && heard[i - 1]?.c !== letter) out.push(from + i); });
      return out;
    };
    const textRuns = (letter: string) => Array.from(ph).filter((c, i, a) => c === letter && a[i - 1] !== letter).length;
    const ra = raTargets(ph, stopped);
    if (ra.length) {
      const at = runs("ر");
      if (at.length === textRuns("ر")) for (const r of ra) {
        const t = this.raw[at[r.nth]]?.t;
        const p = t === undefined ? undefined : this.sifat("ra", t);
        if (p !== undefined && (r.heavy ? p < 1 - SIFAT.sure.ra : p > SIFAT.sure.ra)) return "ra";
      }
    }
    for (const q of qalTargets(ph, stopped)) {
      const at = runs(q.letter);
      if (at.length !== textRuns(q.letter)) continue;
      // (the model writes its bounce mark ڇ for many flat ones too: the checker decides, not the mark)
      const t = this.raw[at[q.nth]]?.t;
      const p = t === undefined ? undefined : this.sifat("qal", t);
      // the model heard the bounce itself (ڇ right after): only a very sure "flat" counts (a reciter's
      // real, if light, bounce on خَلَقَ scored 0.2)
      const bounced = this.raw[at[q.nth] + 1]?.c === "ڇ";
      if (p !== undefined && p < (bounced ? SIFAT.qalBounced : 1 - SIFAT.sure.qal)) return "qalqalah";
    }
    // a hidden / merged nun (ںںں) not held, a doubled letter said single, a long madd said short
    // (the model wrote the sound right but the checker is sure it wasn't held)
    const textRunsOf = (test: (c: string) => boolean) => {
      const cs = Array.from(ph), out: { c: string; len: number; at: number }[] = [];
      cs.forEach((c, i) => { if (test(c) && cs[i - 1] !== c) { let n = 1; while (cs[i + n] === c) n++; out.push({ c, len: n, at: i }); } });
      return out;
    };
    const heardRunsOf = (test: (c: string) => boolean) => {
      const out: { i: number; len: number }[] = [];
      heard.forEach((x, k) => { if (test(x.c) && heard[k - 1]?.c !== x.c) { let n = 1; while (heard[k + n]?.c === x.c) n++; out.push({ i: from + k, len: n }); } });
      return out;
    };
    const held = (rule: "hidden" | "shaddah" | "madd", test: (c: string) => boolean, judge: (len: number) => boolean, where: (at: number, len: number) => boolean = () => true): boolean => {
      const tr = textRunsOf(test), hr = heardRunsOf(test);
      if (!tr.length || tr.length !== hr.length) return false;
      for (let k = 0; k < tr.length; k++) {
        if (!judge(tr[k].len) || !judge(hr[k].len) || !where(tr[k].at, tr[k].len)) continue; // the text has it, and the model wrote it
        const t = this.raw[hr[k].i]?.t;
        const p = t === undefined ? undefined : this.sifat!(rule, t);
        if (p !== undefined && p < 1 - SIFAT.sure[rule]) return true;
      }
      return false;
    };
    const cs = Array.from(ph);
    if (held("hidden", (c) => c === "ں", (n) => n >= 3)) return "ikhfa";
    // (not a word's first sound, nor ٱل's sun letter when starting on it - ٱلرَّحْمَـٰنِ، ٱلصِّرَٰطَ: judged poorly there,
    // a correct reading was flagged)
    if (held("shaddah", (c) => !isVowel(c) && !"نمںڇ".includes(c), (n) => n === 2, (at) => at > 0 && !(at === 2 && cs[0] === "ء" && cs[1] === "َ"))) return "shaddah";
    // only a madd that must be long whatever the reciter chooses: before a hamza in the word (muttasil,
    // جَآءَ) or a sakin / doubled letter (lazim, ٱلضَّآلِّينَ). Not one at the word's end (munfasil: 2 is
    // read too) or before its last letter at a stop ('arid: 2, 4 or 6)
    const mustLong = (at: number, len: number) => {
      const rest = cs.slice(at + len).filter((c) => c !== "ڇ"); // (the bounce mark after a stop is no letter)
      const nx = rest[0], after = rest[1];
      if (nx === undefined || after === undefined) return false;
      return nx === "ء" || nx === after || !isVowel(after);
    };
    if (held("madd", (c) => "اۦۥ".includes(c), (n) => n >= 4, mustLong)) return "madd";
    // makhraj: a letter said like its partner (ط like ت, ع like ء, ض like د / ظ ...)
    for (const [letter, mk] of Object.entries(MAKHRAJ)) {
      const n = textRuns(letter);
      if (!n) continue;
      const at = runs(letter);
      if (at.length !== n) continue;
      for (const i of at) {
        const t = this.raw[i]?.t;
        const p = t === undefined ? undefined : this.sifat(`mk:${letter}`, t);
        if (p !== undefined && p > mk.sure) { this.lastMakhraj = { letter, like: mk.like[0] }; return "makhraj"; }
      }
    }
    return undefined;
  }
  private lastMakhraj: { letter: string; like: string } | undefined;
  /**
   * The word holds the lam of Allah (ٱللَّه، لِلَّه، وَٱللَّهُ) and it was said clearly the other way:
   * heavy after a fatha / damma, light after a kasra.
   */
  private lamWrong(from: number, to: number, ph: string, before?: { key: string; ph: string }): boolean {
    // which way the TEXT says (the vowel before it: in this word, or the end of the word before in
    // the same ayah, or the ءَ an ayah starts with), not the vowel the model heard (it may slip)
    // only the name Allah (ٱللَّه، لِلَّه، ٱللَّهُمَّ): لّا also starts كَلَّا، ٱلَّذِينَ (not this rule)
    const cs = Array.from(ph);
    const m = /للَاا?ه/.exec(ph);
    const at = m ? Array.from(ph.slice(0, m.index)).length : -1;
    if (at < 0 || (at > 0 && cs[at - 1] === "ل")) return false;
    let prev = at > 0 ? cs[at - 1] : before ? Array.from(before.ph).pop() : undefined;
    if (prev === "ء" || prev === "ٱ") prev = at > 1 ? cs[at - 2] : undefined;
    // started on this word after a pause (stopped on the word before): the name begins heavy
    if (at === 0 && this.sifat && this.pausedBefore(from)) prev = "َ";
    const heavy = prev === "َ" || prev === "ُ" || prev === "ا" || prev === "ۥ" ? true : prev === "ِ" || prev === "ۦ" ? false : undefined;
    if (heavy === undefined) return false;
    // where the lam was heard: the first لل followed by its long a in this word's sounds
    const s = this.raw.slice(0, to).map((x) => x.c).join("");
    for (let i = Math.max(from, 1); i + 3 < to; i++) {
      if (s[i] !== "ل" || s[i + 1] !== "ل" || s[i + 2] !== "َ" || s[i + 3] !== "ا" || s[i - 1] === "ل") continue;
      if (!/^ا?ه/.test(s.slice(i + 4, i + 6))) continue;
      const t = this.raw[i].t;
      const p = t === undefined ? undefined : this.lam!(t);
      if (p === undefined) return false;
      return heavy ? p < 1 - this.lamSure : p > this.lamSure;
    }
    return false;
  }
  /**
   * The reciter started this word on its hamzat al-wasl (heard ء + vowel, after a stop) with the wrong
   * vowel. Hafs: fatha on the article (ٱلْ), damma when the third letter has a damma (ٱهْدِنَا is
   * kasra, ٱدْعُوا is damma), kasra otherwise, and always kasra on ٱبْن، ٱبْنَت، ٱمْرَأَة، ٱمْرُؤ، ٱسْم، ٱثْنَيْن.
   */
  private waslWrong(text: string, from: number, to: number, beforePh?: string): boolean {
    // the ء + vowel may have been counted with the word before (it isn't in this word's text)
    // (or come one sound late, after a stray one heard in the pause: "هءِلمَعدُۥبِ")
    let at = from;
    if (this.raw[from]?.c !== "ء") at = this.raw[from + 1]?.c === "ء" ? from + 1 : this.raw[from - 2]?.c === "ء" ? from - 2 : from;
    const h = this.raw[at], v = this.raw[at + 1];
    if (!h || !v || h.c !== "ء" || !"َُِ".includes(v.c) || (v.p ?? 1) < 0.7) return false;
    // the word before ends in a hamza (جَزَآءُ ٱلْكَٰفِرِينَ): that ء and vowel are its own
    if (at < from && beforePh && /ء[َُِ]?$/.test(beforePh)) return false;
    // a restart: silence just before the ء (the reciter stopped, then began this word)
    if (at > 0) {
      const ht = h.t;
      if (ht === undefined || !this.energy) return false;
      // mostly quiet (a room's noise pops above the line now and then): 0.3 s of the 0.8 s before
      const q = this.quietBetween(at);
      if (q === undefined || q < 0.3) return false;
    }
    const letters = Array.from(text.slice(1)).filter((c) => /[\u0621-\u064A\u0671]/.test(c));
    const harakaOf = (n: number) => {
      // the first haraka mark after the n-th letter (0-based, after the ٱ)
      let seen = -1;
      for (const c of Array.from(text.slice(1))) {
        if (/[\u0621-\u064A\u0671]/.test(c)) { seen++; continue; }
        if (seen === n && "َُِ".includes(c)) return c;
      }
      return undefined;
    };
    const stem = letters.join("");
    let want: string;
    if (letters[0] === "ل") want = "َ";
    else if (/^(بن|بنت|مرأ|مرؤ|سم|ثن|ثنت)/.test(stem)) want = "ِ";
    else want = harakaOf(1) === "ُ" ? "ُ" : "ِ";
    return v.c !== want;
  }
  /** The word ends on a nun / tanwin that the text merges into the next word's ل / ر, and a clear ن was heard. */
  private clearNun(w: { text: string; ph: string }, next: { ph: string; key: string } | undefined, last: number, after: number): boolean {
    if (!next || !/^(لل|رر)/.test(next.ph) || w.ph.endsWith("ن")) return false;
    if (!/(نْ?|[ًٌٍ]|[ًٌٍ][ا]?)$/.test(w.text.replace(/[ۭۢۜ۟۠ۥۦ]/g, ""))) return false;
    // a ن heard after the word's last letter, before the next word's ل / ر
    for (let i = last + 1; i < Math.min(this.raw.length, after + 3); i++) {
      const c = this.raw[i].c;
      if (c === "ن") return (this.raw[i].p ?? 1) >= 0.7;
      if (!isVowel(c)) return false;
    }
    return false;
  }
  /**
   * Seconds of (mostly) silence between the last sound before a word and the word's first sound (both
   * come out of the model a little after they're said, so the gap is read a little earlier), or
   * undefined without loudness / times.
   */
  private quietBetween(at: number, depth?: number): number | undefined {
    // the word before ends at its last letter: its vowel and tanwin nasal (مَثَلًا heard "مَثَلَںںں") can
    // come out late, after the pause
    let k = at - 1;
    while (k > 0 && (isVowel(this.raw[k].c) || this.raw[k].c === "ں")) k--;
    const tb = this.raw[at]?.t, ta = this.raw[k]?.t;
    if (!this.energy || tb === undefined) return undefined;
    const fps = QALQALAH.fps, LAG = 0.25;
    const from = Math.max(0, Math.floor(((ta ?? tb - 1.5) - LAG) * fps)), to = Math.min(this.energy.length, Math.floor((tb - LAG) * fps) + 10);
    if (to - from < 5) return 0;
    let peak = -Infinity, quiet = 0;
    for (let i = Math.max(0, from - 40); i < Math.min(this.energy.length, to + 40); i++) peak = Math.max(peak, this.energy[i]);
    const line = depth !== undefined ? peak - depth : this.silenceLine(to, peak);
    for (let i = from; i < to; i++) if (this.energy[i] < line) quiet++;
    return quiet / fps;
  }
  /**
   * Below this loudness is silence: 20 dB under the speech, or - in a noisy room, where the speech is
   * only ~18 dB over the room (Moe's stop at ۙ: -60 vs -42) - close to the room's own level (its
   * quietest tenth over the last 15 s), as long as that is still clearly under the speech.
   */
  private silenceLine(c: number, peak: number): number {
    const e = this.energy!;
    const v: number[] = [];
    for (let i = Math.max(0, c - 1500); i < Math.min(e.length, c); i += 5) v.push(e[i]);
    v.sort((a, b) => a - b);
    const floor = v.length ? v[Math.floor(v.length / 10)] : -Infinity;
    return Math.max(peak - 20, Math.min(floor + 6, peak - 10));
  }
  /**
   * The word right after a stop sign in the same ayah: "nostop" when the reciter stopped at a ۙ and went
   * straight on with this word (going back to repeat the word before joins them: not flagged), "muststop"
   * when they ran through a ۘ without stopping.
   */
  private waqfIssue(k: number, at: number): "nostop" | "muststop" | undefined {
    const prev = this.reference.words[k - 1], w = this.reference.words[k];
    if (!prev || !w) return undefined;
    const ayah = (key: string) => key.split(":").slice(0, 2).join(":");
    if (ayah(prev.key) !== ayah(w.key)) return undefined;
    const la = WAQF_LA.has(prev.key), lazim = WAQF_LAZIM.has(prev.key);
    if (!la && !lazim) return undefined;
    const q = this.quietBetween(at);
    if (q === undefined) return undefined;
    if (la && q >= 0.3) return "nostop";
    // joined = no pause at all: even a short dip (12 dB, 0.1 s) counts as stopping (a studio reciter's
    // brief stop at 2:26 dips only ~20 dB for 0.3 s)
    if (lazim && (this.quietBetween(at, 12) ?? 1) < 0.1) return "muststop";
    return undefined;
  }
  private aridLens: number[] = []; // each ayah end's madd 'arid length so far (s)
  private aridSeen = new Set<number>();
  /** The madd before this ayah-final word's last letter, far off the reciter's own 'arid length. */
  private aridOff(from: number, to: number): boolean {
    const len = aridLength(this.raw, from, to, this.energy);
    if (len === undefined || this.aridSeen.has(from)) return false;
    this.aridSeen.add(from);
    const off = aridInconsistent(len, this.aridLens);
    this.aridLens.push(len);
    return off !== undefined;
  }
  private flatStop(last: number, after: number): boolean {
    let k = last; // the letter itself, not the bounce mark or a vowel the model wrote after it
    while (k > 0 && (this.raw[k].c === "ڇ" || isVowel(this.raw[k].c))) k--;
    const t = this.raw[k]?.t;
    if (!QALQALAH.on || t === undefined || !this.energy) return false;
    while (after < this.raw.length && (this.raw[after].c === "ڇ" || isVowel(this.raw[after].c))) after++;
    const next = this.raw[after]?.t;
    const end = this.energy.length / QALQALAH.fps;
    if (next !== undefined ? next - t < 0.5 : end - t < 0.5) return false; // joined to the next word, or not heard yet
    // the model heard the bounce (ڇ): trust it. On 159 people (QDAT bench) the loudness alone flagged
    // 6 of 96 who bounced; with this, 1 of 96 (and the same 6 of 41 flat ones caught)
    for (let i = k + 1; i < after; i++) if (this.raw[i].c === "ڇ") return false;
    const b = qalqalahBurst(this.energy, t);
    return b !== undefined && b < QALQALAH.flat;
  }
  private surahFirst(k: number) { return this.reference.words[k].key.endsWith(":1:1"); }
  private front = -1; // word index the reciter is on (rewinds when going back)

  /** Live: everything heard so far (raw emissions), its confidence per character. */
  update(heard: string, conf?: number[], times?: number[], energy?: number[]): CheckResult {
    this.energy = energy;
    return this.step(heard, conf, false, times);
  }

  /** The reciter stopped: judge whatever was said, nothing more. */
  finish(heard: string, conf?: number[], times?: number[], energy?: number[]): CheckResult {
    this.energy = energy;
    return this.step(heard, conf, true, times);
  }

  private finished = false; // finish(): nothing more will be heard
  private step(heard: string, conf: number[] | undefined, final: boolean, times?: number[]): CheckResult {
    this.finished = final;
    if (this.opts.strictHarakat) {
      this.raw = Array.from(heard).map((c, i) => ({ c, p: conf?.[i] ?? 1, t: times?.[i] }));
      this.pace = undefined;
    }
    const n0 = normalize(heard);
    let rec: string[] = [], idx: number[] = [], rconf: number[] = [];
    const load = () => {
      const all = Array.from(n0.s);
      const keep = (k: number) => !this.dropped.some(([a, b]) => n0.idx[k] >= a && n0.idx[k] < b);
      rec = []; idx = []; rconf = [];
      all.forEach((c, k) => { if (keep(k)) { rec.push(c); idx.push(n0.idx[k]); rconf.push(conf ? conf[n0.idx[k]] ?? 1 : 1); } });
    };
    load();
    for (let guard = 0; guard < 4 && this.cutOpeners(rec, idx, final); guard++) load();
    if (this.waiting && !final) return this.output([], rec, idx, rconf, final);
    const tail = rec.slice(this.hcut);
    // too little to place the first sounds yet
    // (breath / glottal sounds alone are never recitation: stopping after only those is no recitation)
    if (!this.started && (skeleton(tail.join("")).length < (final ? 2 : 4) || !wordsWorth(skeleton(tail.join(""))))) return this.output([], rec, idx, rconf, final);
    if (!tail.length) return this.output([], rec, idx, rconf, final);

    const path = this.align(tail);
    const occ = this.occurrences(path, tail.length);
    if (!occ.length) return this.output([], rec, idx, rconf, final);
    // first sounds placed somewhere other than the start of the passage: be sure before showing it
    // (a breath or a stray sound before the first word briefly placed the reciter in a later ayah)
    if (!this.started && !final && occ[0].word !== 0 && !this.surahFirst(occ[0].word) && skeleton(tail.join("")).length < TRACKER.sureStart) return this.output([], rec, idx, rconf, final);

    // commit everything the reciter has clearly moved past
    let upto = -1;
    if (final) upto = occ.length - 1;
    // not sure yet where the reciter began (another place opens the same way): wait - but only so
    // long. A skipped word right after the start makes the true place cost more and kept the start
    // "ambiguous" for the whole recitation, so no mistake showed until the mic stopped.
    else if (!this.started && skeleton(tail.join("")).length < TRACKER.decideStart && this.ambiguousStart(tail, occ)) upto = -1;
    else {
      // going far back (another ayah with the same opening, e.g. 88:8 / 88:2 وُجُوهٌ يَوْمَئِذٍ):
      // be surer before judging anything there
      const posWord = this.wordOf[Math.min(this.pos, this.ref.length - 1)];
      let farJ = -1;
      if (path.length && this.started && posWord - this.wordOf[path[0].op === "j" ? path[0].from ?? path[0].i : path[0].i] > TRACKER.farWords) farJ = 0;
      for (const st of path) if (st.op === "j" && (st.from ?? st.i) > st.i && this.wordOf[st.from ?? st.i] - this.wordOf[st.i] > TRACKER.farWords) farJ = st.j;
      for (let q = occ.length - 2; q >= 0; q--) {
        if (!occ[q].complete) continue;
        const after = path.filter((s) => s.j >= occ[q].lastJ && s.op === "m" && !isVowel(this.ref[s.i]) && subCost(this.ref[s.i], tail[s.j]) === 0).length;
        const need = farJ >= 0 && occ[q].lastJ > farJ ? TRACKER.commitAfter * 2 : TRACKER.commitAfter;
        if (after >= need) { upto = q; break; }
      }
    }
    if (upto >= 0) {
      if (!this.started) { this.started = true; this.startWord = occ[0].word; }
      const judged = this.judge(occ.slice(0, upto + 1), path, tail, rec, idx, rconf, final, occ[upto + 1]);
      const rank = (st: WordStatus) => (st === "correct" ? 0 : st === "unsure" ? 1 : 2);
      const replaced: WordResult[] = [...this.superseded];
      this.superseded = [];
      for (const [k, j] of judged) {
        const before = this.committed.get(k);
        if (before && before.status !== "correct" && rank(j.result.status) < rank(before.status)) replaced.push(before);
        // the newest attempt wins only if it is not worse: going back to fix a mistake clears it,
        // but a "worse re-read" of a word already said right is really added speech
        if (before && rank(j.result.status) > rank(before.status) && !j.inside) {
          // a clearly wrong re-read is added speech; a merely unsure one is just a re-read
          if (rank(j.result.status) === 2 && j.result.heard && skeleton(j.result.heard).length >= TRACKER.minExtra) this.extras.push({ atKey: j.result.key, heard: skeleton(j.result.heard).join(""), kind: "extra" });
          // the word keeps its earlier judgement, but speech found next to it this time still counts
          this.extras.push(...j.extras);
          continue;
        }
        this.committed.set(k, j.result);
        this.extras.push(...j.extras);
      }
      this.wrongTries(replaced);
      const last = occ[upto];
      const w = this.reference.words[last.word];
      this.pos = last.complete ? w.e : this.pos;
      this.front = last.word;
      this.reached = Math.max(this.reached, this.pos);
      this.hcut += final ? tail.length : last.lastJ;
      const rest = final ? [] : occ.slice(upto + 1).map((o) => ({ ...o, firstJ: o.firstJ - last.lastJ, lastJ: o.lastJ - last.lastJ, steps: o.steps.map((s) => ({ ...s, j: s.j - last.lastJ })) }));
      return this.output(rest, rec, idx, rconf, final);
    }
    return this.output(occ, rec, idx, rconf, final);
  }

  /**
   * Align the uncommitted sounds against the text, free end, with jumps back to word starts.
   * Returns the cheapest path (in order).
   */
  /**
   * Align, then check every jump back: a re-read must really re-read. If the words after the jump
   * do not match (a wrong or added word that only looks like an earlier one, e.g. "صَدَقَ" after
   * عَلَيهِم in Al-Fatiha looked like a re-read of "صِرَاطَ"), forbid that jump and align again.
   */
  private align(tail: string[]): Step[] {
    const banned = new Set<number>();
    let path = this.alignOnce(tail, banned);
    for (let round = 0; round < 6; round++) {
      const bad = this.badJumps(path, tail);
      if (!bad.length) break;
      for (const [j, i] of bad) for (let d = -2; d <= 2; d++) if (j + d >= 0) banned.add((j + d) * BAN + i);
      path = this.alignOnce(tail, banned);
    }
    return path;
  }

  /** Jumps back (and starts behind the reciter's position) whose following words do not match. */
  private badJumps(path: Step[], tail: string[]): [number, number][] {
    const out: [number, number][] = [];
    const check = (from: number, j: number, i: number) => {
      let good = 0, bad = 0, q = from;
      for (; q < path.length && path[q].op !== "j" && good < TRACKER.verify && bad <= 1; q++) {
        const st = path[q];
        if (st.op === "m") { if (isVowel(this.ref[st.i])) continue; if (subCost(this.ref[st.i], tail[st.j]) === 0) good++; else bad++; }
        else if (st.op === "d") { if (!isVowel(this.ref[st.i]) && gapCost(this.ref[st.i]) >= 1) bad++; }
        else if (st.op === "i") { if (gapCost(tail[st.j]) >= 1) bad++; }
      }
      const ended = q >= path.length || path[q].op === "j";
      if (bad > 1 || (ended && bad === 1 && good < 2)) out.push([j, i]);
    };
    if (this.started && path.length) {
      const f = path[0];
      const startI = f.op === "j" ? f.from ?? f.i : f.i;
      if (startI < this.pos && this.isWordStart[startI]) check(0, 0, startI);
    }
    path.forEach((st, q) => { if (st.op === "j" && (st.from ?? st.i) > st.i) check(q + 1, st.j, st.i); });
    return out;
  }

  private alignOnce(tail: string[], banned: Set<number>): Step[] {
    const ref = this.ref;
    const m = tail.length;
    // look back far enough for a redo: 40 words, and always the start of the previous ayah (Al-Baqarah
    // 2:25 + 2:26 are 110 words: redoing both must reach back to 2:25)
    let lowWord = this.started ? Math.max(0, this.wordOf[Math.min(this.pos, ref.length - 1)] - TRACKER.backWords) : 0;
    if (this.started) {
      let k = this.wordOf[Math.min(this.pos, ref.length - 1)], starts = 0;
      while (k > 0 && starts < 3) { if (this.ayahFirst[k]) starts++; if (starts < 3) k--; }
      lowWord = Math.min(lowWord, k);
    }
    const lo = this.started ? this.wordStart[lowWord] : 0;
    // the next surah's opening may be further ahead (the rest of this surah cut short, or a wrong
    // turn into the same opening earlier, e.g. Al-Falaq / An-Nas قُلْ أَعُوذُ بِرَبِّ): keep it in view
    let aheadTo = 0;
    const wNow = this.wordOf[Math.min(this.pos, ref.length - 1)];
    for (let k = wNow + 1; k < Math.min(this.reference.words.length, wNow + TRACKER.aheadWords); k++) {
      if (this.surahFirst(k)) { aheadTo = this.wordStart[Math.min(this.reference.words.length - 1, k + 10)] ?? ref.length; break; }
    }
    // and a whole long ayah may be left out: keep the two ayat after the current one in view
    let ayahs = 0;
    for (let k = wNow + 1; k < this.reference.words.length && k < wNow + 80; k++) {
      if (this.ayahFirst[k] && ++ayahs === 2) { aheadTo = Math.max(aheadTo, this.wordStart[Math.min(this.reference.words.length - 1, k + 4)] ?? ref.length); break; }
      if (k === this.reference.words.length - 1) aheadTo = ref.length;
    }
    const hi = Math.min(ref.length, this.started ? Math.max(this.pos + Math.ceil(m * 1.6) + 30, aheadTo) : ref.length);
    const n = hi - lo;
    const INF = 1e9;
    const D = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(INF));
    const B = Array.from({ length: m + 1 }, () => new Int8Array(n + 1)); // 1 m, 2 i, 3 d, 4 j, 5 start
    const J = Array.from({ length: m + 1 }, () => new Int32Array(n + 1)); // jump source
    const at = (i: number) => i - lo;
    // starting points
    if (this.started) {
      D[0][at(this.pos)] = 0; B[0][at(this.pos)] = 5;
      for (let i = lo; i < this.pos; i++) if (this.isWordStart[i] && !banned.has(i)) { D[0][at(i)] = this.backCost(i); B[0][at(i)] = 5; }
    } else {
      for (let k = 0; k < this.reference.words.length; k++) {
        if (banned.has(-1 - k)) continue; // (start word ruled out, see ambiguousStart)
        const s = this.wordStart[k];
        const c = k === 0 || this.surahFirst(k) ? 0 : this.ayahFirst[k] ? TRACKER.startAyah : TRACKER.startWord;
        const ck = c + k * 1e-4; // equally good: the earlier place
        if (s >= lo && s < hi && ck < D[0][at(s)]) { D[0][at(s)] = ck; B[0][at(s)] = 5; }
      }
    }
    const relaxRow = (j: number) => {
      const row = D[j], br = B[j];
      // skipping letters / words (deletions)
      for (let x = 1; x <= n; x++) {
        const c = row[x - 1] + gapCost(ref[lo + x - 1]);
        if (c < row[x]) { row[x] = c; br[x] = 3; }
      }
    };
    const jumpRow = (j: number) => {
      // before the first sound: where to begin is covered by the starting points, but once the
      // recitation is under way a skip can come first (82:3 left out: the وَ of 82:4's وَإِذَا must
      // not be spent on 82:3 just to be able to jump)
      if (j === 0 && !this.started) return;
      const row = D[j], br = B[j], jr = J[j];
      const snap = Float64Array.from(row);
      // going back (re-read / redo): reach any word start from a position ahead of it
      let best = INF, bestAt = -1;
      for (let x = n; x >= 0 && j > 0; x--) {
        if (this.isWordStart[lo + x] && best + this.backCost(lo + x) < row[x] && !banned.has(j * BAN + lo + x)) { row[x] = best + this.backCost(lo + x); br[x] = 4; jr[x] = bestAt; }
        if (snap[x] < best) { best = snap[x]; bestAt = x; }
      }
      // going ahead (skipped words): reach a later word start from a position before it
      best = INF; bestAt = -1;
      for (let x = 0; x <= n; x++) {
        // skipping lands on a new ayah more naturally than mid-ayah (a whole ayah left out:
        // 82:1-4 all open with وَإِذَا, so its وَإِذَا belongs to the next ayah, not the skipped one)
        const wx = this.wordOf[lo + x];
        const sk = this.surahFirst(wx) ? TRACKER.skipToSurah : this.ayahFirst[wx] ? TRACKER.skipToAyah : TRACKER.skip;
        if (this.isWordStart[lo + x] && best + sk < row[x]) { row[x] = best + sk; br[x] = 4; jr[x] = bestAt; }
        if (snap[x] < best) { best = snap[x]; bestAt = x; }
      }
    };
    relaxRow(0);
    jumpRow(0);
    relaxRow(0);
    for (let j = 1; j <= m; j++) {
      const prev = D[j - 1], row = D[j], br = B[j];
      const c = tail[j - 1];
      for (let x = 0; x <= n; x++) {
        // extra sound (insertion). Starting an ayah after a stop, the reciter says a glottal onset
        // + vowel the connected text does not have (hamzat al-wasl: "ءَ" + لَّذِينَ): free there.
        const onset = (c === "ء" || isVowel(c)) && this.isWordStart[lo + x] && this.ayahFirst[this.wordOf[lo + x]];
        let best = prev[x] + (onset ? 0.05 : gapCost(c)), how = 2;
        if (x > 0) {
          const v = prev[x - 1] + subCost(ref[lo + x - 1], c);
          if (v <= best) { best = v; how = 1; }
        }
        row[x] = best; br[x] = how;
      }
      relaxRow(j);
      jumpRow(j);
      relaxRow(j);
    }
    // free end
    let end = 0;
    for (let x = 1; x <= n; x++) if (D[m][x] < D[m][end] || (D[m][x] === D[m][end] && x > end)) end = x;
    this.lastCost = D[m][end];
    const steps: Step[] = [];
    let x = end, j = m;
    let guard = (m + 1) * (n + 1) * 2;
    while (guard-- > 0) {
      const b = B[j][x];
      if (b === 5 || (j === 0 && b === 0)) break;
      if (b === 1) { steps.push({ op: "m", i: lo + x - 1, j: j - 1 }); x--; j--; }
      else if (b === 2) { steps.push({ op: "i", i: lo + x, j: j - 1 }); j--; }
      else if (b === 3) { steps.push({ op: "d", i: lo + x - 1, j }); x--; }
      else if (b === 4) { steps.push({ op: "j", i: lo + x, j, from: lo + J[j][x] }); x = J[j][x]; }
      else break;
    }
    return steps.reverse();
  }

  /** Split the path into visits of words (a word visited twice = two attempts). */
  private occurrences(path: Step[], m: number): Occurrence[] {
    const out: Occurrence[] = [];
    let cur: Occurrence | null = null;
    let nextJ = 0;
    for (const s of path) {
      if (s.op === "j") {
        const from = s.from ?? s.i;
        if (from < s.i) {
          // jumped ahead: the rest of the current word and every word up to the target were skipped
          if (cur && cur.word === this.wordOf[Math.min(from, this.ref.length - 1)]) cur.complete = true;
          for (let k = this.wordOf[Math.min(from, this.ref.length - 1)]; k < this.wordOf[Math.min(s.i, this.ref.length - 1)]; k++) {
            if (this.reference.words[k].s >= from) out.push({ word: k, steps: [], complete: true, firstJ: nextJ, lastJ: nextJ });
          }
        }
        cur = null;
        continue;
      }
      if (s.op === "i") { if (cur) cur.steps.push(s); nextJ = s.j + 1; continue; }
      const w = this.wordOf[s.i];
      if (!cur || cur.word !== w || (s.i === this.wordStart[w] && cur.steps.some((x) => x.op !== "i" && x.i === s.i))) {
        // trailing insertions of the previous word belong between words, not to it
        if (cur) {
          while (cur.steps.length && cur.steps[cur.steps.length - 1].op === "i") cur.steps.pop();
          cur.lastJ = Math.max(cur.firstJ, ...cur.steps.filter((x) => x.op === "m").map((x) => x.j + 1));
        }
        cur = { word: w, steps: [], complete: false, firstJ: s.op === "m" ? s.j : nextJ, lastJ: nextJ };
        out.push(cur);
      }
      cur.steps.push(s);
      if (s.op === "m") nextJ = s.j + 1;
      if (s.i === this.reference.words[w].e - 1) cur.complete = true;
    }
    if (cur) {
      while (cur.steps.length && cur.steps[cur.steps.length - 1].op === "i") cur.steps.pop();
    }
    for (const o of out) {
      const ms = o.steps.filter((x) => x.op !== "d");
      o.firstJ = ms.length ? Math.min(...ms.map((x) => x.j)) : o.firstJ;
      o.lastJ = ms.length ? Math.max(...ms.map((x) => x.j)) + 1 : o.firstJ;
    }
    void m;
    return out;
  }

  /** Judge visits being committed; unexplained speech between them becomes "extra". */
  private judge(occ: Occurrence[], path: Step[], tail: string[], rec: string[], idx: number[], rconf: number[], final: boolean, next?: Occurrence): Map<number, Judged> {
    const out = new Map<number, Judged>();
    const words = this.reference.words;
    const base = this.hcut;
    const wordsJudged: { k: number; o: Occurrence; res: WordResult }[] = [];
    this.resplit(occ, tail);
    const used = new Set<number>();
    for (const s of path) if (s.op === "m") used.add(s.j);
    const trimmed = this.trim(occ, tail, used);
    for (const j of trimmed) used.delete(j);
    const said = (o?: Occurrence) => !!o && o.steps.some((s) => s.op !== "d");
    for (let q = 0; q < occ.length; q++) {
      const o = occ[q];
      const w = words[o.word];
      const expected = this.ref.slice(w.s, w.e).join("");
      const js = o.steps.filter((s) => s.op !== "d").map((s) => s.j);
      if (!o.complete && final) {
        // stopped in the middle of a word: judge it only if most of it was said
        const said = skeleton(js.map((j) => tail[j]).join("")).length;
        if (said < Math.max(1, Math.ceil(skeleton(expected).length * 0.6))) continue;
      }
      const heardTxt = js.map((j) => tail[j]).join("");
      const wconf = js.length ? js.reduce((t, j) => t + rconf[base + j], 0) / js.length : 1;
      const jw = judgeWord(expected, heardTxt, wconf, letterConf(js.map((j) => ({ c: tail[j], p: rconf[base + j] }))));
      let status: WordStatus = jw.status;
      // one clear letter swapped (ٱلصِّرَاطَ said with ز): the word judge leaves a single change in a
      // longer word as "unsure" (the model mishears now and then), but when the model is sure of the
      // swapped-in letter and the two letters don't sound alike, it is a mistake
      if (!this.opts.beginner && status === "unsure" && letterSwap(expected, js.map((j) => ({ c: tail[j], p: rconf[base + j] })))) status = "wrong";
      // beginner level: a "wrong" word the model was not sure of every letter of is given the benefit
      // of the doubt (an accent, a soft voice) - only clear swaps turn red
      if (this.opts.beginner && status === "wrong" && letterConf(js.map((j) => ({ c: tail[j], p: rconf[base + j] }))) < BEGINNER.letterConf) status = "unsure";
      const extras: ExtraSpeech[] = [];
      for (const piece of jw.strays) {
        const kind = this.nearby(piece, o.word) ? "repeat" : "extra";
        extras.push({ atKey: w.key, heard: piece.join(""), kind });
        if (kind === "extra" && status === "correct") status = "unsure";
      }
      const res: WordResult = { key: w.key, text: w.text, status, expected, heard: heardTxt, ...(js.length ? { at: idx[base + js[0]], end: idx[base + js[js.length - 1]] } : {}) };
      // strict harakat: right letters, wrong harakah / vowel length (e.g. مَلِكِ for Hafs's مَالِكِ)
      if (this.opts.strictHarakat && (status === "correct" || status === "unsure") && res.at !== undefined && res.end !== undefined) {
        let to = res.end + 1;
        // its last letter heard twice (a held ت: "ءَنعَمتتُ") still belongs to it, vowel and all
        while (to < this.raw.length && this.raw[to].c === this.raw[res.end].c) to++;
        // the word's sounds run on through vowels and the imalah / ishmam marks after its last letter
        while (to < this.raw.length && (isVowel(this.raw[to].c) || "۪ىؙ".includes(this.raw[to].c))) to++;
        const span = this.raw.slice(res.at, to);
        // the last letter's harakah is judged inside an ayah (no stop expected there)
        const nextW = this.reference.words[o.word + 1];
        const midAyah = !!nextW && nextW.key.split(":").slice(0, 2).join(":") === w.key.split(":").slice(0, 2).join(":");
        let written: ReturnType<typeof writtenTajweed>;
        let sifatIssue: ReturnType<RecitationTracker["sifatWrong"]>;
        const issue = strictLetterIssue(w.ph, span) ?? harakahIssue(w.ph, span, HARAKAH_MID, midAyah, status === "correct" ? "عءيوه" : "يو", 0.55); // last letter: 0.55 (Laiba: رَحمَانَ heard at 0.56 and passed; studio clean 10 -> 11 flags in 16,260 words)
        // (the reciter stopped right after this word, mid-ayah: a stop should carry no vowel at all, so
        //  a different one heard there counts even when the model is less sure of the fading sound)
        // ("unsure" words: the model already heard the letters a little off, so only a held letter
        //  or a ي/و glide may be set aside, never an added hamza: فَٱرْجِعِ heard "فَءَرجَعُ" is not judged)
        if (issue) { res.status = "wrong"; res.issue = issue; }
        // the model wrote the slip itself (2 counts for a 4-count madd, a plain ن for a ghunnah / ikhfa)
        else if (status === "correct" && WRITTEN_TJ && (written = writtenTajweed(w.ph, span, midAyah, WRITTEN_TJ_CONF))) { res.status = "wrong"; res.issue = written; }
        // a long madd (lazim / muttasil) said short: timed, not read from the letters (see madd.ts)
        // (a word whose alif is not said when joined, أَنَا۠, carries no madd there)
        // the lam of Allah: heavy after a fatha / damma, light after a kasra
        else if (status === "correct" && this.lam && this.lamWrong(res.at, to, w.ph, this.reference.words[o.word - 1])) { res.status = "wrong"; res.issue = "lam"; }
        // ra heavy / light, and the qalqalah bounce on a sakin ق ط ب ج د (sifat checkers, strict models with layers)
        else if (status === "correct" && this.sifat && (sifatIssue = this.sifatWrong(res.at, to, w.ph))) { res.status = "wrong"; res.issue = sifatIssue; if (sifatIssue === "makhraj") res.makhraj = this.lastMakhraj; }
        // started on a hamzat al-wasl mid-ayah (after stopping) with the wrong vowel: ٱلْمَغْضُوبِ is "al-"
        // (judged on "unsure" words too: the restart's own ء and vowel don't depend on the rest of the
        //  word, which the model may hear a little off - Moe's ٱلْمَغْضُوبِ heard "لمَعدُۥبِ")
        else if ((status === "correct" || status === "unsure") && w.text.startsWith("ٱ") && this.waslWrong(w.text, res.at, to, this.reference.words[o.word - 1]?.ph)) { res.status = "wrong"; res.issue = "wasl"; }
        // idgham without ghunnah: a nun / tanwin merges fully into a following ل or ر (خَيْرٌ لَّكُمْ ->
        // "khayrul-lakum"); a clear n heard there is a mistake
        else if (status === "correct" && this.clearNun(w, this.reference.words[o.word + 1], res.end, to)) { res.status = "wrong"; res.issue = "idgham"; }
        // the stop signs: stopped at ۙ (must not stop there) and went straight on, or joined through ۘ
        // (must stop there)
        else if ((status === "correct" || status === "unsure") && this.waqfIssue(o.word, res.at)) { res.status = "wrong"; res.issue = this.waqfIssue(o.word, res.at)!; }
        // madd 'arid kept to one length: measured at each ayah end, compared with the reciter's own
        else if (status === "correct" && !midAyah && this.aridOff(res.at, to)) { res.status = "wrong"; res.issue = "arid"; }
        // stopped on a vowel: at a stop the last letter takes sukun (ٱلرَّحِيمِ -> ٱلرَّحِيمْ), never its vowel
        else if (status === "correct" && this.vowelStop(w.ph, res.end, to)) { res.status = "wrong"; res.issue = "stop"; }
        else if (status === "correct" && this.energy && w.ph.endsWith("ڇ") && this.flatStop(res.end, to)) { res.status = "wrong"; res.issue = "qalqalah"; }
        else if (status === "correct" && !w.text.includes("۠") && maddShort(this.raw, res.at, to, (this.pace ??= syllableUnit(this.raw) ?? 0) || undefined, !midAyah, w.ph)) { res.status = "wrong"; res.issue = "madd"; }
        // a doubled nun / mim without its 2-count ghunnah: timed the same way
        else if (status === "correct" && /مممم|نننن/.test(w.ph) && ghunnahShort(this.raw, res.at, to, (this.pace ??= syllableUnit(this.raw) ?? 0) || undefined)) { res.status = "wrong"; res.issue = "ghunnah"; }
        // a hidden / merged nun (أَنتَ، مِن شَرِّ، خَيْرًا يَرَهُۥ) without its nasal held
        else if (status === "correct" && w.ph.includes("ںںں") && ikhfaShort(this.raw, res.at, to, (this.pace ??= syllableUnit(this.raw) ?? 0) || undefined)) { res.status = "wrong"; res.issue = "ikhfa"; }
      }
      wordsJudged.push({ k: o.word, o, res });
      // a real skip inside a redo: a short run of skipped words, right after words said in this go
      let run = 1;
      for (let r = q - 1; r >= 0 && !said(occ[r]); r--) run++;
      for (let r = q + 1; r < occ.length && !said(occ[r]); r++) run++;
      const inside = res.status === "skipped" && run <= 3 && occ.slice(Math.max(0, q - 3), q).some(said) && (occ.slice(q + 1).some(said) || said(next));
      const earlier = out.get(o.word);
      if (earlier) this.superseded.push(earlier.result); // visited again in this go (went back): keep the first try
      out.set(o.word, { result: res, extras, inside });
    }
    // a short word dropped right after a pause (ayah start), with its neighbours said: "unsure", never a skip
    wordsJudged.forEach(({ k, res }, n) => {
      const prev = wordsJudged[n - 1]?.res, nxt = wordsJudged[n + 1]?.res ?? (next ? { status: "correct" } as WordResult : undefined);
      if (res.status === "skipped" && this.ayahFirst[k] && skeleton(res.expected).length <= 3 && prev && prev.status !== "skipped" && nxt && nxt.status !== "skipped") res.status = "unsure";
    });
    // speech between visits that is not a word of the text
    const lastJ = occ.length ? occ[occ.length - 1].lastJ : 0;
    let runStart = -1;
    const flush = (endJ: number) => {
      if (runStart < 0) return;
      const piece = skeleton(tail.slice(runStart, endJ).join(""));
      const before = [...wordsJudged].reverse().find((x) => x.o.lastJ <= runStart);
      const after = wordsJudged.find((x) => x.o.firstJ >= endJ) ?? (next && next.firstJ >= endJ ? { k: next.word } : undefined);
      // only inside the recitation (between two said words), never noise before / after it
      if (wordsWorth(piece) && (before || this.committed.size) && after) {
        const atWord = after.k;
        const kind = this.nearby(piece, atWord) ? "repeat" : "extra";
        const j = out.get(atWord) ?? (before ? out.get(before.k) : undefined);
        const atKey = words[atWord].key;
        if (j) j.extras.push({ atKey, heard: piece.join(""), kind });
        else this.extras.push({ atKey, heard: piece.join(""), kind });
        if (kind === "extra" && j && j.result.status === "correct") j.result.status = "unsure";
      }
      runStart = -1;
    };
    const inWord = new Set<number>();
    for (const o of occ) for (const s of o.steps) if (s.op !== "d") inWord.add(s.j);
    for (let j = 0; j < (final ? tail.length : lastJ); j++) {
      if (!inWord.has(j) && !used.has(j)) { if (runStart < 0) runStart = j; }
      else flush(j);
    }
    flush(final ? tail.length : lastJ);
    void rec;
    return out;
  }

  /**
   * An added word right before / after a word can get glued onto it ("ٱلمَوتَ" + added "يَنقَلِب" ->
   * a "wrong" ٱلمَوت + 2 leftover letters, both too small to report). When the word itself was said
   * exactly and the glued-on sounds, together with the leftover speech beside them, are a word's
   * worth of consonants, peel them off: the word is correct and the whole added piece is reported.
   * Returns the tail indices peeled off.
   */
  private trim(occ: Occurrence[], tail: string[], used: Set<number>): number[] {
    const peeled: number[] = [];
    const inAny = new Set<number>();
    for (const o of occ) for (const s of o.steps) if (s.op !== "d") inAny.add(s.j);
    const free = (j: number) => j >= 0 && j < tail.length && !inAny.has(j) && !used.has(j);
    const cons = (js: number[]) => js.filter((j) => !isVowel(tail[j]) && tail[j] !== "ں" && tail[j] !== "ء").length;
    for (const o of occ) {
      if (!o.complete) continue;
      const js = o.steps.filter((s) => s.op !== "d").map((s) => s.j);
      if (js.length < 2) continue;
      const w = this.reference.words[o.word];
      const exp = this.ref.slice(w.s, w.e);
      const heard = (a: number, b: number) => js.slice(a, b).map((j) => tail[j]);
      if (editCost(exp, heard(0, js.length)) === 0) continue;
      let best: [number, number] | null = null;
      for (let a = 0; a < js.length && !best; a++) {
        for (let b = js.length; b > a; b--) {
          if (a === 0 && b === js.length) continue;
          if (editCost(exp, heard(a, b)) > 0.5) continue;
          // the peeled sounds plus the free speech next to them must be a word's worth
          const left = js.slice(0, a), right = js.slice(b);
          let l = js[0] - 1; const lRun: number[] = []; while (free(l)) lRun.push(l--);
          let r = js[js.length - 1] + 1; const rRun: number[] = []; while (free(r)) rRun.push(r++);
          const sk = (a: number[]) => skeleton([...a].sort((x, y) => x - y).map((j) => tail[j]).join(""));
          const okL = !left.length || wordsWorth(sk([...lRun, ...left]));
          const okR = !right.length || wordsWorth(sk([...right, ...rRun]));
          if (okL && okR) { best = [a, b]; break; }
        }
      }
      if (!best) continue;
      const keep = new Set(js.slice(best[0], best[1]));
      for (const j of js) if (!keep.has(j)) peeled.push(j);
      o.steps = o.steps.filter((s) => s.op === "d" || keep.has(s.j));
      o.firstJ = js[best[0]]; o.lastJ = js[best[1] - 1] + 1;
    }
    for (const j of peeled) inAny.delete(j);
    return peeled;
  }

  /**
   * Between two neighbouring words, the alignment can split the sounds in several equally cheap
   * ways (لِيَبلُوَكُم / ءَيُّكُم both end in كُم: "2:5 whole, 2:6 dropped" costs the same as "both
   * half-said"). Prefer the split that makes the most words exact, like a teacher would.
   */
  private resplit(occ: Occurrence[], tail: string[]) {
    for (let n = 0; n + 1 < occ.length; n++) {
      const A = occ[n], B = occ[n + 1];
      if (B.word !== A.word + 1 || !A.complete || !B.complete) continue;
      const ja = A.steps.filter((s) => s.op !== "d").map((s) => s.j);
      const jb = B.steps.filter((s) => s.op !== "d").map((s) => s.j);
      const js = [...ja, ...jb];
      if (js.length < 2) continue;
      const wa = this.reference.words[A.word], wb = this.reference.words[B.word];
      const ea = this.ref.slice(wa.s, wa.e), eb = this.ref.slice(wb.s, wb.e);
      const part = (e: string[], from: number, to: number) => editCost(e, js.slice(from, to).map((j) => tail[j]));
      const cur = ja.length;
      const score = (p: number) => { const ca = part(ea, 0, p), cb = part(eb, p, js.length); return { c: ca + cb, exact: Number(ca === 0) + Number(cb === 0) }; };
      let best = cur, bs = score(cur);
      for (let p = 0; p <= js.length; p++) {
        const sc = score(p);
        if (sc.c < bs.c - 1e-9 || (Math.abs(sc.c - bs.c) < 1e-9 && sc.exact > bs.exact)) { best = p; bs = sc; }
      }
      if (best === cur) continue;
      const toStep = (j: number): Step => ({ op: "m", i: -1, j });
      A.steps = js.slice(0, best).map(toStep);
      B.steps = js.slice(best).map(toStep);
      A.firstJ = A.steps.length ? A.steps[0].j : A.firstJ; A.lastJ = A.steps.length ? A.steps[A.steps.length - 1].j + 1 : A.firstJ;
      B.firstJ = B.steps.length ? B.steps[0].j : A.lastJ; B.lastJ = B.steps.length ? B.steps[B.steps.length - 1].j + 1 : B.firstJ;
    }
  }

  /**
   * Is this leftover sound a stutter of the words just said (said again), rather than added words?
   * Longer re-reads are already explained by jumping back, so this only needs to catch short ones,
   * and it must be strict: with 2-3 letter words almost anything would "match" loosely.
   */
  private nearby(piece: string[], k: number): boolean {
    const recent = this.reference.words.slice(Math.max(0, k - 4), k + 1).map((x) => skeleton(this.ref.slice(x.s, x.e).join(""))).flat();
    if (!recent.length) return false;
    const [cost] = bestSub(piece, recent);
    return cost <= Math.floor(piece.length * 0.2);
  }

  /** Committed words + the live, not yet final, words of the current path. */
  private output(live: Occurrence[], rec: string[], idx: number[], rconf: number[], final: boolean): CheckResult {
    const words = this.reference.words;
    const shown = new Map<number, WordResult>(this.committed);
    const base = this.hcut;
    let furthest = this.pos;
    let liveAt = -1; // the word the reciter is on now (latest word shown from live sounds)
    if (!final) {
      for (const o of live) {
        const w = words[o.word];
        const expected = this.ref.slice(w.s, w.e).join("");
        const js = o.steps.filter((s) => s.op !== "d").map((s) => s.j);
        const heardTxt = js.map((j) => rec[base + j] ?? "").join("");
        const range = js.length ? { at: idx[base + js[0]], end: idx[base + js[js.length - 1]] } : {};
        furthest = Math.max(furthest, o.complete ? w.e : w.s + 1);
        if (!o.complete) {
          // the word being said: "in progress" once real speech matches its opening letters
          const exp = skeleton(expected), got = skeleton(heardTxt);
          const need = Math.min(2, exp.length);
          let k = 0;
          while (k < need && k < got.length && same(exp[k], got[k])) k++;
          // ...or once its first letter is heard and its madd is being held (جَآءَ: only one letter
          // comes before the hold), so the word is current while the reciter holds it
          const holding = k >= 1 && /[اۥۦ]$/.test(heardTxt);
          if (js.length && (k >= need || holding)) { shown.set(o.word, { key: w.key, text: w.text, status: "in_progress", expected, heard: heardTxt, ...range }); liveAt = o.word; }
          continue;
        }
        const wconf = js.length ? js.reduce((t, j) => t + rconf[base + j], 0) / js.length : 1;
        const jw = judgeWord(expected, heardTxt, wconf, letterConf(js.map((j) => ({ c: rec[base + j] ?? "", p: rconf[base + j] }))));
        // not final yet: a mistake shows once the reciter has moved past it (committed)
        if (jw.status === "correct") { shown.set(o.word, { key: w.key, text: w.text, status: "correct", expected, heard: heardTxt, ...range }); liveAt = o.word; }
        else if (!jw.skippedOutright) { shown.set(o.word, { key: w.key, text: w.text, status: "unsure", expected, heard: heardTxt, ...range }); liveAt = o.word; }
      }
    }
    // going back (a breath and a re-read, or a redo): rewind the highlight to where the reciter is,
    // as if starting again from there. The words after it come back as they are re-read (and all
    // come back when the reciter stops).
    if (liveAt >= 0) this.front = liveAt;
    if (!final && this.front >= 0) for (const k of [...shown.keys()]) if (k > this.front) shown.delete(k);
    this.reached = Math.max(this.reached, furthest);
    const startIndex = this.startWord >= 0 ? words[this.startWord].s : 0;
    const anything = this.committed.size > 0;
    const result: WordResult[] = words.map((w, k) => {
      const r = shown.get(k);
      if (r) return r;
      const expected = this.ref.slice(w.s, w.e).join("");
      // lessons: the whole range must be recited, so on stopping, words never reached are skipped
      // (but only if anything was recited at all: starting and stopping the mic is not a mistake)
      if (final && this.finishMode === "all" && anything && w.s >= startIndex) return { key: w.key, text: w.text, status: "skipped", expected, heard: "" };
      return { key: w.key, text: w.text, status: "pending", expected, heard: "" };
    });
    // an opener that was being said but never finished (the reciter went straight on) is not "saying" any more
    const openers = { ...this.opened };
    if (!this.waiting) {
      if (openers.istiadha === "saying") delete openers.istiadha;
      if (openers.basmala === "saying") { delete openers.basmala; delete openers.basmalaWords; }
    }
    return { words: result, extras: [...this.extras], reachedIndex: this.reached, startIndex, startKey: words[Math.max(0, this.startWord)]?.key ?? "", openers };
  }
}
