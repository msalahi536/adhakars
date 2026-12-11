import { useEffect, useLayoutEffect, useState } from "react";
import { BookOpen, Bookmark, ChevronRight } from "lucide-react";
import { Portal } from "@/components/Portal";
import { triggerHaptic } from "@/lib/theme";

type Sunnah = { arabic: string; translation: string; reference: string | null };

const K_CACHE = "adhkar:sunnah-cache";
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

let inflight: Promise<Sunnah | null> | null = null;
/** Warm the daily Sunnah cache at app launch so More renders it instantly. */
export function prefetchSunnah() {
  if (!inflight) inflight = loadSunnah().finally(() => { inflight = null; });
  return inflight;
}

function cachedSunnah(): Sunnah | null {
  try { return JSON.parse(localStorage.getItem(K_CACHE) || "null")?.item ?? null; } catch { return null; }
}

async function loadSunnah(): Promise<Sunnah | null> {
  try {
    const c = JSON.parse(localStorage.getItem(K_CACHE) || "null");
    if (c?.date === today() && c.item) return c.item;
  } catch {
    // ignore
  }
  for (const url of ["/api/widgets", "https://sahihaladhkar.com/api/widgets"]) {
    try {
      const r = await fetch(url);
      if (!r.ok) continue;
      const j = await r.json();
      const item = j?.sunnah_of_day as Sunnah | null;
      if (item?.translation) {
        localStorage.setItem(K_CACHE, JSON.stringify({ date: today(), item }));
        return item;
      }
    } catch {
      // try next
    }
  }
  return null;
}

/** Daily Sunnah entry for the More page, with its full reading in a bottom sheet. */
const K_SAVED = "adhkar:saved-sunnah";
function readSaved(): Sunnah[] {
  try { return JSON.parse(localStorage.getItem(K_SAVED) || "[]"); } catch { return []; }
}

/** Daily Sunnah entry for the More page (variant "dv" is the new design's typographic block), with its full reading in a bottom sheet. */
export function SunnahOfTheDay({ variant }: { variant?: "dv" } = {}) {
  const [item, setItem] = useState<Sunnah | null>(null);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (item) setSaved(readSaved().some(s => s.translation === item.translation)); }, [item]);
  const toggleSave = () => {
    if (!item) return;
    const rest = readSaved().filter(s => s.translation !== item.translation);
    const next = saved ? rest : [item, ...rest];
    try { localStorage.setItem(K_SAVED, JSON.stringify(next)); } catch { /* storage unavailable */ }
    setSaved(!saved);
    void triggerHaptic("light");
  };

  useLayoutEffect(() => {
    const cached = cachedSunnah();
    if (cached) setItem(cached);
  }, []);

  useEffect(() => {
    let alive = true;
    const onOpen = () => {
      void prefetchSunnah().then((s) => {
        if (!alive || !s) return;
        setItem(s);
        setOpen(true);
      });
    };
    window.addEventListener("adhkar:open-sunnah", onOpen);
    if (localStorage.getItem("adhkar:open-sunnah") === "1") {
      localStorage.removeItem("adhkar:open-sunnah");
      onOpen();
    } else {
      void prefetchSunnah().then((s) => {
        if (!alive || !s) return;
        setItem(s);
      });
    }
    return () => {
      alive = false;
      window.removeEventListener("adhkar:open-sunnah", onOpen);
    };
  }, []);

  const show = () => {
    setOpen(true);
    void triggerHaptic("light");
  };

  if (!item) return null;

  const sheet = open && (
    <Portal>
      <div className="sunnah-sheet-backdrop" onClick={() => setOpen(false)}>
        <div className="sunnah-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Sunnah of the day">
          <div className="sunnah-sheet-handle" />
          <div className="sunnah-float-kicker">Sunnah of the day</div>
          <p className="sunnah-sheet-arabic" dir="rtl" lang="ar">{item.arabic}</p>
          <p className="sunnah-sheet-text">{item.translation}</p>
          {item.reference && <p className="sunnah-sheet-ref">{item.reference}</p>}
          <div className="sunnah-sheet-actions">
            <button className="sunnah-sheet-btn" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      </div>
    </Portal>
  );

  if (variant === "dv") {
    const date = new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    return (
      <section className="nm-sunnah" aria-label="Sunnah of the day">
        <p className="nm-sunnah-label"><span>Sunnah of the day</span> · {date}</p>
        <button className="nm-sunnah-text" onClick={show}>{item.translation}</button>
        <p className="nm-sunnah-ref">{item.reference && <>{item.reference} · </>}<button onClick={show}>Read more ›</button></p>
        <button className={`nm-sunnah-save${saved ? " is-saved" : ""}`} onClick={toggleSave} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save this sunnah"}>
          <Bookmark size={20} strokeWidth={1.7} {...(saved ? { fill: "currentColor" } : {})}/>
        </button>
        {sheet}
      </section>
    );
  }

  return (
    <>
      <button
        className="sunnah-more-entry"
        onClick={show}
        aria-label="Open Sunnah of the day"
      >
        <span className="sunnah-more-icon" aria-hidden="true">
          <BookOpen size={22} strokeWidth={1.7} />
          <span className="sunnah-more-page-line" />
        </span>
        <span className="sunnah-more-copy">
          <span className="sunnah-float-kicker">Sunnah of the day</span>
          <span className="sunnah-more-text">{item.translation}</span>
          {item.reference && <span className="sunnah-more-reference">{item.reference}</span>}
        </span>
        <span className="sunnah-more-open" aria-hidden="true">
          <ChevronRight className="sunnah-more-chevron" size={17} strokeWidth={1.8} />
        </span>
      </button>

      {sheet}
    </>
  );
}
