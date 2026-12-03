// The lam of "Allah" (strict level): heavy (tafkhim) after a fatha or damma - قَالَ ٱللَّهُ، رَسُولُ ٱللَّهِ -
// light (tarqiq) after a kasra - بِسْمِ ٱللَّهِ، لِلَّهِ. The model writes the same لل either way, so this
// listens to the sound itself: a small classifier on the log-mel features the model already gets.
//   trained on a studio reciter: 861 lams, 99.2% right on surahs it never saw; 1 in 861 wrong at the
//   confidence used here. Moe's clips: all 8 agree.
import { NMEL } from "./fbank";
import { LAM_B, LAM_W } from "./lam-weights";

/** How sure the classifier must be that the lam was said the other way before it counts as a mistake. */
export const LAM = { sure: 0.97 };

const KEEP = 3000; // rows (30 s) of features kept

/** Keeps the recent feature rows (10 ms each) and their running mean, and scores a lam. */
export class LamListener {
  private ring = new Float32Array(KEEP * NMEL);
  private rows = 0; // rows seen since the start
  private sum = new Float64Array(NMEL);

  /** Feature rows as the model gets them (NMEL floats each, in order). */
  push(rows: Float32Array) {
    const n = rows.length / NMEL;
    for (let r = 0; r < n; r++) {
      const at = (this.rows % KEEP) * NMEL;
      for (let j = 0; j < NMEL; j++) { const v = rows[r * NMEL + j]; this.ring[at + j] = v; this.sum[j] += v; }
      this.rows++;
    }
  }

  reset() { this.rows = 0; this.sum.fill(0); }

  /** How sure (0..1) the lam heard at t (s, the model's clock) was heavy, or undefined when its sound is gone. */
  heavy(t: number): number | undefined {
    const c = Math.round(t * 100);
    const a = c - 15, m = c + 2, b = c + 20;
    if (a < 0 || b > this.rows || this.rows - a > KEEP || this.rows < 50) return undefined;
    let z = LAM_B;
    for (const [from, to, off] of [[a, m, 0], [m, b, NMEL]] as const) {
      for (let j = 0; j < NMEL; j++) {
        let s = 0;
        for (let r = from; r < to; r++) s += this.ring[(r % KEEP) * NMEL + j];
        z += LAM_W[off + j] * (s / (to - from) - this.sum[j] / this.rows);
      }
    }
    return 1 / (1 + Math.exp(-z));
  }
}
