import type { RuleFamily } from "@/lib/home/home-data";
import "./home-sky.css";

const LABELS: { rule: RuleFamily; name: string; x: number; y: number }[] = [
  { rule: "madd", name: "Madd", x: 66, y: 308 },
  { rule: "ghunnah", name: "Ghunnah", x: 113, y: 156 },
  { rule: "makhraj", name: "Makhraj", x: 293, y: 82 },
  { rule: "qalqalah", name: "Qalqalah", x: 472, y: 156 },
  { rule: "waqf", name: "Waqf", x: 514, y: 308 },
];

/**
 * The tajweed meter on the new home screen: a fixed half-sunburst of lines (pure SVG, matches the
 * mockup) with the five rule families and today's percentages around it. Only the numbers change.
 * Pass useTajweedToday().rules; null shows "—". Scales to its container's width; labels use Mulish (falls back to the app font).
 */
export function TajweedFan({ rules, className }: { rules: Partial<Record<RuleFamily, number | null>>; className?: string }) {
  return (
    <svg className={`tajweed-fan ${className ?? ""}`} viewBox="0 30 588 340" role="img"
      aria-label={LABELS.map((l) => `${l.name} ${rules[l.rule] ?? "no score yet"}${rules[l.rule] != null ? "%" : ""}`).join(", ")}>
      <g>
      <line x1="359.0" y1="316.0" x2="452.0" y2="316.0" stroke="var(--fan-dark,#5F6876)" strokeWidth="4.6" strokeLinecap="round"/>
      <line x1="357.7" y1="302.9" x2="421.5" y2="290.2" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="353.9" y1="290.4" x2="443.5" y2="253.2" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="347.7" y1="278.8" x2="401.8" y2="242.7" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="339.4" y1="268.6" x2="408.0" y2="200.0" stroke="var(--fan-dark,#5F6876)" strokeWidth="4.6" strokeLinecap="round"/>
      <line x1="329.2" y1="260.3" x2="365.3" y2="206.2" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="317.6" y1="254.1" x2="354.8" y2="164.5" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="305.1" y1="250.3" x2="317.8" y2="186.5" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="292.0" y1="249.0" x2="292.0" y2="152.0" stroke="var(--fan-dark,#5F6876)" strokeWidth="4.6" strokeLinecap="round"/>
      <line x1="278.9" y1="250.3" x2="266.2" y2="186.5" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="266.4" y1="254.1" x2="229.2" y2="164.5" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="254.8" y1="260.3" x2="218.7" y2="206.2" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="244.6" y1="268.6" x2="176.0" y2="200.0" stroke="var(--fan-dark,#5F6876)" strokeWidth="4.6" strokeLinecap="round"/>
      <line x1="236.3" y1="278.8" x2="182.2" y2="242.7" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="230.1" y1="290.4" x2="140.5" y2="253.2" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="226.3" y1="302.9" x2="162.5" y2="290.2" stroke="var(--fan-light,#B3BAC4)" strokeWidth="4" strokeLinecap="round"/>
      <line x1="225.0" y1="316.0" x2="132.0" y2="316.0" stroke="var(--fan-dark,#5F6876)" strokeWidth="4.6" strokeLinecap="round"/>
      </g>
      {LABELS.map((l) => (
        <g key={l.rule}>
          <text x={l.x} y={l.y} textAnchor="middle" className="tajweed-fan-name">{l.name}</text>
          <text x={l.x} y={l.y + 42} textAnchor="middle" className="tajweed-fan-pct">{rules[l.rule] != null ? `${rules[l.rule]}%` : "—"}</text>
        </g>
      ))}
    </svg>
  );
}
