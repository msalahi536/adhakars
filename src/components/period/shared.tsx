/* Period Companion pieces shared by the classic page and the new-design (dark) page:
   checklist items, symptoms, dialogs (log/edit a period, relief duas), gratitude notes and Sunnah cards. */
import { useEffect, useMemo, useState } from "react";
import { BatteryLow, BookOpen, Brain, CalendarIcon, ChevronRight, CircleDot, Frown, Zap } from "lucide-react";
import { triggerHaptic } from "@/lib/theme";
import {
  EVENT, getChecklist, getGratitude, gratitudeHistory, keyOf, parseK, saveCycleRange, setGratitude, todayK, toggleChecklist,
  type Cycle, type Symptom,
} from "@/lib/period";
import { PAIN_DUA, SUNNAH_SECTIONS, type SunnahItem } from "@/data/period-sunnah";
import { PRAYER_LABELS, fetchDay, getPrayerSettings, slotsForDay } from "@/lib/prayer-times";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type EditorState = { cycle?: Cycle; start: string; end: string; ongoing: boolean };

export type CheckItem = { id: string; label: string; to?: "/app" | "/app/evening" | "/app/tasbih"; info?: boolean; gratitude?: boolean };
export const CHECK_ITEMS: CheckItem[] = [
  { id: "morning", label: "Morning Adhkar", to: "/app" },
  { id: "evening", label: "Evening Adhkar", to: "/app/evening" },
  { id: "dhikr", label: "Dhikr: SubhanAllah, Alhamdulillah, La ilaha illAllah, Allahu Akbar", to: "/app/tasbih" },
  { id: "dua", label: "Make dua today" },
  { id: "salawat", label: "Send salawat on the Prophet ﷺ" },
  { id: "istighfar", label: "Istighfar: seek forgiveness" },
  { id: "read-quran", label: "Read Quran", info: true },
  { id: "listen-quran", label: "Listen to Quran, unanimously agreed upon" },
  { id: "sujood", label: "Sujood Shukr: prostration of gratitude" },
  { id: "sadaqah", label: "Give sadaqah, even a smile is charity" },
  { id: "learn", label: "Learn something new about the deen" },
  { id: "gratitude", label: "Gratitude: 3 things you're thankful for today", gratitude: true },
];

export const SYMPTOM_META: Record<Symptom, { label: string; Icon: typeof Zap }> = {
  cramps: { label: "Cramps", Icon: Zap },
  headache: { label: "Headache", Icon: Brain },
  "low-mood": { label: "Low mood", Icon: Frown },
  "low-energy": { label: "Low energy", Icon: BatteryLow },
  bloating: { label: "Bloating", Icon: CircleDot },
};

export const saw = (t: string) => t.split("ﷺ").flatMap((part, i) => (i ? [<span key={i} className="period-saw">ﷺ</span>, part] : [part]));

export const fmt = (k: string) => parseK(k).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function useTick() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((n) => n + 1);
    window.addEventListener(EVENT, f);
    return () => window.removeEventListener(EVENT, f);
  }, []);
}

export function SalahDue({ cycle, onReadAftercare }: { cycle: Cycle; onReadAftercare: () => void }) {
  const [prayer, setPrayer] = useState<string | null>(null);
  const ended = new Date(cycle.endedAt!);
  useEffect(() => {
    const s = getPrayerSettings();
    if (!s.location) return;
    void fetchDay(ended, s).then((day) => {
      if (!day) return;
      const slots = slotsForDay(day);
      const t = ended.getTime();
      const last = [...slots].reverse().find((x) => x.at.getTime() <= t);
      // Inside a prayer's window: that prayer is due. After sunrise or before Fajr: the next one.
      if (last && last.id !== "sunrise") setPrayer(PRAYER_LABELS[last.id]);
      else setPrayer(PRAYER_LABELS[(slots.find((x) => x.at.getTime() > t && x.id !== "sunrise") ?? slots[0]).id]);
    });
  }, [cycle.endedAt]);
  const time = ended.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return (
    <div className="period-card period-soft">
      <div className="period-eyebrow">Welcome back</div>
      <p className="text-sm font-semibold">
        Your period ended at {time}.{prayer ? ` Your next prayer is ${prayer}.` : " Set your location on the Salah tab to see which prayer is due."}
      </p>
      <p className="period-muted mt-1 text-xs">If your period ends before a prayer's time passes, that prayer is due after ghusl.</p>
      <button className="period-link mt-3" onClick={onReadAftercare}>Read aftercare and ghusl guidance <ChevronRight size={14} /></button>
    </div>
  );
}

export function ReliefDuasDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const reliefDuas = SUNNAH_SECTIONS.find((section) => section.id === "duas")?.items ?? [PAIN_DUA];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="period-dialog period-relief-dialog [&>button:last-child]:hidden">
        <div className="period-dialog-head">
          <span className="period-learn-book"><BookOpen size={21} /></span>
          <span><DialogTitle>Relief duas</DialogTitle><DialogDescription>For pain, illness, anxiety, and hardship</DialogDescription></span>
        </div>
        <div className="period-dialog-scroll space-y-3">
          {reliefDuas.map((item) => <SunnahCard key={item.id} item={item} compact />)}
        </div>
        <Button className="period-btn w-full" onClick={() => onOpenChange(false)}>Close</Button>
      </DialogContent>
    </Dialog>
  );
}

export function Gratitude() {
  const [lines, setLines] = useState<string[]>(() => getGratitude());
  const history = useMemo(() => gratitudeHistory().filter((h) => h.date !== todayK()).slice(0, 10), []);
  const update = (i: number, v: string) => {
    const next = [...lines];
    next[i] = v;
    setLines(next);
    setGratitude(next);
    if (next.some((x) => x.trim()) && !getChecklist().includes("gratitude")) toggleChecklist("gratitude");
  };
  return (
    <div className="mt-3 space-y-2">
      {[0, 1, 2].map((i) => (
        <input key={i} className="period-input" placeholder={`${i + 1}. I'm grateful for…`} value={lines[i] ?? ""}
          onChange={(e) => update(i, e.target.value)} />
      ))}
      {history.length > 0 && (
        <details className="adhkar-commentary">
          <summary>Past gratitude notes</summary>
          <div className="space-y-2 pb-2">
            {history.map((h) => (
              <div key={h.date} className="text-xs">
                <div className="period-muted font-semibold">{fmt(h.date)}</div>
                {h.lines.filter((l) => l.trim()).map((l, i) => <div key={i}>{l}</div>)}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

export function PeriodEditor({
  editor,
  setEditor,
  onDelete,
}: {
  editor: EditorState | null;
  setEditor: (value: EditorState | null) => void;
  /** New design: history rows open the editor, so deleting lives here. */
  onDelete?: (start: string) => void;
}) {
  const [error, setError] = useState("");
  useEffect(() => setError(""), [editor]);
  if (!editor) return null;
  const save = () => {
    const result = saveCycleRange(editor.start, editor.ongoing ? undefined : editor.end, editor.cycle?.start);
    if (!result.ok) { setError(result.error); return; }
    void triggerHaptic("medium");
    setEditor(null);
  };
  return (
    <Dialog open onOpenChange={(next) => { if (!next) setEditor(null); }}>
      <DialogContent className="period-dialog period-editor-dialog [&>button:last-child]:hidden">
        <div className="period-dialog-head">
          <span className="period-learn-book"><CalendarIcon size={21} /></span>
          <span>
            <DialogTitle>{editor.cycle ? "Edit period" : "Log a period"}</DialogTitle>
            <DialogDescription>Add current or past dates to improve your predictions.</DialogDescription>
          </span>
        </div>
        <div className="period-date-fields">
          <DateField label="Started" value={editor.start} onChange={(start) => setEditor({ ...editor, start, end: editor.end < start ? start : editor.end })} />
          <DateField label="Ended" value={editor.end} disabled={editor.ongoing} min={editor.start}
            onChange={(end) => setEditor({ ...editor, end })} />
        </div>
        <label className="period-ongoing-row">
          <input type="checkbox" checked={editor.ongoing} onChange={(event) => setEditor({ ...editor, ongoing: event.target.checked })} />
          <span>This period is still ongoing</span>
        </label>
        {error && <p className="period-form-error" role="alert">{error}</p>}
        {onDelete && editor.cycle && (
          <button type="button" className="period-delete-link" onClick={() => { onDelete(editor.cycle!.start); setEditor(null); }}>Delete this period</button>
        )}
        <div className="period-dialog-actions">
          <Button variant="outline" className="period-btn is-ghost" onClick={() => setEditor(null)}>Cancel</Button>
          <Button className="period-btn" onClick={save}>{editor.cycle ? "Save changes" : "Save period"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DateField({ label, value, onChange, disabled = false, min }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; min?: string }) {
  const selected = parseK(value);
  const minDate = min ? parseK(min) : undefined;
  return (
    <div className="period-date-field">
      <label>{label}</label>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" disabled={disabled} className="period-date-trigger">
            <CalendarIcon size={15} /> {selected.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="pointer-events-auto z-[160] w-auto p-0" align="center">
          <Calendar mode="single" selected={selected} defaultMonth={selected} captionLayout="dropdown" startMonth={new Date(new Date().getFullYear() - 10, 0)} endMonth={new Date()}
            disabled={(date) => date > new Date() || Boolean(minDate && date < minDate)} onSelect={(date) => { if (date) onChange(keyOf(date)); }} className="pointer-events-auto p-3" />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function SunnahCard({ item, compact = false }: { item: SunnahItem; compact?: boolean }) {
  return (
    <article className={compact ? "period-relief-prayer" : "period-item"}>
      {!compact && <h3 className="text-sm font-bold">{saw(item.title)}</h3>}
      {compact && <h3 className="text-sm font-bold">{saw(item.title)}</h3>}
      <div className="period-source mt-1"><BookOpen size={12} /> {item.source}</div>
      {item.arabic && (
        <p className="arabic mt-3 whitespace-pre-line text-right text-[21px] leading-[1.95]" lang="ar" dir="rtl">{item.arabic}</p>
      )}
      {item.transliteration && <p className="adhkar-transliteration mt-2 !text-left text-[13px]">{item.transliteration}</p>}
      {item.translation && <p className="mt-2 text-sm">{item.translation}</p>}
      {item.narration && (
        <details className="adhkar-commentary">
          <summary>Full narration</summary>
          <p className="pb-1 text-sm">{item.narration}</p>
        </details>
      )}
      {item.notes && (
        compact ? (
          <details className="adhkar-commentary"><summary>Commentary</summary>{item.notes.map((n, i) => <p key={i} className="pb-1 text-sm">{n}</p>)}</details>
        ) : item.notes.map((n, i) => <p key={i} className="period-muted mt-2 text-sm leading-relaxed">{n}</p>)
      )}
      {item.callout && (
        <div className={`period-callout mt-3 ${item.callout.tone === "amber" ? "is-amber" : "is-grey"}`}>
          <strong>{item.callout.label}</strong> — {item.callout.text}
        </div>
      )}
    </article>
  );
}
