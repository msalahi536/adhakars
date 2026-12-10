import { expect, test } from "bun:test";
import { basmalaWordStates, liveWordState, paintLiveWords } from "./live-marks";
test("wrong, skipped and added words have the same mistake state", () => {
  const wrong = liveWordState("wrong");
  expect(liveWordState("skipped")).toEqual(wrong);
  expect(liveWordState("correct", true)).toEqual(wrong);
});
test("a re-read pending word loses its glow and hides again", () => {
  expect(liveWordState("correct").recited).toBe(true);
  expect(liveWordState("pending")).toEqual({ mistake: false, recited: false, visible: false, highlightable: false });
});
test("unsure is recited but never a mistake", () => {
  expect(liveWordState("unsure").mistake).toBe(false);
  expect(liveWordState("unsure").recited).toBe(true);
});test("basmala highlights word by word", () => {
  expect(basmalaWordStates("saying", 2)).toEqual(["done", "done", "current", "pending"]);
  expect(basmalaWordStates("said", 1)).toEqual(["done", "done", "done", "done"]);
  expect(basmalaWordStates(undefined, 3)).toEqual(["pending", "pending", "pending", "pending"]);
});

test("a polish tip paints a recited word gold, never a wrong or unheard one", () => {
  const node = (key: string) => { const c = new Set<string>(); return { dataset: { q2Word: key } as Record<string, string>, classList: { toggle: (n: string, on: boolean) => { if (on) c.add(n); else c.delete(n); }, remove: (...n: string[]) => n.forEach(x => c.delete(x)), contains: (n: string) => c.has(n) } }; };
  const words = ["1:1:1", "1:1:2", "1:1:3"].map(node);
  const page = { classList: { contains: () => false }, querySelectorAll: () => words };
  const root = { querySelectorAll: (q: string) => (q.includes("basmala") ? [] : q.includes("[data-q2-word]") ? words : [page]) } as unknown as ParentNode;
  paintLiveWords(root, { "1:1:1": "correct", "1:1:2": "wrong", "1:1:3": "pending" }, true, null, new Set(), null, new Set(["1:1:1", "1:1:2", "1:1:3"]));
  expect(words[0].classList.contains("q2-tip")).toBe(true);
  expect(words[1].classList.contains("q2-tip")).toBe(false);
  expect(words[1].classList.contains("q2-wrong")).toBe(true);
  expect(words[2].classList.contains("q2-tip")).toBe(false);
});

test("unsure words receive the student blue marker, never a mistake, and pending clears it", () => {
  const classes = new Set<string>();
  const node = { dataset: { q2Word: "1:1:1" }, classList: { toggle: (name:string, on:boolean) => { if(on) classes.add(name); else classes.delete(name); }, remove: (...names:string[]) => names.forEach(n=>classes.delete(n)) } };
  const page = { classList: { contains:()=>false }, querySelectorAll:()=>[node] };
  const root = { querySelectorAll:(q:string)=>q.includes("basmala")?[]:q.includes("[data-q2-word]")?[node]:[page] } as unknown as ParentNode;
  paintLiveWords(root, {"1:1:1":"unsure"}, true);
  expect(classes.has("q2-unsure")).toBe(true);
  expect(classes.has("q2-wrong")).toBe(false);
  paintLiveWords(root, {"1:1:1":"pending"}, true);
  expect(classes.has("q2-unsure")).toBe(false);
});
