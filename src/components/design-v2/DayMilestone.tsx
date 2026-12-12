/* Celebrates long-term consistency once: 7, 30, 100 … 1,000 days of remembrance and every 1,000 after,
   and 7 / 30 / 100 / 365-day streaks. Shown over any screen when a milestone is first reached. */
import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { getDaysOfRemembrance, getStreak } from "@/lib/storage";
import { milestoneText, pendingMilestone, reachedIds, SEEN_KEY, type DayMilestone } from "@/lib/day-milestones";
import { play } from "@/lib/hifzHaptics";
import "./day-milestone.css";

const readSeen = () => { try { return new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]")); } catch { return new Set<string>(); } };

export function DayMilestoneMoment() {
  const [moment, setMoment] = useState<DayMilestone | null>(null);
  useEffect(() => {
    const check = () => {
      const days = getDaysOfRemembrance(), streak = getStreak().current;
      const next = pendingMilestone(days, streak, readSeen());
      try { localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...readSeen(), ...reachedIds(days, streak)])])); } catch { /* storage blocked */ }
      if (next) { setMoment(next); void play("milestone"); }
    };
    const t = setTimeout(check, 2500);
    window.addEventListener("adhkar:day-complete", check);
    return () => { clearTimeout(t); window.removeEventListener("adhkar:day-complete", check); };
  }, []);
  if (!moment) return null;
  const { title, line } = milestoneText(moment);
  const share = async () => {
    const text = `Alhamdulillah, ${moment.kind === "days" ? `${moment.value.toLocaleString("en-US")} days of remembrance` : `a ${moment.value}-day streak`} with Husn. husn.app`;
    try { if (navigator.share) await navigator.share({ text }); else await navigator.clipboard.writeText(text); } catch { /* cancelled */ }
  };
  return <div className="dm-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={() => setMoment(null)}>
    <div className="dm-card" onClick={e => e.stopPropagation()}>
      <p className="dm-eyebrow">Alhamdulillah</p>
      <p className="dm-number">{moment.value.toLocaleString("en-US")}</p>
      <h2>{title}</h2>
      <p className="dm-line">{line}</p>
      <div className="dm-actions">
        <button type="button" className="dm-share" onClick={() => void share()}><Share2 size={16}/>Share</button>
        <button type="button" className="dm-done" onClick={() => setMoment(null)}>Continue</button>
      </div>
    </div>
  </div>;
}
