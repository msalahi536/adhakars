import { addGiveawayDhikr } from "@/lib/giveaway";
import { useEffect, useRef, useState } from "react";
import type { Dhikr } from "@/data/adhkar";
import { ListenButton } from "./ListenButton";
import { usePlayer } from "@/lib/recitation-player";
import { adhkarWave } from "./adhkar-wave";
import { ArabicText, OrnamentalDivider, RepeatCounter, SourceBadge, Transliteration } from "./AdhkarPrimitives";
import { getDisplay, triggerHaptic } from "@/lib/theme";
import { HadithDetailsDrawer } from "./HadithDetailsDrawer";
import { DhikrDetailsSheet } from "./design-v2/DhikrDetailsSheet";
import { noteDhikrSessionComplete } from "@/lib/rate-app";

type Props = {
  dhikr: Dhikr;
  count: number;
  onIncrement: () => void;
  index: number;
  total: number;
  isSpecial?: boolean;
  specialLabel?: string;
  isPersonalDua?: boolean;
  referenceLayout?: boolean;
  /** New design (dark): no audio strip, full text in a scrolling card, footer with source, speaker and a large counter. */
  variant?: "dv";
};

export function DhikrCard({ dhikr, count, onIncrement, isSpecial, specialLabel, isPersonalDua, referenceLayout = false, variant }: Props) {
  const dv = variant === "dv";
  const [tapped, setTapped] = useState(false);
  const [bursts, setBursts] = useState<number[]>([]);
  const [justCompleted, setJustCompleted] = useState(false);
  const [display, setDisplay] = useState(getDisplay());
  const [showBottomFade, setShowBottomFade] = useState(true);
  const [showHadithDetails, setShowHadithDetails] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const complete = count >= dhikr.target;

  useEffect(() => {
    const f = () => setDisplay(getDisplay());
    window.addEventListener("adhkar:display-update", f);
    return () => window.removeEventListener("adhkar:display-update", f);
  }, []);

  // Reset scroll on dhikr change
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setShowBottomFade(true);
  }, [dhikr.id]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
    setShowBottomFade(!atBottom);
  };

  const handleTap = () => {
    if (complete) return;
    const willComplete = count + 1 >= dhikr.target;
    triggerHaptic(willComplete ? "medium" : "heavy");
    setTapped(true);
    setTimeout(() => setTapped(false), 260);
    if (willComplete) {
      setJustCompleted(true);
      setTimeout(() => setJustCompleted(false), 500);
      noteDhikrSessionComplete();
    }
    addGiveawayDhikr();
    onIncrement();
  };

  const arabicSize = display.arabicLarge ? 30 : 24;

  const hasTranslation = !!(dhikr.translation || dhikr.arabicMulti);
  const hasCommentary = !!dhikr.commentary;

  return (
    <div
      className={`dhikr-card relative flex w-full flex-col overflow-hidden ${dv ? "na-card h-full" : referenceLayout ? "adhkar-reference-card" : "h-full"}`}
      style={dv ? undefined : { background: "var(--card)", color: "var(--card-foreground)", border: "1px solid var(--border)", boxShadow: "var(--card-shadow, 0 4px 16px rgba(0,0,0,0.08))" }}
    >
      {!dv && <AudioStrip dhikrId={dhikr.id} />}

      {isSpecial && specialLabel && (
        <div
          className="mx-5 mt-3 rounded-full px-3 py-1.5 text-center text-[11px] font-semibold tracking-wide"
          style={{ background: "color-mix(in oklab, var(--accent) 25%, transparent)" }}
        >
          {specialLabel}
        </div>
      )}

      {/* Scrollable content area */}
      <div className={`relative min-h-0 flex-1 ${referenceLayout && !dv ? "adhkar-reference-body" : ""}`}>
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className={`hide-scrollbar ${dv ? "na-scroll" : "px-7 pb-4 pt-5"} ${referenceLayout && !dv ? "adhkar-reference-content" : "h-full overflow-y-auto"}`}
          style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
        >
          {dhikr.arabicMulti ? (
            <div className="space-y-5">
              {dhikr.arabicMulti.map((part) => (
                <div key={part.label}>
                  <div className="label-caps mb-1.5 text-center">{part.label}</div>
                    {display.showArabic && <ArabicText size={arabicSize} large={display.arabicLarge}>{part.arabic}</ArabicText>}
                  {display.showArabic && ((display.showTransliteration && part.transliteration) || (display.showTranslation && part.translation)) && <OrnamentalDivider />}
                   {display.showTransliteration && part.transliteration && (
                     <p className="adhkar-transliteration">
                      {part.transliteration}
                    </p>
                  )}
                  {(display.showTranslation || !display.showArabic) && part.translation && (
                     <p className={`adhkar-translation ${display.showArabic ? "" : "is-big"}`}>
                      {part.translation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <>
              {dhikr.arabic && display.showArabic && (
                <ArabicText size={arabicSize} large={display.arabicLarge}>{dhikr.arabic}</ArabicText>
              )}
              {dhikr.arabic && display.showArabic && ((display.showTranslation && dhikr.translation) || (display.showTransliteration && dhikr.transliteration)) && <OrnamentalDivider />}
               {display.showTransliteration && dhikr.transliteration && (
                <Transliteration>{dhikr.transliteration}</Transliteration>
              )}
               {(display.showTranslation || !display.showArabic) && dhikr.translation && <p className={`adhkar-translation ${display.showArabic ? "" : "is-big"}`}>{dhikr.translation}</p>}
            </>
          )}

          {dhikr.steps && dhikr.steps.length > 0 && (
            <div className="mt-4">
              <div className="label-caps mb-2">Physical Sunnan</div>
              <ul className="list-disc space-y-2 pl-5 text-[13px] opacity-90" style={{ lineHeight: 1.55 }}>
                {dhikr.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>
          )}

          {!referenceLayout && !dv && hasTranslation && display.showTranslation && dhikr.translation && !dhikr.arabicMulti && (
            <div className="mt-4">
              <div className="label-caps mb-1">Translation</div>
              <p className="text-[13px] opacity-90" style={{ lineHeight: 1.55 }}>
                {dhikr.translation}
              </p>
            </div>
          )}

          {!referenceLayout && !dv && hasCommentary && (
            <div className="mt-4">
              <div className="label-caps mb-1">Commentary</div>
              <p className="text-[13px] opacity-90" style={{ lineHeight: 1.55 }}>
                {dhikr.commentary}
              </p>
            </div>
          )}
        </div>

        {/* Bottom fade hint */}
        {(!referenceLayout || dv) && <div
          aria-hidden
          className={`pointer-events-none absolute bottom-0 left-0 right-0 h-10 transition-opacity duration-200 ${dv ? "na-fade" : ""}`}
          style={{
            opacity: showBottomFade ? 1 : 0,
            ...(dv ? {} : { background: "linear-gradient(to bottom, color-mix(in oklab, var(--card) 0%, transparent), var(--card))" }),
          }}
        />}
      </div>

      {/* Sticky footer */}
       <div className={`adhkar-card-footer flex items-end justify-between gap-3 ${dv ? "na-foot" : ""}`}>
           <div className="adhkar-source-column flex min-w-0 flex-col">
            {dv && <span className="na-listen" data-no-swipe><ListenButton dhikrId={dhikr.id} size={34} /></span>}
            {dhikr.source && (
              <SourceBadge
                source={dhikr.source}
                onClick={() => setShowHadithDetails(true)}
              />
            )}
         </div>

        {isPersonalDua ? (
          <button
            onClick={handleTap}
            disabled={complete}
            className="shrink-0 rounded-full px-6 py-3 text-sm font-bold transition-transform active:scale-95 disabled:opacity-60"
            style={{
              background: "var(--accent)",
              color: "var(--accent-foreground)",
              minWidth: 104,
            }}
            aria-label="mark done"
          >
            Done
          </button>
        ) : (
           <RepeatCounter count={count} target={dhikr.target} complete={complete} tapped={tapped && !justCompleted} bursts={bursts} justCompleted={justCompleted} onClick={handleTap} size={dv ? 72 : referenceLayout ? 84 : 88} />
        )}
      </div>
      {dhikr.source && (
        dv ? <DhikrDetailsSheet dhikr={dhikr} open={showHadithDetails} onOpenChange={setShowHadithDetails} />
        : <HadithDetailsDrawer
          dhikr={dhikr}
          open={showHadithDetails}
          onOpenChange={setShowHadithDetails}
        />
      )}
    </div>
  );
}

function fmt(t: number) {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function AudioStrip({ dhikrId }: { dhikrId: string }) {
  const player = usePlayer();
  const isThis = player.track?.dhikrId === dhikrId;
  const live = isThis && player.playing;
  const bars = adhkarWave(player.playing, isThis, player.levels, 17);
  const time = isThis && player.duration ? fmt(player.playing ? player.current : player.duration) : "0:00";
  return (
    <div className="adhkar-audio-strip">
      <ListenButton dhikrId={dhikrId} size={30} icon="play" />
      <div className="adhkar-audio-wave" aria-hidden data-playing={live}>
        {bars.map((height, i) => <i key={i} style={{ height: `${Math.round(height * 100)}%` }} />)}
      </div>
      <span className="adhkar-audio-sep" aria-hidden />
      <span className="adhkar-audio-time">{time}</span>
    </div>
  );
}
