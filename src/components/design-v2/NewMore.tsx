import { Link } from "@tanstack/react-router";
import { HomeSky } from "@/components/home/HomeSky";
import { SunnahOfTheDay } from "@/components/SunnahOfTheDay";
import { PageHeader } from "./PageHeader";
import { MoreGlyph } from "./more-icons";
import "./new-more.css";

type MoreTool = {
  key: keyof typeof MoreGlyph;
  to: "/app/hifz" | "/app/arabic" | "/app/hadith" | "/app/tafsir" | "/app/duas" | "/app/tasbih" | "/app/qibla" | "/app/fasting" | "/app/sleep" | "/app/ruqyah" | "/app/hajj" | "/app/period";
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
];

/** New-design More: the Sunnah of the day as type on the sky, then every tool as an app-icon tile. */
export function NewMore() {
  return <><HomeSky tone="quran"/><main className="new-more" data-testid="new-more">
    <PageHeader title="More"/>
    <SunnahOfTheDay variant="dv"/>
    <nav className="nm-grid" aria-label="Tools">
      {MORE_TOOLS.map(t => {
        const Glyph = MoreGlyph[t.key];
        return <Link key={t.to} to={t.to} className="nm-tile">
          <span className={`nm-icon nm-${t.key}`}><Glyph/></span>
          {t.beta && <span className="nm-beta">Beta</span>}
          <strong>{t.name}</strong>
          <small>{t.caption}</small>
        </Link>;
      })}
    </nav>
  </main></>;
}
