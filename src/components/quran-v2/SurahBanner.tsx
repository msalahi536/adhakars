import "./surah-banner.css";

/**
 * Ornamental surah title banner for the mushaf (one line-art ornament, tinted per theme with
 * --banner-color), with the real surah name as text in the empty centre.
 * Usage: <SurahBanner name="الملك" /> (Arabic surah name, without "سورة").
 * Theme: set --banner-color / --banner-ink on a parent, or use the classes below.
 */
export function SurahBanner({ name, className }: { name: string; className?: string }) {
  return (
    <div className={`surah-banner ${className ?? ""}`} dir="rtl">
      <span className="surah-banner-art" aria-hidden="true" />
      <span className="surah-banner-name">سُورَةُ {name}</span>
    </div>
  );
}
