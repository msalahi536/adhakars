/* New-design (dark) Qibla Finder. Presentation only: app.qibla owns sensors, permissions, smoothing and
   calibration. The rose turns with the phone so N always points north; the arrow points to the Qibla
   relative to the phone; the triangle at the top is where the phone points. */
import { useEffect, useRef, type ReactNode } from "react";
import { Crosshair, Lightbulb, MapPin, Navigation } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { triggerHaptic } from "@/lib/theme";
import { LibraryTop } from "./NewLibrary";
import "./library.css";
import "./qibla-v2.css";

export function NewQibla({ ready, roseRotation, arrowRotation, offset, aligned, bearing, distanceKm, onCalibrate, onStart, startLabel, startDisabled, notice, calibration }: {
  ready: boolean;
  roseRotation: number;
  arrowRotation: number | null;
  /** Qibla relative to where the phone points, 0-360 (null without a heading). */
  offset: number | null;
  aligned: boolean;
  bearing: number | null;
  distanceKm: number | null;
  onCalibrate: () => void;
  onStart: () => void;
  startLabel: string;
  startDisabled: boolean;
  notice?: ReactNode;
  calibration?: ReactNode;
}) {
  const was = useRef(false);
  // The sensor arrives in uneven steps; the dial glides to each new reading on every frame (no CSS
  // transitions restarting mid-turn), so a smooth turn of the phone is a smooth turn on screen.
  const roseEl = useRef<HTMLDivElement | null>(null);
  const arrowEl = useRef<HTMLDivElement | null>(null);
  const target = useRef({ rose: roseRotation, arrow: arrowRotation ?? 0 });
  target.current = { rose: roseRotation, arrow: arrowRotation ?? 0 };
  useEffect(() => {
    let raf = 0, last = performance.now();
    const shown = { rose: target.current.rose, arrow: target.current.arrow };
    const paint = () => {
      if (roseEl.current) {
        roseEl.current.style.transform = `rotate(${shown.rose}deg)`;
        roseEl.current.querySelectorAll<HTMLElement>(".nq-cardinal").forEach((el, i) => {
          el.style.transform = `rotate(${i * 90}deg) translateY(calc(var(--nq-r) * -.74)) rotate(${-i * 90 - shown.rose}deg)`;
        });
      }
      if (arrowEl.current) arrowEl.current.style.transform = `rotate(${shown.arrow}deg)`;
    };
    const tick = (now: number) => {
      const k = 1 - Math.exp(-Math.min(64, now - last) / 85);
      last = now;
      const t = target.current;
      // a jump of more than a full turn (first reading) is taken at once instead of spinning
      if (Math.abs(t.rose - shown.rose) > 360) shown.rose = t.rose;
      if (Math.abs(t.arrow - shown.arrow) > 360) shown.arrow = t.arrow;
      shown.rose += (t.rose - shown.rose) * k;
      shown.arrow += (t.arrow - shown.arrow) * k;
      paint();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => {
    if (aligned && !was.current) void triggerHaptic("medium");
    was.current = aligned;
  }, [aligned]);

  const turn = offset === null ? null : offset <= 180 ? offset : 360 - offset;
  const side = offset !== null && offset <= 180 ? "right" : "left";

  return <><HomeSky tone="quran"/><main className="new-library nq-page" data-testid="new-qibla">
    <LibraryTop/>
    <h1 className="nl-title">Qibla Finder</h1>
    <p className="nl-subtitle">Direction of prayer</p>
    {calibration}

    <div className={`nq-compass${aligned ? " is-aligned" : ""}${ready ? "" : " is-idle"}`}>
      <span className="nq-marker" aria-hidden="true"/>
      <div className="nq-dial" role="img" aria-label={bearing !== null ? `Qibla at ${Math.round(bearing)} degrees from north` : "Compass"}>
        <div className="nq-rose" ref={roseEl}>
          {Array.from({ length: 72 }, (_, i) =>
            <span key={i} className={`nq-tick${i % 18 === 0 ? " is-major" : i % 6 === 0 ? " is-mid" : ""}`} style={{ transform: `rotate(${i * 5}deg)` }}/>)}
          {(["N", "E", "S", "W"] as const).map((l, i) =>
            <span key={l} className="nq-cardinal" style={{ transform: `rotate(${i * 90}deg) translateY(calc(var(--nq-r) * -.74)) rotate(${-i * 90}deg)` }}>{l}</span>)}
        </div>
        {arrowRotation !== null && <div className="nq-arrow" ref={arrowEl} aria-hidden="true">
          <svg viewBox="0 0 20 100"><path d="M10 14 13.6 28.5 10.9 27 10.9 50H9.1V27L6.4 28.5z"/></svg>
        </div>}
        <span className="nq-hub" aria-hidden="true"><i/></span>
      </div>
    </div>

    {ready ? <>
      <div className="nq-reading" aria-live="polite">
        {aligned
          ? <><strong className="is-aligned">Facing the Qibla</strong><small>The Qibla is straight ahead</small></>
          : turn !== null
            ? <><strong>{Math.round(turn)}°</strong><small>{turn < 30 ? `Turn slightly ${side}` : `Turn ${side}`}</small></>
            : <><strong>{bearing !== null ? `${Math.round(bearing)}°` : "--"}</strong><small>from north</small></>}
      </div>
      <button type="button" className="nq-pill" onClick={onCalibrate}><Crosshair/>Calibrate compass</button>
    </> : <div className="nq-reading">
      <small className="nq-ask">{bearing !== null ? `The Qibla is ${Math.round(bearing)}° from north. Turn on the compass so the arrow follows your phone.` : "Your location and motion sensors find the Qibla. Nothing leaves your device."}</small>
      <button type="button" className="nq-pill" onClick={onStart} disabled={startDisabled}><Navigation/>{startLabel}</button>
    </div>}
    {notice}

    <div className="nl-card nq-stats">
      <div><Navigation/><small>Qibla bearing</small><strong>{bearing !== null ? `${bearing.toFixed(1)}°` : "--"}</strong></div>
      <span aria-hidden="true"/>
      <div><MapPin/><small>Distance to Makkah</small><strong>{distanceKm !== null ? `${Math.round(distanceKm).toLocaleString()} km` : "--"}</strong></div>
    </div>
    <div className="nl-card nq-tip"><Lightbulb/><p>Keep your phone flat and away from metal or magnets for the best accuracy.</p></div>
  </main></>;
}
