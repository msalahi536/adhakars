/* Hajj & Umrah pieces shared by the classic page and the new-design (dark) page. */
import { useState } from "react";
import { BookOpen, Check, ChevronRight, CircleAlert, Landmark, Sparkles, UserRound } from "lucide-react";
import { getHajjState, setHajjState } from "@/lib/hajj";
import type { SunnahItem } from "@/data/period-sunnah";
import {
  ACCEPTED_HAJJ, BUKHARI_1189, BUKHARI_1520, BUKHARI_1521, BUKHARI_1773, INNOVATIONS, MADINAH_NOT_SUNNAH,
  MADINAH_TODO, MUSLIM_1297, QURAN_2_197, WOMEN_GROUPS, WOMEN_TEXT,
} from "@/data/hajj";

export const saw = (t: string) => t.split("ﷺ").flatMap((part, i) => (i ? [<span key={i} className="period-saw">ﷺ</span>, part] : [part]));

export function useHajj() {
  const [s, set] = useState(getHajjState);
  const update = (p: Parameters<typeof setHajjState>[0]) => set(setHajjState(p));
  return [s, update] as const;
}

// ================= shared =================

export function DuaCard({ item }: { item: SunnahItem }) {
  return (
    <article className="period-card hj-dua">
      <h3 className="text-[15px] font-bold">{saw(item.title)}</h3>
      <div className="period-source mt-1"><BookOpen size={12} /> {item.source}</div>
      {item.arabic && <p className="arabic mt-3 whitespace-pre-line text-right text-[21px] leading-[1.95]" lang="ar" dir="rtl">{item.arabic}</p>}
      {item.transliteration && <p className="adhkar-transliteration mt-2 !text-left text-[13px]">{item.transliteration}</p>}
      {item.translation && <p className="mt-2 text-sm leading-relaxed">{saw(item.translation)}</p>}
      {item.narration && <details className="adhkar-commentary"><summary>Full narration</summary><p className="pb-1 text-sm">{saw(item.narration)}</p></details>}
      {item.notes?.map((n, i) => <div key={i} className="period-callout is-grey mt-3">{saw(n)}</div>)}
      {item.callout && (
        <div className={`period-callout mt-3 ${item.callout.tone === "amber" ? "is-amber" : "is-grey"}`}>
          <strong>{item.callout.label}</strong> — {saw(item.callout.text)}
        </div>
      )}
    </article>
  );
}

export function CheckRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <li className="rq-check-item">
      <div className="period-check-row">
        <button className={`period-check ${on ? "is-on" : ""}`} aria-pressed={on} aria-label={label} onClick={onToggle}>
          {on && <Check size={14} strokeWidth={2.6} />}
        </button>
        <span className="flex-1 text-sm leading-snug">{saw(label)}</span>
      </div>
    </li>
  );
}

export function NotSunnah({ text, label = "Not from the Sunnah" }: { text: string; label?: string }) {
  return (
    <details className="hj-not-sunnah">
      <summary><CircleAlert size={15} /> {label}<ChevronRight size={15} className="hj-chev" /></summary>
      <p>{saw(text)}</p>
    </details>
  );
}


export type HajjLearnSection = { id: string; title: string; sub: string; Icon: typeof BookOpen; body: React.ReactNode };

/** The Learn sections (knowledge and reference), shared by both pages. */
export function hajjLearnSections(): HajjLearnSection[] {
  return [
    { id: "rites", title: "Take your rites from me", sub: "The standard for the journey", Icon: BookOpen, body: <DuaCard item={MUSLIM_1297} /> },
    { id: "erases", title: "What Hajj erases", sub: "The reward and its two conditions", Icon: Sparkles, body: <><DuaCard item={BUKHARI_1521} /><DuaCard item={BUKHARI_1773} /><DuaCard item={QURAN_2_197} /></> },
    { id: "accepted", title: "The signs of an accepted Hajj", sub: "Bukhari 1773", Icon: Check, body: <div className="period-card"><p className="text-sm leading-relaxed">{ACCEPTED_HAJJ}</p></div> },
    {
      id: "madinah", title: "Madinah", sub: "Not a rite of Hajj", Icon: Landmark, body: (
        <>
          <div className="period-callout is-grey">Visiting Madinah is not a rite of Hajj. It has no bearing on the validity of the pilgrimage, and the journey is made to the Prophet’s <span className="period-saw">ﷺ</span> masjid rather than to his grave.</div>
          <DuaCard item={BUKHARI_1189} />
          <div className="period-card">
            <h3 className="text-[15px] font-bold">Once there</h3>
            <ul className="hj-bullets mt-2">{MADINAH_TODO.map((t) => <li key={t}>{saw(t)}</li>)}</ul>
          </div>
          <NotSunnah text={MADINAH_NOT_SUNNAH} label="Innovations in Madinah" />
        </>
      ),
    },
    {
      id: "women", title: "For women", sub: "Every ruling for her, in one place", Icon: UserRound, body: (
        <>
          <DuaCard item={BUKHARI_1520} />
          <div className="period-callout is-grey">{saw(WOMEN_TEXT)}</div>
          {WOMEN_GROUPS.map((g) => (
            <div key={g.title} className="period-card">
              <h3 className="text-[15px] font-bold">{g.title}</h3>
              <ul className="hj-bullets mt-2">{g.items.map((t) => <li key={t}>{saw(t)}</li>)}</ul>
            </div>
          ))}
        </>
      ),
    },
    {
      id: "innovations", title: "What is not from the Sunnah", sub: "Every addition, by place", Icon: CircleAlert, body: (
        <div className="space-y-2">
          {INNOVATIONS.map((x) => (
            <div key={x.place} className="period-callout is-amber"><strong>{x.place}</strong> — {saw(x.text)}</div>
          ))}
        </div>
      ),
    },
  ];
}
