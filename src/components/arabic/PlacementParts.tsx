/** Placement test steps (hear-and-pick letters, read syllables and Quran words aloud), shared by both designs. */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LETTER, LETTERS, LOOKALIKES, SOUNDALIKES, PLACEMENT_LETTERS, PLACEMENT_SYLLABLES, PLACEMENT_WORDS,
  letterSoundAudio, startSay, wordKeyPhonemes, quranWordAudio, type PlacementAnswers,
} from "@/lib/arabic";
import { ListenButton, MicButton, useAudio } from "./parts";

const ar = { fontFamily: "var(--font-arabic)" };

export function PlacementPart({ part, answers, onPart }: { part: "letters" | "syllables" | "words"; answers: PlacementAnswers; onPart: (right: number) => void }) {
  const [i, setI] = useState(0);
  const right = useRef(0);
  const items = part === "letters" ? PLACEMENT_LETTERS : part === "syllables" ? PLACEMENT_SYLLABLES : PLACEMENT_WORDS;
  const advance = (ok: boolean) => {
    if (ok) right.current++;
    if (i + 1 < items.length) setI(i + 1);
    else onPart(right.current);
  };
  if (part === "letters") return <PlacementLetter letter={PLACEMENT_LETTERS[i]} index={i} total={items.length} onAnswer={advance} />;
  if (part === "syllables") return <PlacementSay text={PLACEMENT_SYLLABLES[i]} index={i} total={items.length} onAnswer={advance} />;
  const w = PLACEMENT_WORDS[i];
  return <PlacementSay text={w.text} wordKey={w.key} index={i} total={items.length} onAnswer={advance} />;
}

function PlacementLetter({ letter, index, total, onAnswer }: { letter: string; index: number; total: number; onAnswer: (ok: boolean) => void }) {
  const l = LETTER.get(letter)!;
  const sound = letterSoundAudio(letter);
  const { play: playAudio } = useAudio();
  const [picked, setPicked] = useState<string | null>(null);
  const choices = useMemo(() => {
    const alikes = [...LOOKALIKES, ...SOUNDALIKES].filter((p) => p.includes(letter)).map((p) => (p[0] === letter ? p[1] : p[0]));
    const pool = [...new Set([...alikes, ...LETTERS.map((x) => x.ar)])].filter((x) => x !== letter);
    return [letter, ...pool.slice(0, 3)].sort(() => 0.5 - Math.random());
  }, [letter]);
  useEffect(() => { const t = setTimeout(() => playAudio(sound ?? l.example?.audio), 400); return () => clearTimeout(t); }, [letter]);
  return (
    <div className="ab-page" style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <p className="ab-step-label" style={{ textAlign: "center" }}>Placement · {index + 1} of {total}</p>
      <h2 style={{ textAlign: "center", fontSize: "1.15rem", fontWeight: 600 }}>{sound ? "Which letter makes this sound?" : "Which letter does this word start with?"}</h2>
      <div style={{ display: "flex", justifyContent: "center", margin: "1rem 0" }}>
        <ListenButton url={sound ?? l.example?.audio} label="Replay" />
      </div>
      {!sound && l.example && <p dir="rtl" style={{ ...ar, textAlign: "center", fontSize: "2rem" }}>{l.example.ar}</p>}
      <div className="ab-choices" dir="rtl" style={{ alignSelf: "center" }}>
        {choices.map((c) => {
          const tone = picked ? (c === letter ? "ab-right" : c === picked ? "ab-wrong" : "ab-faded") : "";
          return <button key={c} disabled={!!picked} className={`ab-choice ${tone}`} onClick={() => { setPicked(c); setTimeout(() => onAnswer(c === letter), 600); }}><span style={ar}>{c}</span></button>;
        })}
      </div>
    </div>
  );
}

function PlacementSay({ text, wordKey, index, total, onAnswer }: { text: string; wordKey?: string; index: number; total: number; onAnswer: (ok: boolean) => void }) {
  const [keyPhonemes, setKeyPhonemes] = useState<string | undefined>();
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [level, setLevel] = useState(0);
  const session = useRef<{ stop(): void; cancel(): void } | null>(null);
  useEffect(() => { if (wordKey) void wordKeyPhonemes(wordKey).then(setKeyPhonemes); }, [wordKey]);
  useEffect(() => () => session.current?.cancel(), []);
  const start = async () => {
    setBusy(true);
    try {
      const s = await startSay({ text, keyPhonemes, onLevel: setLevel });
      session.current = s;
      setListening(true); setBusy(false);
      const r = await s.result;
      onAnswer(r.verdict === "correct" || r.verdict === "close");
    } catch {
      onAnswer(false);
    } finally { setListening(false); setBusy(false); session.current = null; }
  };
  return (
    <div className="ab-page" style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
      <p className="ab-step-label">Placement · {index + 1} of {total}</p>
      <h2 style={{ fontSize: "1.15rem", fontWeight: 600 }}>Read this aloud</h2>
      <p dir="rtl" className="ab-big-text">{text}</p>
      {wordKey && <ListenButton url={quranWordAudio(wordKey)} label="Hear it first" />}
      <MicButton listening={listening} busy={busy} level={level} onTap={() => (listening ? session.current?.stop() : void start())} />
      <button className="ab-link-btn" onClick={() => onAnswer(false)}>I can't read this yet</button>
    </div>
  );
}
