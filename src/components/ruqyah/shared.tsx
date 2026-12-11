/* Ruqyah Companion pieces shared by the classic page and the new-design (dark) page:
   stored recitations, the checklist hook, recitation and dua cards, verse rows and Learn articles. */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, Check, ChevronRight, Droplets, FileText, Hand, Moon, MoonStar, ShieldCheck, Star, Sun, Sunrise, Users, X } from "lucide-react";
import { ListenButton } from "@/components/ListenButton";
import { getRuqyahChecklist } from "@/lib/ruqyah";
import type { SunnahItem } from "@/data/period-sunnah";
import { eveningAdhkar, morningAdhkar, type Dhikr } from "@/data/adhkar";
import { CONDITION_LIST, MYTHS, RAQI_FLAGS, RUQYAH_CHECKLIST, VERSES, type RuqyahSection, type RuqyahStep } from "@/data/ruqyah";

export const saw = (t: string) => t.split("ﷺ").flatMap((part, i) => (i ? [<span key={i} className="period-saw"><span className="period-saw">ﷺ</span></span>, part] : [part]));

// ================= shared bits =================

export function Ring({ done, total, size = 84 }: { done: number; total: number; size?: number }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const p = total ? done / total : 0;
  return (
    <div className="rq-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="color-mix(in oklab, var(--foreground) 10%, transparent)" strokeWidth={7} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={7} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset .5s ease" }} />
      </svg>
      <div className="rq-ring-label">
        <strong>{done}</strong>
        <span>of {total}</span>
      </div>
    </div>
  );
}

export const GROUP_ICONS = [Sun, Sunrise, MoonStar, Star, Moon];

export function useChecklist() {
  const [done, setDone] = useState<Set<string>>(() => new Set(getRuqyahChecklist()));
  useEffect(() => {
    const r = () => setDone(new Set(getRuqyahChecklist()));
    window.addEventListener("adhkar:ruqyah-update", r);
    return () => window.removeEventListener("adhkar:ruqyah-update", r);
  }, []);
  const total = RUQYAH_CHECKLIST.reduce((n, g) => n + g.items.length, 0);
  const count = RUQYAH_CHECKLIST.reduce((n, g) => n + g.items.filter((i) => done.has(i.id)).length, 0);
  return { done, total, count };
}


export const STORED_VERSES: Partial<Record<number, Dhikr>> = {
  1: morningAdhkar.find((item) => item.id === "morning-1-ayat-al-kursi"),
  2: eveningAdhkar.find((item) => item.id === "evening-19-the-last-two-verses-of-surat-al-baqa"),
  3: morningAdhkar.find((item) => item.id === "morning-2-three-quls"),
};

export const CHECKLIST_RECITATIONS: Record<string, Dhikr | undefined> = {
  "m-kursi": STORED_VERSES[1],
  "m-quls": STORED_VERSES[3],
  "m-bismillah": morningAdhkar.find((item) => item.id === "morning-9-bismillahi-lladhi-la-ya-urru-maa-smi"),
  "m-audhu": eveningAdhkar.find((item) => item.id === "evening-17-audhu-bi-kalimati-llahi-t-tammati-mi"),
  "e-audhu": eveningAdhkar.find((item) => item.id === "evening-17-audhu-bi-kalimati-llahi-t-tammati-mi"),
  "s-kursi": STORED_VERSES[1],
  "n-baqarah": STORED_VERSES[2],
};

export const AL_FATIHAH: Dhikr = {
  id: "ruqyah-al-fatihah",
  title: "Surat al-Fatihah",
  arabic: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝١\nالْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝٢\nالرَّحْمَٰنِ الرَّحِيمِ ۝٣\nمَالِكِ يَوْمِ الدِّينِ ۝٤\nإِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝٥\nاهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝٦\nصِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ ۝٧",
  transliteration: "Bismillahi r-Rahmani r-Rahim. Al-hamdu lillahi Rabbi l-alamin. Ar-Rahmani r-Rahim. Maliki yawmi d-din. Iyyaka nabudu wa iyyaka nastain. Ihdina s-sirata l-mustaqim. Sirata lladhina anamta alayhim, ghayri l-maghdubi alayhim wa la d-dallin.",
  translation: "In the name of Allah, the Entirely Merciful, the Especially Merciful. All praise is for Allah, Lord of all worlds. You alone we worship and You alone we ask for help. Guide us along the Straight Path.",
  source: "Quran 1:1-7 · Bukhari 5736",
  target: 1,
};

export function GuideRecitation({ item, compact = false, scroll = false, hideSource = false }: { item: Dhikr; compact?: boolean; scroll?: boolean; hideSource?: boolean }) {
  const useScroll = compact || scroll;
  return (
    <article className={`rq-guide-recitation mt-4 ${useScroll ? "is-compact" : ""}`}>
      <div className="rq-guide-recitation-head">
        <div>
          <h3>{item.title}</h3>
          {!hideSource && <div className="period-source mt-1"><BookOpen size={12} /> {item.source}</div>}
        </div>
        <ListenButton dhikrId={item.id} size={34} section="Ruqyah" />
      </div>
      <div className={useScroll ? "rq-guide-scroll" : undefined}>
        {item.arabicMulti ? item.arabicMulti.map((part) => (
          <section key={part.label} className="rq-guide-part">
            <div className="label-caps text-center">{part.label}</div>
            <p className="arabic whitespace-pre-line text-right" lang="ar" dir="rtl">{part.arabic}</p>
            {(!compact || scroll) && <p className="adhkar-transliteration !text-left">{part.transliteration}</p>}
            {(!compact || scroll) && <p className="text-sm leading-relaxed">{part.translation}</p>}
          </section>
        )) : (
          <div className="rq-guide-part">
            <p className="arabic whitespace-pre-line text-right" lang="ar" dir="rtl">{item.arabic}</p>
            {(!compact || scroll) && <p className="adhkar-transliteration !text-left">{item.transliteration}</p>}
            {(!compact || scroll) && <p className="text-sm leading-relaxed">{item.translation}</p>}
          </div>
        )}
        {useScroll && (
          <div className="rq-guide-scroll-note">
            <span>{compact ? "Scroll to continue reading" : "Scroll for translation"}</span>
          </div>
        )}
      </div>
    </article>
  );
}

export function VerseAccordion({ idx, open, onToggle }: { idx: number; open: boolean; onToggle: () => void }) {
  const v = VERSES[idx];
  const stored = STORED_VERSES[idx];
  const item = stored ?? v.item;
  return (
    <article className={`period-card rq-verse-accordion ${open ? "is-open" : ""}`}>
      <button className="rq-verse-row" aria-expanded={open} onClick={onToggle}>
        <div className="flex items-start gap-3">
          <span className="period-acc-num">{idx + 1}</span>
          <div className="flex-1">
            <h2 className="text-[15px] font-bold">{saw(v.title)}</h2>
            <div className="rq-verse-meta">
              <div className="period-source"><BookOpen size={12} /> {v.source}</div>
              <span className="rq-tag">{v.tag}</span>
            </div>
          </div>
          <ChevronRight size={17} className="rq-group-chevron" />
        </div>
      </button>
      <div className="rq-verse-content" aria-hidden={!open}>
        <div>
          {item?.arabic && <p className="arabic whitespace-pre-line text-right text-[21px] leading-[1.95]" lang="ar" dir="rtl">{item.arabic}</p>}
          {item?.transliteration && <p className="adhkar-transliteration mt-3 !text-left text-[13px]">{item.transliteration}</p>}
          {item?.translation && <p className="mt-3 text-sm leading-relaxed">{saw(item.translation)}</p>}
          {!item?.arabic && <p className="period-muted text-sm leading-relaxed">{saw(v.note)}</p>}
          {stored?.commentary && <p className="period-callout is-grey mt-3">{saw(stored.commentary)}</p>}
          {!stored && v.item?.notes?.map((n, i) => <p key={i} className="period-muted mt-2 text-sm leading-relaxed">{saw(n)}</p>)}
          {v.to && <Link to={v.to} className="period-link mt-3">Open in Morning Adhkar <ChevronRight size={14} /></Link>}
        </div>
      </div>
    </article>
  );
}

/** The recitations shown for a guide step. */
export function stepRecitations(step: RuqyahStep): Dhikr[] {
  const r = step.recitation === "fatihah" ? [AL_FATIHAH]
    : step.recitation === "kursi" ? [STORED_VERSES[1]]
      : step.recitation === "baqarah-end" ? [STORED_VERSES[2]]
        : step.recitation === "kursi-baqarah" ? [STORED_VERSES[1], STORED_VERSES[2]]
          : step.recitation === "quls" ? [STORED_VERSES[3]] : [];
  return r.filter((item): item is Dhikr => Boolean(item));
}

export const SECTION_META: Record<string, { icon: typeof BookOpen; sub: string }> = {
  what: { icon: BookOpen, sub: "A simple and authentic practice" },
  seventy: { icon: Users, sub: "Who enters Paradise without reckoning" },
  method: { icon: Hand, sub: "How he performed ruqyah" },
  remedies: { icon: Droplets, sub: "Water, oil, the evil eye and more" },
  "not-sunnah": { icon: X, sub: "Common misconceptions" },
  myths: { icon: FileText, sub: "Clear guidance" },
};


export function LearnArticle({ section: s, embedded = false }: { section: RuqyahSection; embedded?: boolean }) {
  return (
    <div className={`space-y-3 ${embedded ? "rq-learn-article-embedded" : ""}`}>
      <div className={embedded ? "rq-learn-intro" : "period-card"}>
        <h2 className="rq-hero-title text-left">{saw(s.title)}</h2>
        {s.intro && <p className="period-muted mt-2 text-sm leading-relaxed">{saw(s.intro)}</p>}
        {s.id === "what" && (
          <div className="period-card rq-conditions mt-4">
            <div className="period-eyebrow flex items-center gap-2"><ShieldCheck size={15} /> Three Conditions</div>
            <ol className="mt-3 space-y-3">
              {CONDITION_LIST.map((c, i) => (
                <li key={c} className="flex items-start gap-3">
                  <span className="period-acc-num">{i + 1}</span>
                  <span className="flex-1 text-sm leading-snug">{c}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {s.id === "what" && (
          <div className="period-callout is-amber mt-3">
            <strong>Important</strong> — Ruqyah must meet all three conditions. Anything that does not is not permissible.
          </div>
        )}
      </div>
      {s.items.map((it) => (
        <div key={it.id} className={embedded ? "rq-learn-item" : "period-card"}>
          <DuaCard item={it} bare />
          {it.id === "raqi" && (
            <ul className="mt-2 space-y-1.5">
              {RAQI_FLAGS.map((f) => (
                <li key={f} className="flex gap-2 text-sm"><X size={15} className="mt-0.5 flex-none" style={{ color: "var(--destructive)" }} /><span>{saw(f)}</span></li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {s.myths && <div className={embedded ? "rq-learn-item" : "period-card"}><Myths /></div>}
    </div>
  );
}

export function Myths() {
  return (
    <div className="space-y-2">
      {MYTHS.map((m) => (
        <div key={m.myth} className="period-item">
          <p className="flex gap-2 text-sm font-semibold"><X size={15} className="mt-0.5 flex-none" style={{ color: "var(--destructive)" }} /><span>“{saw(m.myth)}”</span></p>
          <p className="mt-1.5 flex gap-2 text-sm"><Check size={15} className="mt-0.5 flex-none" style={{ color: "var(--accent)" }} /><span>{saw(m.truth)}</span></p>
        </div>
      ))}
    </div>
  );
}

export function DuaCard({ item, bare = false, hideSource = false }: { item: SunnahItem; bare?: boolean; hideSource?: boolean }) {
  return (
    <article className={bare ? "" : "period-item"}>
      <h3 className="text-sm font-bold">{saw(item.title)}</h3>
      {!hideSource && <div className="period-source mt-1"><BookOpen size={12} /> {item.source}</div>}
      {item.arabic && <p className="arabic mt-3 whitespace-pre-line text-right text-[21px] leading-[1.95]" lang="ar" dir="rtl">{item.arabic}</p>}
      {item.transliteration && <p className="adhkar-transliteration mt-2 !text-left text-[13px]">{item.transliteration}</p>}
      {item.translation && <p className="mt-2 text-sm">{saw(item.translation)}</p>}
      {item.narration && (
        <details className="adhkar-commentary"><summary>Full narration</summary><p className="pb-1 text-sm">{saw(item.narration)}</p></details>
      )}
      {item.notes?.map((n, i) => <p key={i} className="period-muted mt-2 text-sm leading-relaxed">{saw(n)}</p>)}
      {item.callout && (
        <div className={`period-callout mt-3 ${item.callout.tone === "amber" ? "is-amber" : "is-grey"}`}>
          <strong>{item.callout.label}</strong> — {saw(item.callout.text)}
        </div>
      )}
    </article>
  );
}

