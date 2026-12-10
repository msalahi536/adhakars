import "./surah-banner.css";

/**
 * Ornamental surah title banner for the mushaf (one line-art ornament, tinted per theme with
 * --banner-color), with the surah name in the centre.
 * Pass `chapter` (1–114) to draw the name in the mushaf's own surah-name calligraphy (the
 * QuranSurahNames font, as in printed mushafs); `name` (Arabic text) is only a fallback.
 */
export function SurahBanner({ chapter, name, className }: { chapter?: number; name?: string; className?: string }) {
  return (
    <div className={`surah-banner ${className ?? ""}`} dir="rtl">
      <span className="surah-banner-art" aria-hidden="true" />
      {chapter
        ? <span className="surah-banner-name is-calligraphy" aria-label={name ? `سورة ${name}` : undefined}>{String(chapter).padStart(3, "0")}</span>
        : <span className="surah-banner-name">سُورَةُ {name}</span>}
    </div>
  );
}
