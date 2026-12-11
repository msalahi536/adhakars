import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, BellOff, ChevronRight, Compass, MapPin } from "lucide-react";
import { HomeSky } from "@/components/home/HomeSky";
import { formatMinutes, PRAYER_LABELS, SALAH_IDS, type PrayerSettings, type Slot } from "@/lib/prayer-times";
import { PageHeader } from "./PageHeader";
import "./new-salah.css";

export type NewSalahProps = {
  settings: PrayerSettings;
  slots: Slot[];
  nextSalah: Slot | null;
  now: Date;
  countdown: string;
  loading: boolean;
  adhanError: string | null;
  dismissed: boolean;
  prayerLabel: string;
  progress: { done: number; total: number };
  clockNotice: ReactNode;
  locationSetup: ReactNode;
  month: ReactNode;
  onLocation: () => void;
  onAdhkar: () => void;
  onAdhanSettings: () => void;
  onMuteNext: () => void;
  onPrayerEnabled: (id: (typeof SALAH_IDS)[number], enabled: boolean) => void;
};

function Beads() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9.7" cy="15.4" r="1.35"/><circle cx="6.8" cy="13.3" r="1.35"/><circle cx="5.4" cy="9.9" r="1.35"/><circle cx="6.1" cy="6.3" r="1.35"/><circle cx="8.5" cy="3.6" r="1.35"/><circle cx="12.0" cy="2.6" r="1.35"/><circle cx="15.5" cy="3.6" r="1.35"/><circle cx="17.9" cy="6.3" r="1.35"/><circle cx="18.6" cy="9.9" r="1.35"/><circle cx="17.2" cy="13.3" r="1.35"/><circle cx="14.3" cy="15.4" r="1.35"/><path d="M9.2 15.6 7.4 20.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none"/><circle cx="7" cy="21" r="1.5"/></svg>;
}

export function NewSalah(props: NewSalahProps) {
  const { settings, slots, nextSalah, now, countdown, loading, dismissed, progress, prayerLabel } = props;
  const sunrise = slots.find(slot => slot.id === "sunrise");
  const nextEnabled = !!nextSalah && nextSalah.id !== "sunrise" && settings.adhanEnabled && settings.perPrayer[nextSalah.id];
  const BellIcon = dismissed || !nextEnabled ? BellOff : Bell;
  return <><HomeSky tone="quran"/><main className="new-salah" data-testid="new-salah">
    <div className="ns-overview">
      <PageHeader title="Salah">
        <button className="ns-city" onClick={props.onLocation}><MapPin size={15} strokeWidth={1.5}/><span>{settings.location?.label ?? "Set your location"}</span></button>
        <Link className="ns-compass" to="/app/qibla" aria-label="Qibla"><Compass size={22} strokeWidth={1.7}/></Link>
      </PageHeader>
      <section className="ns-hero" aria-label="Next prayer">
        <p>{!settings.location ? "Fajr in:" : nextSalah ? `${nextSalah.label} in` : loading ? "Loading prayer times" : "No times yet"}</p>
        <div className="ns-countdown" data-testid="salah-countdown">{countdown.replace(/^0(?=\d:)/, "")}</div>
        <button className="ns-alert" onClick={props.onMuteNext} disabled={!nextSalah} aria-pressed={dismissed}>
          <BellIcon size={15} strokeWidth={1.6} {...(BellIcon === Bell ? { fill: "currentColor" } : {})}/>
          <span>{!settings.location ? "Sample countdown" : nextSalah ? `${formatMinutes(nextSalah.minutes)} · ${dismissed ? "Muted once" : nextEnabled ? "Adhan on" : "Adhan off"}` : "Waiting for prayer times"}</span>
        </button>
        {props.clockNotice}
      </section>
      {!settings.location && <div className="ns-location">{props.locationSetup}</div>}
      <div className="ns-actions">
        <button className="ns-action" onClick={props.onAdhkar} aria-label={`Open after ${prayerLabel} adhkar`}>
          <Beads/><span><strong>Adhkar</strong><small>{prayerLabel.length > 4 ? prayerLabel : `After ${prayerLabel}`} · {progress.done} of {progress.total}</small></span><ChevronRight size={12} strokeWidth={2}/>
        </button>
        <button className="ns-action" onClick={props.onAdhanSettings}>
          <Bell size={22} fill="currentColor" strokeWidth={1.2}/><span><strong>Adhan Settings</strong><small>Sound &amp; alerts</small></span><ChevronRight size={12} strokeWidth={2}/>
        </button>
      </div>
    </div>
    <section className="ns-today" aria-label="Today's prayer times">
      <header><h2>Today</h2>{props.month}</header>
      <div className="ns-rows">
        {SALAH_IDS.map(id => {
          const slot = slots.find(item => item.id === id);
          const active = nextSalah?.id === id;
          const past = !active && !!slot && slot.at.getTime() <= now.getTime();
          const shown = active && nextSalah ? nextSalah : slot;
          const enabled = settings.adhanEnabled && settings.perPrayer[id];
          const Icon = enabled ? Bell : BellOff;
          return <div className={`ns-row${active ? " is-next" : ""}${past ? " is-past" : ""}`} key={id}>
            <div className="ns-row-main"><span>{PRAYER_LABELS[id]}</span><time>{shown ? formatMinutes(shown.minutes) : "--:--"}</time>
              <button onClick={() => props.onPrayerEnabled(id, !enabled)} aria-label={`${enabled ? "Turn off" : "Turn on"} ${PRAYER_LABELS[id]} notification`} aria-pressed={enabled}><Icon size={17} strokeWidth={1.5} {...(enabled ? { fill: "currentColor" } : {})}/></button>
            </div>
            {id === "fajr" && <small>Sunrise {sunrise ? formatMinutes(sunrise.minutes) : "--:--"}</small>}
          </div>;
        })}
      </div>
      {!settings.location && <p className="ns-times-note">Times appear once your location is set.</p>}
      {props.adhanError && <p className="ns-times-note" role="alert">{props.adhanError}</p>}
    </section>
  </main></>;
}
