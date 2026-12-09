import { describe, expect, test } from "bun:test";
import { readFileSync } from "fs";
import { buildReference } from "./checker";
import { RecitationTracker } from "./tracker";
import { qalTargets, raTargets, SifatListener } from "./sifat";

const key = (s: number) => JSON.parse(readFileSync(`public/hifz-ai/ayat/${String(s).padStart(3, "0")}.json`, "utf8"));
const ph = (s: number, a: number, w: number) => key(s)[String(a)][w - 1][2] as string;

describe("ra: what the Mushaf expects", () => {
  test("with fatha / damma heavy, with kasra light", () => {
    expect(raTargets(ph(1, 2, 3), false)).toEqual([{ nth: 0, heavy: 1 }]); // رَبِّ
    expect(raTargets("رِجَاالُن", false)).toEqual([{ nth: 0, heavy: 0 }]); // رِجَالٌ
    expect(raTargets(ph(1, 1, 3), false)).toEqual([{ nth: 0, heavy: 1 }]); // ٱلرَّحْمَـٰنِ
  });
  test("sakin: after fatha heavy, after kasra light, kasra + isti'la heavy", () => {
    expect(raTargets("مَريَمَ", false)).toEqual([{ nth: 0, heavy: 1 }]); // مَرْيَمَ
    expect(raTargets("فِرعَوںںں", false)).toEqual([{ nth: 0, heavy: 0 }]); // فِرْعَوْنَ
    expect(raTargets("قِرطَااسِں", false)).toEqual([{ nth: 0, heavy: 1 }]); // قِرْطَاسٍ
    expect(raTargets(ph(26, 63, 11), false)).toEqual([]); // فِرْقٍ: both are read
  });
  test("at a stop: after a sakin letter (readers differ) and a dropped kasra are not judged", () => {
    expect(raTargets(ph(89, 2, 2), true)).toEqual([]); // عَشْرٍ
    expect(raTargets(ph(89, 4, 3), true)).toEqual([]); // يَسْرِ
    expect(raTargets("خَيرُں", true)).toEqual([{ nth: 0, heavy: 0 }]); // خَيْرٌ stopped: after ي sakin, light
    expect(raTargets("خَيرُں", false)).toEqual([{ nth: 0, heavy: 1 }]); // ...joined: khayrun, heavy
    expect(raTargets("ننَاارِ", true)).toEqual([]); // ٱلنَّارِ stopped: with raum it stays light, both ok
    expect(raTargets("ننَاار", false)).toEqual([]); // the same at an ayah end (stop form)
    expect(raTargets("قَدِۦۦر", false)).toEqual([{ nth: 0, heavy: 0 }]); // قَدِيرٌ at an ayah end: light either way
  });
});

describe("qalqalah: which letters must bounce", () => {
  test("sakin inside a word, and at a stop", () => {
    expect(qalTargets("يَجعَلُ", false)).toEqual([{ letter: "ج", nth: 0 }]);
    expect(qalTargets(ph(113, 1, 4), true)).toEqual([{ letter: "ق", nth: 0 }]); // ٱلْفَلَقِ (ayah end: ڇ)
    expect(qalTargets("خَلَقَ", true)).toEqual([{ letter: "ق", nth: 0 }]); // stopped on it mid-ayah
    expect(qalTargets("خَلَقَ", false)).toEqual([]); // joined: it has its fatha
    expect(qalTargets("ءَلحَققُ", true)).toEqual([]); // doubled: left to the stop check
  });
});

describe("the tracker asks the sifat checkers", () => {
  const falaq = () => buildReference(key(113), 113, 1, 2);
  const said = Array.from("قُلءَعُۥۥذُبِرَببِلفَلَقمِںںںشَررِمَااخَلَقڇ").map((c, i) => ({ c, t: 0.5 + i * 0.08 }));
  const run = (score: (rule: string, t: number) => number) => {
    const t = new RecitationTracker(falaq(), "reached", { strictHarakat: true });
    t.sifat = score as never;
    return t.finish(said.map((x) => x.c).join(""), said.map(() => 0.95), said.map((x) => x.t), Array(800).fill(-30)).words;
  };
  test("all said right: nothing", () => {
    expect(run((r) => (r === "qal" ? 0.99 : r === "ra" ? 0.5 : 0.5)).filter((w) => w.issue)).toEqual([]);
  });
  test("ra of بِرَبِّ said light", () => {
    const w = run((r, t) => (r === "ra" && t < 1.6 ? 0.02 : r === "qal" ? 0.99 : 0.5));
    expect(w.find((x) => x.key === "113:1:3")?.issue).toBe("ra");
  });
  test("ٱلْفَلَقِ: the stop was not heard as a bounce and the checker says flat", () => {
    const w = run((r) => (r === "qal" ? 0.05 : 0.5));
    expect(w.find((x) => x.key === "113:1:4")?.issue).toBe("qalqalah");
    expect(w.find((x) => x.key === "113:2:4")?.issue).toBe("qalqalah");
  });
});

describe("SifatListener", () => {
  test("scores the mean of 5 frames around the sound's frame", () => {
    const s = new SifatListener();
    const z = new Float32Array(320);
    for (let f = 0; f < 10; f++) s.push(0.005 + f * 0.04, z, z, f);
    s.mark(0.165, 4);
    const p = s.score("lam", 0.165)!;
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
    expect(s.score("lam", 0.365)).toBeUndefined(); // the frames after it aren't here yet
  });
});

describe("makhraj (sifat checker)", () => {
  test("ٱلصِّرَٰطَ: its ط sure to be said like ت -> makhraj, with the letters named", () => {
    const ref = buildReference(key(1), 1, 6, 6);
    const said = Array.from("ءِهدِنَصصِرَااطَلمُستَقِۦۦۦۦم").map((c, i) => ({ c, t: 0.5 + i * 0.08 }));
    const run = (p: number) => {
      const t = new RecitationTracker(ref, "reached", { strictHarakat: true });
      t.sifat = ((r: string) => (r === "mk:ط" ? p : r.startsWith("mk:") ? 0.01 : 0.99)) as never;
      return t.finish(said.map((x) => x.c).join(""), said.map(() => 0.95), said.map((x) => x.t), Array(800).fill(-30)).words.find((w) => w.key === "1:6:2");
    };
    expect(run(0.99)?.issue).toBe("makhraj");
    expect(run(0.99)?.makhraj).toEqual({ letter: "ط", like: "ت" });
    expect(run(0.3)?.issue).toBeUndefined();
  });
});

describe("held: hidden nun, shaddah, madd (sifat checker)", () => {
  const ref = () => buildReference(key(1), 1, 5, 5); // إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ
  const said = Array.from("ءِييَااكَنَعبُدُوَءِييَااكَنَستَعِۦۦۦۦن").map((c, i) => ({ c, t: 0.5 + i * 0.08 }));
  const run = (rule: string, p: number) => {
    const t = new RecitationTracker(ref(), "reached", { strictHarakat: true });
    t.sifat = ((r: string) => (r === rule ? p : r.startsWith("mk:") ? 0.01 : 0.99)) as never;
    return t.finish(said.map((x) => x.c).join(""), said.map(() => 0.95), said.map((x) => x.t), Array(800).fill(-30)).words;
  };
  test("إِيَّاكَ with its ي not held -> shaddah; held -> nothing", () => {
    expect(run("shaddah", 0.02).find((w) => w.key === "1:5:1")?.issue).toBe("shaddah");
    expect(run("shaddah", 0.6).filter((w) => w.issue)).toEqual([]);
  });
  test("نَسْتَعِينُ at the ayah end: madd 'arid (2, 4 or 6 all read) is not judged", () => {
    expect(run("madd", 0.02).find((w) => w.key === "1:5:4")?.issue).toBeUndefined();
  });
  test("ٱلضَّآلِّينَ: its 6-count lazim madd not held -> madd", () => {
    const said7 = Array.from("غَيرِلمَغضُۥۥبِعَلَيهِموَلَضضَااااااللِۦۦۦۦن").map((c, i) => ({ c, t: 0.5 + i * 0.08 }));
    const t = new RecitationTracker(buildReference(key(1), 1, 7, 7), "reached", { strictHarakat: true });
    t.sifat = ((r: string) => (r === "madd" ? 0.02 : r.startsWith("mk:") ? 0.01 : 0.99)) as never;
    const w = t.finish(said7.map((x) => x.c).join(""), said7.map(() => 0.95), said7.map((x) => x.t), Array(800).fill(-30)).words;
    expect(w.find((x) => x.key === "1:7:9")?.issue).toBe("madd");
  });
});
