import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { DhikrCard } from "./DhikrCard";
import { TasbeehComboCard } from "./TasbeehComboCard";
import { ChevronLeft, ChevronRight, RotateCcw, ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import type { SalahItem } from "@/data/salah";
import { triggerHaptic } from "@/lib/theme";
import { isItemComplete, itemId } from "@/data/salah";
import { RecitationPlaylistContext, playlistLabel } from "./RecitationPlaylist";
import { Pagination } from "./AdhkarPrimitives";
import { Button } from "./ui/button";
import { nextArrowBurst, type ArrowBurst } from "./rapid-back";

type Props = {
  items: SalahItem[];
  counts: Record<string, number>;
  onIncrement: (id: string, target: number) => void;
  onReset?: () => void;
  persistKey?: string;
  finishCta?: { label: string; to: string };
  onFinishNav?: () => void;
  onAddItem?: () => void;
  onEditItem?: (id: string) => void;
  onDeleteItem?: (id: string) => void;
  dailyLayout?: boolean;
  /** New design (dark): the page draws its own header from the index; no index row, a full-height card. */
  dv?: { header: (index: number, total: number) => React.ReactNode };
};

type Phase = "idle" | "out-left" | "out-right" | "in-left" | "in-right";

const OUT_MS = 280;
const IN_MS = 320;

const HINT_KEY = "adhkar:hint-pagination-v2";
const SWIPE_HINT_KEY = "adhkar:hint-swipe-dv";

const readPersistedIdx = (key?: string): number => {
  if (!key || typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(`cardIdx_${key}`);
  const n = raw ? parseInt(raw, 10) : 0;
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export function SwipeStack({ items, counts, onIncrement, onReset, persistKey, finishCta, onFinishNav, onAddItem, onEditItem, onDeleteItem, dailyLayout = false, dv }: Props) {
  const navigate = useNavigate();
  const [idx, setIdxState] = useState(0);
  const setIdx = (updater: number | ((i: number) => number)) => {
    setIdxState((prev) => {
      const next = typeof updater === "function" ? (updater as (i: number) => number)(prev) : updater;
      if (persistKey && typeof window !== "undefined") {
        window.localStorage.setItem(`cardIdx_${persistKey}`, String(next));
      }
      return next;
    });
  };
  const [phase, setPhase] = useState<Phase>("idle");
  const [enter, setEnter] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const animating = useRef(false);
  const animationGeneration = useRef(0);
  const destinationRef = useRef<number | null>(null);
  const arrowBurst = useRef<ArrowBurst>({ last: -Infinity, count: 0, direction: -1 });
  const queuedSteps = useRef(0);
  const [instantArrow, setInstantArrow] = useState(false);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const axisLocked = useRef<null | "x" | "y">(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const prevCompleteRef = useRef(false);
  // New design: "Swipe for the next dhikr" shows until the first move, once per device.
  const [swipeHint, setSwipeHint] = useState(false);
  useEffect(() => { try { if (dv && localStorage.getItem(SWIPE_HINT_KEY) !== "1") setSwipeHint(true); } catch { /* ignore */ } }, [dv]);
  const dismissSwipeHint = () => { setSwipeHint(false); try { if (dv) localStorage.setItem(SWIPE_HINT_KEY, "1"); } catch { /* ignore */ } };

  // Reset ONLY when persistKey changes (e.g. switching prayer). Do NOT auto-advance or auto-restart.
  useEffect(() => {
    const restored = Math.min(readPersistedIdx(persistKey), Math.max(0, items.length - 1));
    setIdxState(restored);
    animationGeneration.current++;
    animating.current = false;
    destinationRef.current = null;
    queuedSteps.current = 0;
    arrowBurst.current = { last: -Infinity, count: 0, direction: -1 };
    setInstantArrow(false);
    setPhase("idle");
    prevCompleteRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistKey]);

  // Clamp if items list shrinks
  useEffect(() => {
    if (idx > items.length - 1) setIdxState(Math.max(0, items.length - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const animateTo = (dir: "next" | "prev", destination?: number) => {
    if (animating.current) return;
    if (dir === "next" && idx >= items.length - 1) return;
    if (dir === "prev" && idx <= 0) return;
    animating.current = true;
    dismissSwipeHint();
    const generation = ++animationGeneration.current;
    destinationRef.current = destination ?? idx + (dir === "next" ? 1 : -1);
    setInstantArrow(false);
    triggerHaptic("light");
    setPhase(dir === "next" ? "out-left" : "out-right");
    setDragOffset(0);

    setTimeout(() => {
      if (generation !== animationGeneration.current) return;
      setIdx(destinationRef.current ?? idx);
      setPhase(dir === "next" ? "in-right" : "in-left");
      setEnter(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => { if (generation === animationGeneration.current) setEnter(true); });
      });
      setTimeout(() => {
        if (generation !== animationGeneration.current) return;
        if (queuedSteps.current) {
          const steps = queuedSteps.current;
          setIdx((i) => Math.max(0, Math.min(items.length - 1, i + steps)));
          queuedSteps.current = 0;
        }
        destinationRef.current = null;
        setPhase("idle");
        setEnter(false);
        animating.current = false;
        prevCompleteRef.current = false;
      }, IN_MS + 20);
    }, OUT_MS);
  };

  const goNext = () => animateTo("next");
  const goPrev = () => animateTo("prev");
  const tapArrow = (direction: 1 | -1) => {
    arrowBurst.current = nextArrowBurst(arrowBurst.current, performance.now(), direction);
    if (arrowBurst.current.count > 2) {
      const base = destinationRef.current ?? idxRef.current;
      const target = Math.max(0, Math.min(items.length - 1, base + queuedSteps.current + direction));
      animationGeneration.current++;
      animating.current = false;
      destinationRef.current = null;
      queuedSteps.current = 0;
      setInstantArrow(true);
      setDragOffset(0);
      setEnter(false);
      setPhase("idle");
      setIdx(target);
      idxRef.current = target;
      prevCompleteRef.current = false;
    } else if (animating.current) {
      queuedSteps.current += direction;
    } else {
      animateTo(direction === 1 ? "next" : "prev");
    }
  };
  const goTo = (i: number) => {
    if (animating.current || i === idx) return;
    animateTo(i > idx ? "next" : "prev", i);
  };
  const scrubTo = (i: number) => {
    if (animating.current || i === idx) return;
    dismissSwipeHint();
    triggerHaptic("light");
    setDragOffset(0);
    setPhase("idle");
    setEnter(false);
    setIdx(i);
  };

  const current = items[idx];
  const recLabel = playlistLabel(persistKey);
  const playlist = recLabel
    ? { label: recLabel, items: items.flatMap((it) => (it.dhikr ? [{ id: it.dhikr.id, title: it.dhikr.title }] : [])) }
    : null;
  const scrubRef = useRef<(i: number) => void>(() => {});
  scrubRef.current = (i) => scrubTo(i);
  const goToRef = useRef<(i: number) => void>(() => {});
  goToRef.current = (i) => goTo(i);
  const idxRef = useRef(idx);
  idxRef.current = idx;

  // Hold an arrow to fly through the cards quickly (same acceleration as the old scrubber).
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };
  useEffect(() => stopHold, []);
  const startHold = (dir: 1 | -1) => {
    stopHold();
    dismissIndexHint();
    const step = (delay: number) => {
      holdTimerRef.current = setTimeout(() => {
        const next = idxRef.current + dir;
        if (next < 0 || next > items.length - 1) {
          stopHold();
          return;
        }
        scrubRef.current(next);
        void triggerHaptic("light");
        // Accelerate: 340ms → 240ms → 150ms → 100ms floor
        step(Math.max(100, Math.round(delay * 0.7)));
      }, delay);
    };
    step(380);
  };

  // One-time hint above the arrows (same localStorage flag the old scrubber used).
  const [showIndexHint, setShowIndexHint] = useState(false);
  useEffect(() => {
    try { if (localStorage.getItem(HINT_KEY) !== "1") setShowIndexHint(true); } catch { /* ignore */ }
  }, []);
  const dismissIndexHint = () => {
    if (!showIndexHint) return;
    setShowIndexHint(false);
    try { localStorage.setItem(HINT_KEY, "1"); } catch { /* ignore */ }
  };
  useEffect(() => {
    const onTrack = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const i = items.findIndex((it) => it.dhikr?.id === id);
      // Slide smoothly to the playing card (same animation as a manual
      // swipe) so the card never jumps or changes size mid-listen.
      if (i >= 0) goToRef.current(i);
    };
    window.addEventListener("recitation:track", onTrack);
    return () => window.removeEventListener("recitation:track", onTrack);
  }, [items]);
  const currentDhikr = current?.dhikr;

  // Auto-advance ONLY when the current card transitions from incomplete → complete
  // due to a user tap in this session. Ignore already-complete cards on mount and
  // manual back navigation.
  const wasCompleteRef = useRef<boolean>(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    // Reset baseline whenever we land on a new card.
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    wasCompleteRef.current = current ? isItemComplete(current, counts) : false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, persistKey]);

  useEffect(() => {
    if (!current) return;
    const nowComplete = isItemComplete(current, counts);
    if (nowComplete && !wasCompleteRef.current && idx < items.length - 1) {
      wasCompleteRef.current = true;
      advanceTimerRef.current = setTimeout(() => {
        advanceTimerRef.current = null;
        goNext();
      }, 700);
    }
    // If it became incomplete again (e.g. reset), update baseline
    if (!nowComplete) wasCompleteRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts, current, idx, items.length]);

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
  }, []);

  // Touch handling
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      if (animating.current) return;
      // Keep controls interactive, but allow horizontal swipes to begin over
      // the card's scrollable reading area. Axis locking preserves vertical reading.
      const target = e.target as HTMLElement | null;
      if (target && target.closest("[data-no-swipe]")) return;
      startX.current = e.touches[0].clientX;
      startY.current = e.touches[0].clientY;
      isDragging.current = true;
      axisLocked.current = null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!isDragging.current) return;
      const dx = e.touches[0].clientX - startX.current;
      const dy = e.touches[0].clientY - startY.current;
      if (axisLocked.current == null && Math.abs(dx) + Math.abs(dy) > 6) {
        axisLocked.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      }
      if (axisLocked.current === "x") {
        e.preventDefault();
        setDragOffset(dx);
      }
    };
    const onTouchEnd = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      const dx = dragOffsetRef.current;
      axisLocked.current = null;
      if (dx < -50) {
        goNext();
      } else if (dx > 50) {
        goPrev();
      } else {
        setDragOffset(0);
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [idx, items.length]);

  const dragOffsetRef = useRef(0);
  useEffect(() => { dragOffsetRef.current = dragOffset; }, [dragOffset]);

  let transform = `translateX(${dragOffset}px)`;
  let opacity = 1;
  let transition = "none";

  if (phase === "out-left") {
    transform = "translateX(-110%)";
    opacity = 0;
    transition = `transform ${OUT_MS}ms cubic-bezier(0.4,0,0.2,1), opacity ${OUT_MS}ms ease`;
  } else if (phase === "out-right") {
    transform = "translateX(110%)";
    opacity = 0;
    transition = `transform ${OUT_MS}ms cubic-bezier(0.4,0,0.2,1), opacity ${OUT_MS}ms ease`;
  } else if (phase === "in-right") {
    if (!enter) {
      transform = "translateX(110%)"; opacity = 0; transition = "none";
    } else {
      transform = "translateX(0)"; opacity = 1;
      transition = `transform ${IN_MS}ms cubic-bezier(0.4,0,0.2,1), opacity ${IN_MS}ms ease`;
    }
  } else if (phase === "in-left") {
    if (!enter) {
      transform = "translateX(-110%)"; opacity = 0; transition = "none";
    } else {
      transform = "translateX(0)"; opacity = 1;
      transition = `transform ${IN_MS}ms cubic-bezier(0.4,0,0.2,1), opacity ${IN_MS}ms ease`;
    }
  } else {
    transition = isDragging.current || instantArrow ? "none" : `transform 0.25s ease`;
  }

  const isLast = idx === items.length - 1;
  const restart = () => {
    if (animating.current) return;
    setIdx(0);
    setPhase("idle");
    prevCompleteRef.current = false;
    if (onReset) onReset();
  };
  const handleFinishNav = () => {
    if (onFinishNav) onFinishNav();
    if (finishCta) navigate({ to: finishCta.to });
  };

  return (
    <RecitationPlaylistContext.Provider value={playlist}>
    <div className={`flex flex-1 flex-col overflow-hidden ${dailyLayout ? "daily-swipe-stack" : ""} ${dv ? "na-stack" : ""}`}>
      {dv && dv.header(idx, items.length)}
      {!dv && <div className={`adhkar-index-row mb-1 flex min-h-9 items-center justify-center gap-2 px-4 ${dailyLayout ? "adhkar-index-row--paged" : ""}`}>
        {dailyLayout && (
          <Button
            variant="ghost"
            size="icon"
            type="button"
            className="adhkar-pagination-arrow adhkar-index-arrow"
            data-no-swipe
            disabled={idx === 0}
            onClick={() => { dismissIndexHint(); tapArrow(-1); void triggerHaptic("light"); }}
            onPointerDown={() => startHold(-1)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(event) => event.preventDefault()}
            aria-label="previous adhkar"
          >
            <ChevronLeft size={15} strokeWidth={1.8} />
          </Button>
        )}
        {dailyLayout && showIndexHint && (
          <div className="adhkar-index-hint" role="status">
            Hold an arrow to move quickly through the cards
          </div>
        )}
        <span
          className="rounded-full px-4 py-1.5 text-sm font-medium tabular-nums"
          style={{ background: "color-mix(in oklab, var(--surface-card) 82%, transparent)", border: "1px solid var(--border)", boxShadow: "0 5px 18px color-mix(in oklab, var(--foreground) 7%, transparent)" }}
        >
          {idx + 1} / {items.length}
        </span>
        {dailyLayout && (
          <Button
            variant="ghost"
            size="icon"
            type="button"
            className="adhkar-pagination-arrow adhkar-index-arrow"
            data-no-swipe
            disabled={idx === items.length - 1}
            onClick={() => { dismissIndexHint(); tapArrow(1); void triggerHaptic("light"); }}
            onPointerDown={() => startHold(1)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(event) => event.preventDefault()}
            aria-label="next adhkar"
          >
            <ChevronRight size={15} strokeWidth={1.8} />
          </Button>
        )}
        {!dailyLayout && idx > 0 && (
          <button
            onClick={restart}
            className="flex items-center gap-1 rounded-[12px] px-2.5 py-1 text-[11px] font-semibold transition active:scale-95"
            style={{ background: "var(--surface)", color: "var(--foreground)" }}
            aria-label="restart"
          >
            <RotateCcw size={12} /> Restart
          </button>
        )}
        {currentDhikr && onAddItem && (
          <button
            type="button"
            onClick={onAddItem}
            className={`adhkar-card-action flex items-center justify-center gap-1 rounded-full text-[11px] font-semibold transition active:scale-95 ${dailyLayout ? "is-icon-only" : "px-2.5 py-1"}`}
            style={{ background: "var(--surface)", color: "var(--foreground)" }}
            aria-label="add adhkar"
          >
            <Plus size={13} /> {!dailyLayout && "Add"}
          </button>
        )}
        {currentDhikr && onEditItem && (
          <button
            type="button"
            onClick={() => onEditItem(currentDhikr.id)}
            className={`adhkar-card-action flex items-center justify-center gap-1 rounded-full text-[11px] font-semibold transition active:scale-95 ${dailyLayout ? "is-icon-only" : "px-2.5 py-1"}`}
            style={{ background: "var(--surface)", color: "var(--foreground)" }}
            aria-label="edit"
          >
            <Pencil size={12} /> {!dailyLayout && "Edit"}
          </button>
        )}
        {currentDhikr && onDeleteItem && (
          <button
            type="button"
            onClick={() => onDeleteItem(currentDhikr.id)}
            className={`adhkar-card-action is-delete flex items-center justify-center gap-1 rounded-full text-[11px] font-semibold transition active:scale-95 ${dailyLayout ? "is-icon-only" : "px-2.5 py-1"}`}
            style={{ background: "var(--surface)", color: "var(--destructive)" }}
            aria-label="delete"
          >
            <Trash2 size={12} /> {!dailyLayout && "Delete"}
          </button>
        )}
      </div>}


      <div
        ref={wrapperRef}
        className="adhkar-card-stage relative min-h-0 flex-1 overflow-hidden"
        style={{ touchAction: "pan-y" }}
      >
        {current && (
          <div
            className={dailyLayout && !dv ? "adhkar-card-motion w-full" : "h-full w-full"}
            style={{ transform, opacity, transition, willChange: "transform, opacity" }}
          >
            {currentDhikr ? (
              <DhikrCard
                key={currentDhikr.id}
                dhikr={currentDhikr}
                count={counts[currentDhikr.id] ?? 0}
                onIncrement={() => onIncrement(currentDhikr.id, currentDhikr.target)}
                index={idx + 1}
                total={items.length}
                isSpecial={current.isSpecial}
                specialLabel={current.specialLabel}
                isPersonalDua={current.isPersonalDua}
                referenceLayout={dailyLayout}
                variant={dv ? "dv" : undefined}
              />
            ) : (
              <TasbeehComboCard
                key={current.combo!.id}
                combo={current.combo!}
                counts={counts}
                onIncrement={onIncrement}
                index={idx + 1}
                total={items.length}
                variant={dv ? "dv" : undefined}
              />
            )}
          </div>
        )}
      </div>

      {!dailyLayout && isLast && (finishCta || true) && (
        <div className="mt-2 flex flex-col gap-2 px-4">
          {finishCta && (
            <button
              onClick={handleFinishNav}
              className="flex items-center justify-center gap-2 rounded-full py-3 text-sm font-bold transition active:scale-[0.98]"
              style={{ background: "var(--accent)", color: "var(--accent-foreground)" }}
            >
              {finishCta.label} <ArrowRight size={16} />
            </button>
          )}
          <button
            onClick={restart}
            className="flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold transition active:scale-[0.98]"
            style={{ background: "var(--surface)", color: "var(--foreground)", border: "1px solid var(--border)" }}
          >
            <RotateCcw size={14} /> Start Over
          </button>
        </div>
      )}



      {dailyLayout ? (<>
        <Pagination
          hideArrows
          total={items.length}
          active={idx}
          onSelect={goTo}
          onPrevious={goPrev}
          onNext={goNext}
          onScrub={scrubTo}
        />
        {dv && swipeHint && <p className="na-swipe-hint" role="status">Swipe for the next dhikr</p>}
      </>) : <div className="mt-2 flex items-center justify-center px-6">
        <button
          onClick={goPrev}
          disabled={idx === 0}
          className="sr-only"
          style={{
            background: "var(--arrow-bg, var(--surface))",
            color: "var(--arrow-fg, var(--foreground))",
            border: "1px solid var(--nav-border, transparent)",
          }}
          aria-label="previous"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="flex max-w-[250px] flex-wrap items-center justify-center gap-2">
          {items.map((it, i) => (
            <button
              key={itemId(it) + i}
              onClick={() => goTo(i)}
               className="h-2 rounded-full transition-all"
              style={{
                 width: i === idx ? 20 : 8,
                background: i === idx
                  ? "var(--dot-active, var(--accent))"
                  : "var(--dot-inactive, color-mix(in oklab, var(--foreground) 22%, transparent))",
              }}
              aria-label={`go to ${i + 1}`}
            />
          ))}
        </div>
        <button
          onClick={goNext}
          disabled={idx === items.length - 1}
          className="sr-only"
          style={{
            background: "var(--arrow-bg, var(--surface))",
            color: "var(--arrow-fg, var(--foreground))",
            border: "1px solid var(--nav-border, transparent)",
          }}
          aria-label="next"
        >
          <ChevronRight size={20} />
        </button>
      </div>}
    </div>
    </RecitationPlaylistContext.Provider>
  );
}
