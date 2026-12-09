// Sifat checkers (strict level): how a letter was SAID, which the model writes the same either way.
//   lam - the lam of Allah heavy (tafkhim) or light (tarqiq)
//   ra  - ra heavy or light
//   qal - a sakin qalqalah letter (ق ط ب ج د) said with its bounce or flat
// Each is a small logistic regression on two of the model's inner layers (outputs e17 / e23), averaged
// over the 5 output frames (200 ms) around the moment the letter was heard. Trained on the mistake
// library: 4 teachers (3 with ijazah, 1 woman), each word said right and wrong, 3 takes each.
//   v2: also trained on a phone and a room version of every recording, and (correct side) half of 794
//   studio ayat. Of the teachers' mistakes on words it never saw, at the confidence used here it catches
//   ~95 in 100 lams, ~70 in 100 ras, ~60 in 100 flat qalqalahs (v4, with Part F's 10 qalqalah words:
//   ~70 in 100, 0 / 244 studio flagged). Studio ayat it never saw: lam 1 / 160,
//   ra 1 / 797, qalqalah 0 / 244 wrongly flagged.
//   makhraj (MAKHRAJ, v2): ط like ت, ع like ء, ض like د / ظ, ص like س, ت like ط, خ like ح, ه like ح -
//   trained on the teachers' mistakes and studio reciters' letters (the letter vs its partner); caught
//   on a teacher it never saw: ط 93%, خ 75%, ع 64%, ت 57%, ض 55%, ص 44%, ه 38%; on 9,797 studio words
//   no flag. Under "sure" but over half sure, the lean is a gold polish tip instead (listen.ts).
//   hidden (ikhfa / iqlab / idgham with ghunnah: the nasal ں held), shaddah (a doubled letter held),
//   madd (a 4-6 count madd held long), v3: trained on studio letters (ںںں vs a plain sakin ن, a doubled
//   letter vs the same letter single, a long madd vs a 2-count one) and the teachers' slips. Slips caught
//   on a teacher it never saw: hidden ~70%, shaddah ~50%, madd ~70% (v4, with a 2nd teacher's Part D) (on top of the timing checks);
//   studio letters it never saw flagged 0.15-0.2%.
//   kasra (full, not cut short) / damma (lips rounded), v4: gold tips only (polish), from one teacher's
//   Part F (10 words each, said right / slightly off / wrong) plus the A items and studio vowels. A
//   new word, same voice: kasra AUC 0.92, damma 0.83; a new voice only 0.64 / 0.75 - so never red, and a
//   tip needs two weak ones (polishTips). Studio vowels under the tip level: kasra 0 / 2,400, damma 0.2%.
//   Whole tracker: 9,797 studio words -> 4 new flags; an ijazah teacher's own recitation (Al-Fatiha and
//   the last surahs, 195 words) -> none.
import { MAKHRAJ, SIFAT_B, SIFAT_DIM, SIFAT_W, type SifatRule } from "./sifat-weights";

export { MAKHRAJ };

export type { SifatRule };

/** How sure a checker must be that the letter was said the other way before it counts as a mistake. */
export const SIFAT = { sure: { lam: 0.8, ra: 0.8, qal: 0.65, hidden: 0.9, shaddah: 0.95, madd: 0.9, kasra: 0.7, damma: 0.7 } as Record<SifatRule, number>, pad: 2, qalBounced: 0.1 };

const KEEP = 1500; // output frames kept (40 ms each: 60 s)

/** Keeps the model's inner layers per output frame and scores a letter heard at a time. */
export class SifatListener {
  private ring = new Float32Array(KEEP * SIFAT_DIM);
  private times = new Float64Array(KEEP);
  private n = 0; // frames seen since the start
  private at = new Map<number, number>(); // emission time -> its frame

  /** One output frame: its time (the emission clock), its two layers (320 floats each) and its number. */
  push(time: number, e17: Float32Array, e23: Float32Array, frame = this.n) {
    this.n = frame;
    const k = this.n % KEEP, half = SIFAT_DIM / 2;
    this.ring.set(e17.subarray(0, half), k * SIFAT_DIM);
    this.ring.set(e23.subarray(0, half), k * SIFAT_DIM + half);
    this.times[k] = time;
    this.n++;
  }

  /** The frame a sound was emitted at (the recognizer tells; the tracker only knows the time). */
  mark(time: number, frame: number) {
    if (!this.at.has(time)) this.at.set(time, frame);
    if (this.at.size > 4000) this.at.delete(this.at.keys().next().value as number);
  }

  /** Frames seen so far (the recognizer numbers its frames the same way). */
  get frames() { return this.n; }

  reset() { this.n = 0; this.at.clear(); }

  /** How sure (0..1) the checker is of "heavy" (lam, ra) or "bounced" (qal) for the sound heard at t;
   *  "mk:<letter>": how sure it is that letter was said like its partner (MAKHRAJ). */
  score(rule: SifatRule | `mk:${string}`, t: number): number | undefined {
    let f = this.at.get(t);
    if (f === undefined) {
      // nearest frame by time among those kept
      let best = -1, d = 0.03;
      for (let i = Math.max(0, this.n - KEEP); i < this.n; i++) {
        const e = Math.abs(this.times[i % KEEP] - t);
        if (e < d) { d = e; best = i; }
      }
      if (best < 0) return undefined;
      f = best;
    }
    const a = f - SIFAT.pad, b = f + SIFAT.pad;
    if (a < 0 || b >= this.n || this.n - a > KEEP) return undefined;
    const mk = rule.startsWith("mk:") ? MAKHRAJ[rule.slice(3)] : undefined;
    if (rule.startsWith("mk:") && !mk) return undefined;
    const w = mk ? mk.w : SIFAT_W[rule as SifatRule], bias = mk ? mk.b : SIFAT_B[rule as SifatRule];
    // (the weights are for the MEAN over the window)
    let z = 0;
    for (let i = a; i <= b; i++) {
      const o = (i % KEEP) * SIFAT_DIM;
      for (let j = 0; j < SIFAT_DIM; j++) z += w[j] * this.ring[o + j];
    }
    return 1 / (1 + Math.exp(-(bias + z / (b - a + 1))));
  }
}

// ---------- what the Mushaf expects (from a word's sounds, as in ayat/*.json) ----------

const FATHA_DAMMA = "َُ";
const ISTILA = "قصطخغضظ";
const QAL = "قطبجد";
const isV = (c: string | undefined) => !!c && "َُِاۥۦ".includes(c);

/**
 * Each ra in a word and how it should sound: 1 heavy, 0 light. Left out where readers differ or the
 * rule needs more than the word (a sakin ra at a stop after another sakin letter: ٱلْفَجْرِ، مِصْرَ;
 * a ra whose kasra is dropped at a stop: ٱلنَّارِ - with raum it stays light; imala: مَجْر۪ىٰهَا;
 * فِرْقٍ). `stopped`: the reciter stopped right after this word.
 */
export function raTargets(ph: string, stopped: boolean): { nth: number; heavy: 0 | 1 }[] {
  const cs = Array.from(ph);
  const out: { nth: number; heavy: 0 | 1 }[] = [];
  let nth = -1;
  for (let k = 0; k < cs.length; k++) {
    if (cs[k] !== "ر" || cs[k - 1] === "ر") continue;
    nth++;
    let e = k;
    while (cs[e + 1] === "ر") e++;
    const doubled = e > k;
    const nx = cs[e + 1];
    const rest = cs.slice(e + 1).join("");
    if (rest.includes("۪")) continue; // imala
    // the word ends on this ra: in the text (an ayah end, already in its stop form) or stopped on it
    // mid-ayah (its short vowel is dropped; a fatha tanwin becomes an alif and stays)
    const atEnd = rest === "" || (stopped && /^[َُِ]$|^[ُِ](ں+|ن+|م+)$/.test(rest));
    if (atEnd) {
      // its own vowel may have been a kasra (ٱلنَّارِ): with raum it stays light, so only a ra that
      // is light either way is judged (after a kasra, ي or ī: خَيْرٌ، قَدِيرٌ، ٱلْكَبِيرِ)
      const p = cs[k - 1];
      if (!doubled && (p === "ِ" || p === "ۦ" || p === "ي")) out.push({ nth, heavy: 0 });
      continue;
    }
    if (nx !== undefined && FATHA_DAMMA.includes(nx)) { out.push({ nth, heavy: 1 }); continue; }
    if (nx === "ِ") { out.push({ nth, heavy: 0 }); continue; }
    if (nx === "ا" || nx === "ۥ") { out.push({ nth, heavy: 1 }); continue; }
    if (nx === "ۦ") { out.push({ nth, heavy: 0 }); continue; }
    if (doubled) continue;
    // sakin ra (inside the word, or at the end when stopping)
    const p = cs[k - 1];
    if (p === undefined) continue; // word-initial (hamzat al-wasl start): left to the vowel heard
    if (FATHA_DAMMA.includes(p) || p === "ا" || p === "ۥ") { out.push({ nth, heavy: 1 }); continue; }
    if (p === "ِ") {
      const next = cs[e + 1];
      if (next && ISTILA.includes(next)) {
        if (cs[e + 2] === "ِ") continue; // فِرْقٍ: both are read
        out.push({ nth, heavy: 1 });
      } else out.push({ nth, heavy: 0 });
      continue;
    }
    if (p === "ۦ" || p === "ي") { out.push({ nth, heavy: 0 }); continue; }
    // after another sakin letter (at a stop: ٱلْفَجْرِ، عَشْرٍ، مِصْرَ): readers differ
  }
  return out;
}

/** Each sakin qalqalah letter in a word that must bounce: inside the word (يَجْعَلُ، قَدْ) or at the end
 *  when stopping (ٱلْفَلَقْ). A doubled one (ٱلْحَقُّ at a stop) is left to the stop check. */
export function qalTargets(ph: string, stopped: boolean): { letter: string; nth: number }[] {
  const cs = Array.from(ph);
  const out: { letter: string; nth: number }[] = [];
  const seen = new Map<string, number>();
  for (let k = 0; k < cs.length; k++) {
    const c = cs[k];
    if (!QAL.includes(c) || cs[k - 1] === c) continue;
    const nth = seen.get(c) ?? 0;
    seen.set(c, nth + 1);
    if (cs[k + 1] === c) continue;
    const nx = cs[k + 1];
    const rest = cs.slice(k + 1).join("");
    // stopped on it mid-ayah: its short vowel (or kasra / damma tanwin) is dropped, the letter is sakin
    const stopsHere = stopped && (rest === "" || /^[َُِ]$|^[ُِ](ں+|ن+|م+)$/.test(rest));
    if (nx === "ڇ" || stopsHere || (nx !== undefined && !isV(nx) && nx !== "ں")) out.push({ letter: c, nth });
  }
  return out;
}
