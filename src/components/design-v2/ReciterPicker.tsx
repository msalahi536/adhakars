import "./sheets";
import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { POPULAR_RECITERS, RECITERS, reciterName, reciterPhoto, reciterSubtitle, searchReciters, type Reciter } from "@/lib/quran";
import { localReciterPhoto } from "@/lib/reciter-photos";
import "./reciter-picker.css";

const GROUPS: { group: Reciter["group"]; title: string }[] = [
  { group: 1, title: "All reciters" },
  { group: 2, title: "Haramain Taraweeh" },
  { group: 3, title: "Other qira’at" },
  { group: 4, title: "With translation" },
];

function Portrait({ r }: { r: Reciter }) {
  const name = reciterName(r);
  const src = localReciterPhoto(name) ?? reciterPhoto(r);
  const [failed, setFailed] = useState(false);
  const initials = name.replace(/^(Al-|As-|Ash-|Abu |Abd)/i, "").split(/[\s-]+/).filter(Boolean).map(n => n[0]).slice(0, 2).join("").toUpperCase();
  return <span className="rp-photo" aria-hidden="true">{src && !failed ? <img src={src} alt="" width="44" height="44" loading="lazy" onError={() => setFailed(true)}/> : <span>{initials}</span>}</span>;
}

function Row({ r, selected, pick }: { r: Reciter; selected: boolean; pick: (id: number) => void }) {
  return <button type="button" className={`rp-row${selected ? " is-selected" : ""}`} aria-pressed={selected} onClick={() => pick(r.id)}>
    <Portrait r={r}/>
    <span className="rp-copy"><strong>{reciterName(r)}</strong><small>{reciterSubtitle(r)}</small></span>
    {selected && <Check className="rp-check" size={18} strokeWidth={2.2} aria-label="Selected"/>}
  </button>;
}

/** Reciter picker for the new design: portraits, the usual picks first, then everyone grouped. */
export function ReciterPicker({ selected, select, close, busy = false }: { selected: number; select: (id: number) => void; close: () => void; busy?: boolean }) {
  const [q, setQ] = useState("");
  const results = useMemo(() => (q.trim() ? searchReciters(q, 40) : null), [q]);
  const popular = useMemo(() => POPULAR_RECITERS.map(id => RECITERS.find(r => r.id === id)).filter((r): r is Reciter => !!r), []);
  const pick = (id: number) => { if (!busy) select(id); };
  return <Dialog open onOpenChange={v => { if (!v) close(); }}>
    <DialogContent className="rp-sheet" aria-describedby={undefined}>
      <span className="rp-grabber" aria-hidden="true"/>
      <DialogTitle className="rp-title">Reciter</DialogTitle>
      <label className="rp-search"><Search size={17} aria-hidden="true"/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search reciters" aria-label="Search reciters" autoComplete="off"/></label>
      <div className="rp-list" aria-busy={busy}>
        {results ? (results.length ? <section><div className="rp-card">{results.map(r => <Row key={r.id} r={r} selected={r.id === selected} pick={pick}/>)}</div></section> : <p className="rp-empty">No reciter matches “{q}”.</p>) : <>
          <section><h3>Popular</h3><div className="rp-card">{popular.map(r => <Row key={r.id} r={r} selected={r.id === selected} pick={pick}/>)}</div></section>
          {GROUPS.map(g => { const list = RECITERS.filter(r => r.group === g.group && !(g.group === 1 && POPULAR_RECITERS.includes(r.id))); return list.length ? <section key={g.group}><h3>{g.title}</h3><div className="rp-card">{list.map(r => <Row key={r.id} r={r} selected={r.id === selected} pick={pick}/>)}</div></section> : null; })}
        </>}
      </div>
    </DialogContent>
  </Dialog>;
}
