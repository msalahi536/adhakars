/* New-design (dark) details sheet for a dhikr, opened from the source pill on a Morning/Evening card.
   Reads like a page: grade and source, what the dhikr grants (when the data has a reward), the dhikr itself,
   copy/share, about this dhikr, grading by scholar, notes, and the full narration on demand. */
import { useState } from "react";
import { BookOpen, Check, ChevronDown, Copy, Share2, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Dhikr } from "@/data/adhkar";
import { adhkarSourceLabel } from "@/components/adhkar-source";
import { triggerHaptic } from "@/lib/theme";
import "./dhikr-sheet.css";

/** "Hasan sahih (at-Tirmidhi)" -> { by: "at-Tirmidhi", grade: "Hasan sahih" }. */
function gradingRows(grading?: string, source?: string) {
  const raw = grading ?? source?.split(/\s*·\s*/).filter(p => /^(?:sahih|hasan|da['’]?if|weak|jayyid|addition)\b/i.test(p.trim())).join(" · ");
  return (raw ?? "").split(/\s*·\s*/).map(p => p.trim()).filter(Boolean).map(p => {
    const m = /^(.*?)\s*\((.+)\)\s*$/.exec(p);
    return m ? { by: m[2], grade: m[1] } : /^addition\b/i.test(p) ? { by: "The added clause", grade: p.replace(/^addition\s*/i, "") || p } : { by: "", grade: p };
  });
}
function shortGrade(d: Dhikr) {
  const g = `${d.details?.grading ?? ""} ${d.source}`;
  if (d.details?.weak || /da['’]?if|weak/i.test(d.details?.grading ?? "")) return "Da‘if";
  if (/sahih/i.test(g)) return "Sahih";
  if (/hasan/i.test(g)) return "Hasan";
  return null;
}

export function DhikrDetailsSheet({ dhikr, open, onOpenChange }: { dhikr: Dhikr; open: boolean; onOpenChange: (o: boolean) => void }) {
  const d = dhikr.details;
  const [narration, setNarration] = useState(false);
  const [copied, setCopied] = useState<"ar" | "all" | null>(null);
  const parts = dhikr.arabicMulti ?? [{ label: "", arabic: dhikr.arabic, transliteration: dhikr.transliteration, translation: dhikr.translation }];
  const arabicText = parts.map(p => p.arabic).filter(Boolean).join("\n\n");
  const allText = [arabicText, parts.map(p => p.transliteration).filter(Boolean).join("\n\n"), parts.map(p => p.translation).filter(Boolean).join("\n\n"), dhikr.source].filter(Boolean).join("\n\n");
  const rows = gradingRows(d?.grading, dhikr.source);
  const grade = shortGrade(dhikr);
  const copy = (text: string, which: "ar" | "all") => {
    void navigator.clipboard?.writeText(text).then(() => { setCopied(which); void triggerHaptic("light"); setTimeout(() => setCopied(null), 1400); }).catch(() => {});
  };
  const share = () => {
    if (navigator.share) void navigator.share({ text: allText }).catch(() => {});
    else copy(allText, "all");
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="dhs top-auto bottom-0 translate-y-0 gap-0 border-0 p-0 [&>button:last-child]:hidden data-[state=open]:slide-in-from-bottom-8 data-[state=closed]:slide-out-to-bottom-8 data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100">
      <span className="dhs-handle" aria-hidden="true"/>
      <DialogClose className="dhs-close" aria-label="Close"><X/></DialogClose>
      <div className="dhs-scroll" data-no-swipe>
        <header className="dhs-head">
          {grade && <span className={`dhs-grade${grade === "Da‘if" ? " is-weak" : ""}`}>{grade}</span>}
          <DialogTitle className="dhs-title">{adhkarSourceLabel(dhikr.source) || dhikr.source}</DialogTitle>
          <DialogDescription className="dhs-sub">{rows.map(r => r.by ? `${r.grade} (${r.by})` : r.grade).join(" · ") || dhikr.title}</DialogDescription>
        </header>

        {d?.reward && <section className="dhs-reward">
          <p className="dhs-label is-accent">What it grants you</p>
          <p className="dhs-reward-text">{d.reward}</p>
        </section>}

        <section className="dhs-dhikr">
          {parts.map((p, i) => <div key={i} className="dhs-part">
            {p.label && <p className="dhs-label">{p.label}</p>}
            {p.arabic && <p className="arabic dhs-ar" lang="ar" dir="rtl">{p.arabic}</p>}
            {p.transliteration && <p className="dhs-translit">{p.transliteration}</p>}
            {p.translation && <p className="dhs-trans">{p.translation}</p>}
          </div>)}
        </section>

        <div className="dhs-actions">
          <button type="button" onClick={() => copy(arabicText, "ar")}>{copied === "ar" ? <Check/> : <Copy/>}Copy Arabic</button>
          <button type="button" onClick={() => copy(allText, "all")}>{copied === "all" ? <Check/> : <Copy/>}Copy all</button>
          <button type="button" onClick={share}><Share2/>Share</button>
        </div>

        {dhikr.commentary && <section className="dhs-sec">
          <p className="dhs-label">About this dhikr</p>
          <p className="dhs-body">{dhikr.commentary}</p>
        </section>}

        {rows.length > 0 && <section className="dhs-sec">
          <p className="dhs-label">Grading</p>
          <ul className="dhs-grades">{rows.map((r, i) => <li key={i}><span>{r.by || "Grade"}</span><b>{r.grade}</b></li>)}</ul>
        </section>}

        {d?.notes && d.notes.length > 0 && <section className="dhs-sec">
          <p className="dhs-label">Notes</p>
          {d.notes.map((n, i) => <p key={i} className="dhs-note">{n}</p>)}
        </section>}

        {(d?.narration || d?.narrationArabic) && <section className={`dhs-narr${narration ? " is-open" : ""}`}>
          <button type="button" aria-expanded={narration} onClick={() => { setNarration(v => !v); void triggerHaptic("light"); }}>
            <BookOpen/><span>Read the full narration</span><ChevronDown/>
          </button>
          {narration && <div className="dhs-narr-body">
            {d.narration && <p className="dhs-body">{d.narration}</p>}
            {d.narrationArabic && <p className="arabic dhs-narr-ar" lang="ar" dir="rtl">{d.narrationArabic}</p>}
          </div>}
        </section>}
      </div>
    </DialogContent>
  </Dialog>;
}
