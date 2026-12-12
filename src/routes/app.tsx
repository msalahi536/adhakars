import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { QuranMiniPlayer } from "@/components/QuranMiniPlayer";
import { RecitationMiniPlayer } from "@/components/RecitationMiniPlayer";
import { NewAdhkarMiniPlayer } from "@/components/design-v2/NewAdhkarMiniPlayer";
import { createFileRoute, Outlet, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { BottomNav } from "@/components/BottomNav";
import { NewLaunch } from "@/components/design-v2/NewLaunch";
import { DayMilestoneMoment } from "@/components/design-v2/DayMilestone";
import { KidModeLock, useKidMode } from "@/components/design-v2/KidMode";
import { kidAllowed } from "@/lib/kid-mode";
import { NewOnboarding, isOnboarded } from "@/components/design-v2/NewOnboarding";
import { useDesignV2 } from "@/components/design-v2/design-gate";
import "@/components/design-v2/dark.css";
import { NewDock } from "@/components/design-v2/NewDock";
import { NewQuranMiniPlayer } from "@/components/design-v2/NewQuranMiniPlayer";
import { useQuranPlayer } from "@/lib/quran-player";
import { dockTab } from "@/components/design-v2/dock-rules";
import "@/components/design-v2/new-home.css";
import "@/components/design-v2/quran-hub.css";
import { SettingsButton } from "@/components/SettingsButton";
const WhatsNewDialog = lazy(() => import("@/components/WhatsNewDialog").then((m) => ({ default: m.WhatsNewDialog })));
import { AdhanEnabledNotice } from "@/components/AdhanEnabledNotice";
import { UPDATE_NOTICE_KEY, shouldShowUpdateNotice } from "@/lib/update-notice";
import { prefetchSunnah } from "@/components/SunnahOfTheDay";
import { RatePrompt } from "@/components/RatePrompt";
const GiveawayDialog = lazy(() => import("@/components/GiveawayDialog").then((m) => ({ default: m.GiveawayDialog })));
import { shouldAskGiveaway } from "@/lib/giveaway";
import { GiveawayTeaser } from "@/components/GiveawayTeaser";
import { WinnerNotice } from "@/components/WinnerNotice";
import { backgroundsForPreset } from "@/lib/backgrounds";
import { PERSONAL_PRESET, cachedPhoto, loadAppearancePhotos, readAppearance, resolveAppearance, pageForAppearance } from '@/lib/custom-appearance';
import { JUMUAH_NOTIF_ID, registerNotificationTapHandler } from "@/lib/notifications";
import { DEFAULT_PRESET_ID, getPresetId, resolveVisualPhase, type VisualPhase } from "@/lib/theme-store";
import { rememberMoreDestination } from "@/lib/more-navigation";
import { scheduleReciterPhotoPreload } from "@/lib/reciter-photo-preload";

import { isPeriodNotifId, isSmartAdhkarId, smartAdhkarKind, SUNNAH_NOTIF_ID } from "@/lib/smart-notifications";
import { FULL_ADHAN_URL, isPrayerNotifId, rescheduleAdhanNotifications } from "@/lib/adhan-notifications";
import { AdhanPlayer } from "@/components/AdhanPlayer";
import { getPrayerSettings } from "@/lib/prayer-times";
import { initNativeBridge } from "@/lib/native-bridge";
import { getReciterForPrayer, isAdhanPlaying, isSilentReciter, onAdhanPlaying, startSilentFallbackAdhan } from "@/lib/adhan-bridge";
import { PRAYER_NOTIF_IDS } from "@/lib/adhan-notifications";

/** Runs non-urgent startup work after the first screen has painted. */
const afterFirstPaint = (fn: () => void, timeout = 2000) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  const go = () => (w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout }) : window.setTimeout(fn, 400));
  requestAnimationFrame(() => window.setTimeout(go, 0));
};

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

/** Opens the giveaway only once no other popup is showing, so modals never stack. */
const whenNoDialog = (fn: () => void) => {
  const tryOpen = () => {
    if (document.querySelector('[role="dialog"][data-state="open"], .adhan-settings-backdrop')) window.setTimeout(tryOpen, 1500);
    else fn();
  };
  tryOpen();
};

function AppLayout() {
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [showGiveaway, setShowGiveaway] = useState(false);
  const [showTeaser, setShowTeaser] = useState(false);
  const [giveawayGoal, setGiveawayGoal] = useState<string | null>(null);
  useEffect(() => {
    const open = () => { setGiveawayGoal(null); setShowGiveaway(true); };
    const goal = (e: Event) => { setGiveawayGoal((e as CustomEvent<string>).detail); setShowGiveaway(true); };
    window.addEventListener("open-giveaway", open);
    window.addEventListener("giveaway-goal", goal);
    return () => { window.removeEventListener("open-giveaway", open); window.removeEventListener("giveaway-goal", goal); };
  }, []);
  // Reciter portraits are cached in the background once the app has gone idle.
  useEffect(() => { scheduleReciterPhotoPreload(); }, []);
  // Keep the server and first browser render identical, then restore the saved

  // artwork before paint. Reading localStorage during render causes React to
  // preserve the server's default background during hydration.
  const [activePresetId, setActivePresetId] = useState(DEFAULT_PRESET_ID);
  const [activeVisualPhase, setActiveVisualPhase] = useState<VisualPhase>("morning");
  const [ready, setReady] = useState(false);
  const [personalBackgrounds, setPersonalBackgrounds] = useState<Partial<Record<VisualPhase, string>>>({});
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const design = useDesignV2();
  // Kid mode: the app stays in the chosen area until a parent enters the PIN
  const kid = useKidMode();
  const kidNavigate = useNavigate();
  useEffect(() => { if (kid && !kidAllowed(pathname, kid.home)) void kidNavigate({ to: kid.home }); }, [kid, pathname]);
  // New design: first-launch onboarding (once per device).
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  useEffect(() => { setNeedsOnboarding(design.enabled && !isOnboarded()); }, [design.enabled]);
  const newHome = design.enabled && (pathname === "/app" || pathname === "/app/");
  const newDock = design.enabled && dockTab(pathname) !== null;
  const newSalah = design.enabled && pathname === "/app/salah";
  const newMore = design.enabled && pathname === "/app/more";
  const search = useRouterState({select: state => state.location.search});
  const newHub = design.enabled && pathname === "/app/quran" && !(search as {s?:number;voice?:string;view?:string}).s && !(search as {voice?:string}).voice && !(search as {view?:string}).view;
  const quranPlayback = useQuranPlayer();
  
  const isAdhkar = ["/app", "/app/", "/app/morning", "/app/evening"].includes(pathname);
  const isSettings = pathname.startsWith("/app/settings");
  const showSettings = !pathname.startsWith("/app/settings");
  const infoPage = design.enabled && ["/app/privacy", "/app/terms", "/app/licenses", "/app/acknowledgements", "/app/about"].includes(pathname);
  const newLibrary = design.enabled && (infoPage || pathname === "/app/more/zakat" || pathname.startsWith("/app/hifz/") || pathname === "/app/settings" || pathname === "/app/hifz" || pathname === "/app/arabic" || pathname === "/app/duas" || pathname === "/app/qibla" || pathname === "/app/tasbih" || pathname === "/app/period" || pathname === "/app/ruqyah" || pathname === "/app/hajj" || pathname === "/app/fasting" || pathname === "/app/morning" || pathname === "/app/evening" || pathname === "/app/sleep" || ((pathname === "/app/hadith" || pathname === "/app/tafsir") && Object.values((search ?? {}) as Record<string, unknown>).every(v => v === undefined)));

  // Derive phase and backgrounds directly during render to prevent transition flashes
  const backgrounds = { ...backgroundsForPreset(activePresetId), ...(activePresetId === PERSONAL_PRESET ? personalBackgrounds : {}) };
  const visualPhase = activeVisualPhase;

  // Android WebView glitch fix: the morning/evening artwork lives on the CDN,
  // so the first switch faded against an image that was still downloading —
  // the screen flashed through blank/partial frames. Preload and decode both
  // images, and only allow the crossfade once the incoming one is ready.
  const [decodedBackgrounds, setDecodedBackgrounds] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let cancelled = false;
    [backgrounds.morning, backgrounds.evening].forEach((url) => {
      if (decodedBackgrounds[url]) return;
      const img = new Image();
      img.src = url;
      const mark = () => {
        if (!cancelled) setDecodedBackgrounds((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
      };
      if (typeof img.decode === "function") {
        img.decode().then(mark).catch(mark);
      } else {
        img.onload = mark;
        img.onerror = mark;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [backgrounds.morning, backgrounds.evening, decodedBackgrounds]);

  // Hold the current artwork until the incoming one has decoded, so the
  // 400ms crossfade always runs between two fully rendered images.
  const eveningHold = visualPhase === "evening" && !decodedBackgrounds[backgrounds.evening];
  const shownPhase: VisualPhase = eveningHold ? "morning" : visualPhase;

  const [adhan, setAdhan] = useState({ visible: false, prayer: "", reciterId: "" });

  useEffect(() => {
    afterFirstPaint(() => initNativeBridge());
    // Location permission belongs to Salah, not app launch or widget sync.
    // Android: tapping an adhan notification shows the player; native audio is
    // already playing, so the player only reflects it.
    void import("@/lib/android-adhan").then((m) =>
      m.registerAndroidAdhanListener(({ prayer, reciterId }) =>
        setAdhan({ visible: true, prayer: prayer || "fajr", reciterId }),
      ),
    );
    const reschedule = () => {
      // Prayer alerts are planned on every app open or resume so nothing
      // depends on the Salah page having been visited.
      void rescheduleAdhanNotifications(getPrayerSettings());
      // Sunnah, Jumu'ah, streak, period and smart adhkar reminders too.
      void import("@/lib/smart-notifications").then((m) => m.rescheduleSmartNotifications());
    };
    afterFirstPaint(reschedule, 3000);
    const onVisible = () => {
      if (document.visibilityState === "visible") reschedule();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    const isAndroid = (window as any).Capacitor?.getPlatform?.() === "android";
    const stopMedia = () => {
      void import("@/lib/recitation-player").then((m) => m.recitationPlayer.pause());
      void import("@/lib/quran-player").then((m) => m.quranPlayer.pause());
    };
    window.addEventListener("adhan:stop-media", stopMedia);
    const unsubscribe = onAdhanPlaying(({ prayer, reciterId }) => {
      const name = prayer || "fajr";
      // Adhan takes priority: stop any adhkar or Quran recitation.
      stopMedia();
      // iPhone silent alert: nothing to continue natively, so play Mishary from zero.
      if (!isAndroid && isSilentReciter(reciterId)) {
        void startSilentFallbackAdhan(name).then((id) => setAdhan({ visible: true, prayer: name, reciterId: id }));
        return;
      }
      setAdhan({ visible: true, prayer: name, reciterId });
    });
    // Cold start: native may start the adhan before this listener exists, so
    // ask the native side directly on launch and whenever the app resumes.
    let cancelled = false;
    const check = async () => {
      const android = await import("@/lib/android-adhan");
      if (android.isAndroidPlatform()) {
        const p = await android.androidGetAdhanProgress().catch(() => null);
        if (cancelled || !p || !p.hasSession) return;
        const prayer = p.prayer || "fajr";
        setAdhan((a) =>
          a.visible ? a : { visible: true, prayer, reciterId: p.reciterId || getReciterForPrayer(prayer) },
        );
        return;
      }
      const s = await isAdhanPlaying().catch(() => null);
      if (cancelled || !s || !(s.playing || s.hasSession)) return;
      if (isSilentReciter(s.reciterId)) {
        const name = s.prayer || "fajr";
        const id = await startSilentFallbackAdhan(name);
        if (!cancelled) setAdhan((a) => (a.visible ? a : { visible: true, prayer: name, reciterId: id }));
        return;
      }
      setAdhan((a) =>
        a.visible ? a : { visible: true, prayer: s.prayer || "fajr", reciterId: s.reciterId || "" },
      );
    };
    const timers = [0, 600, 1500, 3000].map((ms) => window.setTimeout(() => void check(), ms));
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    const onResume = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("resume", onResume);
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("resume", onResume);
      window.removeEventListener("adhan:stop-media", stopMedia);
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (shouldShowUpdateNotice(Date.now(), window.localStorage.getItem(UPDATE_NOTICE_KEY))) {
      setShowWhatsNew(true);
    } else if (shouldAskGiveaway()) {
      window.setTimeout(() => whenNoDialog(() => setShowTeaser(true)), 2500);
    }
  }, []);

  const router = useRouter();

  // Warm the most-used tab pages and the daily Sunnah right after launch so
  // the first tap on Settings, Tasbih or More opens instantly.
  useEffect(() => {
    afterFirstPaint(() => void prefetchSunnah());
    const warm = () => {
      for (const to of ["/app/settings", "/app/quran", "/app/more", "/app/salah", "/app/evening"] as const) {
        void router.preloadRoute({ to }).catch(() => {});
      }
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    // Wait until launch has settled so warming never competes with the first screen.
    window.setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(warm, { timeout: 3000 }) : warm()), 1500);
  }, [router]);

  useEffect(() => {
    rememberMoreDestination(pathname);
  }, [pathname]);

  // Notification taps: opens the right page (and section) for each reminder.
  // Taps can arrive three ways: the standard notification plugin's tap event,
  // a window event the native side dispatches, or a tap the native side saved
  // before the app finished loading (cold start).
  useEffect(() => {
    const openJumuah = () => {
      window.localStorage.setItem("adhkar:open-jumuah", "1");
      window.dispatchEvent(new Event("adhkar:open-jumuah"));
      void router.navigate({ to: "/app/duas" });
    };
    const openSunnah = () => {
      window.localStorage.setItem("adhkar:open-sunnah", "1");
      window.dispatchEvent(new Event("adhkar:open-sunnah"));
      void router.navigate({ to: "/app/more" });
    };
    const SILENT_PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
    const prayerFromTap = (id: number | undefined, detail?: any): string | undefined => {
      const named = [detail?.prayer, detail?.name, detail?.userInfo?.prayer, detail?.extra?.prayer]
        .find((v) => typeof v === "string" && v);
      if (named) return String(named).toLowerCase();
      if (id === undefined) return undefined;
      const isAndroidTap = (window as any).Capacitor?.getPlatform?.() === "android";
      // iPhone's native scheduler numbers prayers Fajr=100 … Isha=104.
      if (!isAndroidTap && id >= 100 && id <= 104) return SILENT_PRAYERS[id - 100];
      return SILENT_PRAYERS.find((p) => PRAYER_NOTIF_IDS[p] === id || PRAYER_NOTIF_IDS[p] + 10 === id);
    };
    // iPhone silent alert tapped: play Mishary's adhan from zero in the app.
    const playSilentTap = (prayer: string | undefined): boolean => {
      if ((window as any).Capacitor?.getPlatform?.() === "android" || !prayer) return false;
      if (!isSilentReciter(getReciterForPrayer(prayer))) return false;
      void router.navigate({ to: "/app/salah" });
      void startSilentFallbackAdhan(prayer).then((rid) => setAdhan({ visible: true, prayer, reciterId: rid }));
      return true;
    };
    const openFromNotification = (id: number | undefined, route: string | undefined, detail?: any) => {
      console.log("[adhan-silent] notification tap", id, route, detail ? JSON.stringify(detail) : "");
      if (playSilentTap(prayerFromTap(id, detail))) return;
      if (id === JUMUAH_NOTIF_ID || id === 889002) return openJumuah();
      if (id === SUNNAH_NOTIF_ID || id === 889001) return openSunnah();
      if (id !== undefined && isSmartAdhkarId(id)) {
        void router.navigate({ to: smartAdhkarKind(id) === "evening" ? "/app/evening" : "/app" });
        return;
      }
      if (id !== undefined && isPeriodNotifId(id)) {
        void router.navigate({ to: "/app/period" });
        return;
      }
      if (id !== undefined && isPrayerNotifId(id)) {
        void router.navigate({ to: "/app/salah" });
        // Full adhan: the notification plays 30s, the rest continues here.
        if (getPrayerSettings().sound === "adhan" && FULL_ADHAN_URL) {
          const a = new Audio(FULL_ADHAN_URL);
          void a.play().catch(() => {});
        }
        return;
      }
      // Unknown id: fall back to the route carried on the notification.
      if (route && route.startsWith("/app")) void router.history.push(route);
    };

    registerNotificationTapHandler(openFromNotification);

    const onNativeTap = (e: Event) => {
      const d = (e as CustomEvent).detail ?? {};
      const id = d.id !== undefined ? Number(d.id) : undefined;
      openFromNotification(Number.isFinite(id) ? id : undefined, typeof d.route === "string" ? d.route : undefined, d);
    };
    window.addEventListener("adhkar:notification-tap", onNativeTap);

    // Cold start: ask the native plugin for a tap it saved before we loaded.
    const plugin = (window as any).Capacitor?.Plugins?.AdhanNotifications;
    if (plugin) {
      Promise.resolve()
        .then(() => plugin.getPendingNotificationTap())
        .then((d: any) => {
          if (!d || (d.id === undefined && !d.route && !d.prayer)) return;
          const id = d.id !== undefined ? Number(d.id) : undefined;
          openFromNotification(Number.isFinite(id) ? id : undefined, typeof d.route === "string" ? d.route : undefined, d);
        })
        .catch(() => {});
    }
    return () => window.removeEventListener("adhkar:notification-tap", onNativeTap);
  }, [router]);

  useLayoutEffect(() => {
    const sync = () => {
      setActivePresetId(getPresetId());
      setActiveVisualPhase(resolveVisualPhase(window.location.pathname));
      const config = readAppearance();
      const page = pageForAppearance(window.location.pathname);
      setPersonalBackgrounds({ morning: cachedPhoto(resolveAppearance(config, 'morning', page).photo) ?? backgroundsForPreset('original').morning,
        evening: cachedPhoto(resolveAppearance(config, 'evening', page).photo) ?? backgroundsForPreset('original').evening });
      setReady(true);
    };
    sync();
    let cancelled = false;
    void loadAppearancePhotos().then(() => { if (!cancelled) sync(); }).catch(() => {});
    window.addEventListener("adhkar:theme-change", sync);
    window.addEventListener("storage", sync);
    window.addEventListener("adhkar:visual-phase-change", sync);
    return () => {
      cancelled = true;
      window.removeEventListener("adhkar:theme-change", sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("adhkar:visual-phase-change", sync);
    };
  }, [pathname]);

  // Lock the viewport while inside /app so .scroll-area handles scrolling.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    html.classList.add("app-mode");
    body.classList.add("app-mode");
    return () => {
      html.classList.remove("app-mode");
      body.classList.remove("app-mode");
    };
  }, []);

  return (
    <div className={`app-shell ${newHome || newHub || newSalah || newMore || newLibrary ? "is-design-v2" : ""} ${design.enabled && quranPlayback.chapter && quranPlayback.started ? "has-design-player" : ""} ${ready ? "is-ready" : ""} ${shownPhase === "evening" ? "is-evening" : ""} ${eveningHold ? "is-evening-hold" : ""} ${isAdhkar ? "is-adhkar" : ""} ${isSettings ? "is-settings" : ""} ${infoPage ? "is-info" : ""} ${design.checked ? "dv-checked" : ""}`}>
      <div
        className="app-background app-background-morning"
        style={{ "--screen-background": `url(${backgrounds.morning})` } as React.CSSProperties}
        aria-hidden="true"
      />
      <div
        className="app-background app-background-evening"
        style={{ "--screen-background": `url(${backgrounds.evening})` } as React.CSSProperties}
        aria-hidden="true"
      />
      <div className="app-content-frame">
        {showSettings && !newHome && !newHub && !newSalah && !newMore && !newLibrary && <SettingsButton />}
        <Outlet />
      </div>
      {design.enabled ? <NewQuranMiniPlayer /> : <QuranMiniPlayer />}
      {design.enabled ? <NewAdhkarMiniPlayer /> : !newHome && <RecitationMiniPlayer />}
      {kid ? <KidModeLock /> : newDock ? <NewDock /> : <BottomNav />}
      {needsOnboarding && <NewOnboarding onDone={() => setNeedsOnboarding(false)} />}
      {design.enabled && <NewLaunch ready={ready} />}
      {design.enabled && ready && !needsOnboarding && <DayMilestoneMoment />}
      <AdhanPlayer
        visible={adhan.visible}
        prayer={adhan.prayer}
        reciterId={adhan.reciterId}
        onClose={() => setAdhan((a) => ({ ...a, visible: false }))}
      />
      <Suspense fallback={null}>
      {showWhatsNew && <WhatsNewDialog open={showWhatsNew} onClose={() => {
        window.localStorage.setItem(UPDATE_NOTICE_KEY, "seen");
        setShowWhatsNew(false);
        // Give the reader a beat to settle on the page before the giveaway
        // offer appears, so the two popups never feel stacked.
        if (shouldAskGiveaway()) window.setTimeout(() => whenNoDialog(() => setShowTeaser(true)), 8000);
      }} />}
      {showGiveaway && <GiveawayDialog open={showGiveaway} celebrate={giveawayGoal} onClose={() => { setShowGiveaway(false); setGiveawayGoal(null); }} />}
      </Suspense>
      {showTeaser && <GiveawayTeaser onChoice={(yes) => { setShowTeaser(false); if (yes) { setGiveawayGoal(null); setShowGiveaway(true); } }} />}
      <AdhanEnabledNotice />
      <RatePrompt />
      <WinnerNotice />
    </div>
  );
}
