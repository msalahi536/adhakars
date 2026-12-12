// Full screen sheet holding the after salah adhkar for one prayer.

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { SwipeStack } from "@/components/SwipeStack";
import { useSheetDrag } from "@/lib/sheet-drag";
import { SALAH_PRAYERS, getSalahItems, isItemComplete, type SalahPrayer } from "@/data/salah";
import { getCounts, setCount, clearCounts, bumpLifetime } from "@/lib/storage";
import { useDesignV2 } from "@/components/design-v2/design-gate";
import { AfterSalahHeader, NewAdhkarShell } from "@/components/design-v2/NewAdhkar";
import { Portal } from "@/components/Portal";

type Props = {
  open: boolean;
  prayer: SalahPrayer;
  onPrayer: (p: SalahPrayer) => void;
  onClose: () => void;
};

export function AfterSalahSheet({ open, prayer, onPrayer, onClose }: Props) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const { dragY, dragging, handlers, style: dragStyle } = useSheetDrag(!open, onClose);
  const storageKey = `salah_${prayer}`;
  const items = getSalahItems(prayer);
  const completed = items.filter((i) => isItemComplete(i, counts)).length;

  const design = useDesignV2();

  useEffect(() => {
    setCounts(getCounts(storageKey));
  }, [storageKey, open]);

  useEffect(() => {
    if (!open || !design.enabled) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("npm-open");
    return () => { window.removeEventListener("keydown", onKey); document.body.classList.remove("npm-open"); };
  }, [open, design.enabled, onClose]);

  if (!open) return null;

  const inc = (id: string, target: number) => {
    const prev = counts[id] ?? 0;
    const nextCount = Math.min(target, prev + 1);
    if (nextCount === prev) return;
    const updated = { ...counts, [id]: nextCount };
    setCounts(updated);
    setCount(storageKey, id, nextCount);
    bumpLifetime("salah", nextCount - prev);
  };

  const label = SALAH_PRAYERS.find((p) => p.id === prayer)?.label ?? "";

  // New design: the Morning / Evening focal-card page, full screen over Salah.
  if (design.enabled) {
    return <Portal><div className="na-overlay" role="dialog" aria-modal="true" aria-label={`After ${label} adhkar`}>
      <NewAdhkarShell>
        <SwipeStack
          key={prayer}
          items={items}
          counts={counts}
          onIncrement={inc}
          onReset={() => { clearCounts(storageKey); setCounts({}); }}
          persistKey={storageKey}
          dailyLayout
          dv={{ header: (index, total) => <AfterSalahHeader title={`After ${label}`} index={index} total={total} completed={completed}
            prayers={SALAH_PRAYERS.map(p => ({ id: p.id, label: p.label }))} prayer={prayer} onPrayer={id => onPrayer(id as SalahPrayer)} onBack={onClose}/> }}
        />
      </NewAdhkarShell>
    </div></Portal>;
  }

  return (
    <div
      className="fixed inset-0 flex flex-col justify-end"
      data-overlay="after-salah"
      style={{ background: "color-mix(in oklab, var(--foreground) 34%, transparent)", backdropFilter: "blur(9px)", WebkitBackdropFilter: "blur(9px)", zIndex: 90 }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="after-salah-panel flex flex-col rounded-t-[28px] pt-3"
        style={{
          height: "90dvh",
          ...dragStyle,
          animation: !dragging && dragY === 0 ? "sheet-up 260ms ease" : undefined,
        }}
      >
        <div
          {...handlers}
          className="after-salah-header shrink-0 px-6 pb-2"
        >
          <div
            className="mx-auto mb-3 rounded-full"
            style={{
              width: 40,
              height: 4,
              background: "color-mix(in oklab, var(--foreground) 22%, transparent)",
            }}
          />
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="label-caps" style={{ color: "var(--muted-foreground)" }}>
                After Salah
              </div>
              <h2
                className="after-salah-title"
                style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 26, lineHeight: 1.15 }}
              >
                After {label}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex items-center justify-center rounded-full"
                style={{
                  width: 34,
                  height: 34,
                  background: "color-mix(in oklab, var(--foreground) 8%, transparent)",
                  color: "var(--foreground)",
                }}
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <div
            className="after-salah-prayers hide-scrollbar -mx-6 mt-3 flex gap-1.5 overflow-x-auto px-6 pb-1"
            style={{ scrollbarWidth: "none" }}
          >
            {SALAH_PRAYERS.map((p) => {
              const active = p.id === prayer;
              return (
                <button
                  key={p.id}
                  onClick={() => onPrayer(p.id)}
                  data-active={active}
                  className="after-salah-prayer-btn flex shrink-0 items-center justify-center font-bold active:scale-95"
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="after-salah-stack flex min-h-0 flex-1 flex-col px-4"
          style={{
            paddingBottom:
              "calc(var(--bottom-nav-row) + env(safe-area-inset-bottom) + 42px)",
          }}
        >
          <SwipeStack
            items={items}
            counts={counts}
            onIncrement={inc}
            onReset={() => {
              clearCounts(storageKey);
              setCounts({});
            }}
            persistKey={storageKey}
            dailyLayout
          />
        </div>
      </div>
    </div>
  );
}
