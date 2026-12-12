import { Link } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { HomeSky } from "@/components/home/HomeSky";
import { SunnahOfTheDay } from "@/components/SunnahOfTheDay";
import { PageHeader } from "./PageHeader";
import { BookOpen, Box, Compass, Droplet, Moon, MoonStar, ScrollText, Shield } from "lucide-react";
import "./new-more.css";

const line = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
/** Thin slate line icons, one consistent set (lucide where it has the shape, drawn here where it does not). */
const MoreIcon: Record<MoreTool["key"], () => ReactElement> = {
  hifz: () => <BookOpen strokeWidth={1.5}/>,
  arabic: () => <svg {...line}><text x="12" y="17" textAnchor="middle" fontSize="17" fontFamily="'Amiri','Scheherazade New',serif" fill="currentColor" stroke="none">ع</text></svg>,
  hadith: () => <ScrollText strokeWidth={1.5}/>,
  tafsir: () => <svg {...line}><path d="M4 19.5V5a1.5 1.5 0 0 1 1.5-1.5H17A1.5 1.5 0 0 1 18.5 5v5"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H11"/><path d="M4 19.5A1.5 1.5 0 0 1 5.5 18H11"/><circle cx="16.5" cy="16" r="3"/><path d="m18.7 18.2 2.3 2.3"/></svg>,
  duas: () => <svg {...line}><path d="M9.5 20.5c-2.4-.6-4-2.6-4-5.1V9.2c0-.8.6-1.4 1.3-1.4s1.3.6 1.3 1.4v3.4"/><path d="M8.1 12.6V5c0-.8.6-1.4 1.3-1.4.8 0 1.4.6 1.4 1.4v8.2"/><path d="M14.5 20.5c2.4-.6 4-2.6 4-5.1V9.2c0-.8-.6-1.4-1.3-1.4s-1.3.6-1.3 1.4v3.4"/><path d="M15.9 12.6V5c0-.8-.6-1.4-1.3-1.4-.8 0-1.4.6-1.4 1.4v8.2"/><path d="M10.8 13.2c0 1.3.5 2.4 1.2 3.1.7-.7 1.2-1.8 1.2-3.1"/></svg>,
  tasbih: () => <svg {...line}><circle cx="12" cy="4.5" r="1.4"/><circle cx="16.6" cy="6.4" r="1.4"/><circle cx="18.5" cy="11" r="1.4"/><circle cx="16.6" cy="15.6" r="1.4"/><circle cx="7.4" cy="6.4" r="1.4"/><circle cx="5.5" cy="11" r="1.4"/><circle cx="7.4" cy="15.6" r="1.4"/><path d="M12 17.5v2"/><path d="M10.6 21h2.8"/></svg>,
  qibla: () => <Compass strokeWidth={1.5}/>,
  fasting: () => <Moon strokeWidth={1.5}/>,
  sleep: () => <MoonStar strokeWidth={1.5}/>,
  ruqyah: () => <Shield strokeWidth={1.5}/>,
  hajj: () => <Box strokeWidth={1.5}/>,
  period: () => <Droplet strokeWidth={1.5}/>,
  zakat: () => <svg {...line}><path d="M12 3.5v16"/><path d="M8 20.5h8"/><path d="M5 7.5h14"/><path d="M12 5.2a1 1 0 1 0 0-2"/><path d="M5 7.5 2.5 13a2.5 2.5 0 0 0 5 0L5 7.5z"/><path d="M19 7.5 16.5 13a2.5 2.5 0 0 0 5 0L19 7.5z"/></svg>,
};

type MoreTool = {
  key: "hifz" | "arabic" | "hadith" | "tafsir" | "duas" | "tasbih" | "qibla" | "fasting" | "sleep" | "ruqyah" | "hajj" | "period" | "zakat";
  to: "/app/hifz" | "/app/arabic" | "/app/hadith" | "/app/tafsir" | "/app/duas" | "/app/tasbih" | "/app/qibla" | "/app/fasting" | "/app/sleep" | "/app/ruqyah" | "/app/hajj" | "/app/period" | "/app/more/zakat";
  name: string;
  caption: string;
  beta?: boolean;
};

export const MORE_TOOLS: MoreTool[] = [
  { key: "hifz", to: "/app/hifz", name: "Hifz", caption: "Memorize pages" },
  { key: "arabic", to: "/app/arabic", name: "Arabic", caption: "Learn to read", beta: true },
  { key: "hadith", to: "/app/hadith", name: "Hadith", caption: "40,000+ narrations" },
  { key: "tafsir", to: "/app/tafsir", name: "Tafsir", caption: "Verse by verse" },
  { key: "duas", to: "/app/duas", name: "Duas", caption: "For every moment" },
  { key: "tasbih", to: "/app/tasbih", name: "Tasbih", caption: "Digital counter" },
  { key: "qibla", to: "/app/qibla", name: "Qibla", caption: "Find the Ka'bah" },
  { key: "fasting", to: "/app/fasting", name: "Fasting", caption: "Sunnah & Ramadan" },
  { key: "sleep", to: "/app/sleep", name: "Sleep", caption: "Night & morning" },
  { key: "ruqyah", to: "/app/ruqyah", name: "Ruqyah", caption: "Daily protection" },
  { key: "hajj", to: "/app/hajj", name: "Hajj", caption: "Step-by-step guide" },
  { key: "period", to: "/app/period", name: "Period", caption: "Private tracker" },
  { key: "zakat", to: "/app/more/zakat", name: "Zakat", caption: "Calculator" },
];

/** New-design More: the Sunnah of the day as type on the sky, then every tool as a glass tile with a thin slate line icon. */
export function NewMore() {
  return <><HomeSky tone="quran"/><main className="new-more" data-testid="new-more">
    <PageHeader title="More"/>
    <SunnahOfTheDay variant="dv"/>
    <nav className="nm-grid" aria-label="Tools">
      {MORE_TOOLS.map(t => {
        const Glyph = MoreIcon[t.key];
        return <Link key={t.to} to={t.to} className="nm-tile">
          <span className="nm-icon"><Glyph/></span>
          {t.beta && <span className="nm-beta">Beta</span>}
          <strong>{t.name}</strong>
          <small>{t.caption}</small>
        </Link>;
      })}
    </nav>
  </main></>;
}
