// Compass + location helpers shared by the Qibla finder.
// Everything is defensive: web, iOS Safari, and the Capacitor native wrapper
// all behave differently, so each call is guarded and time limited.

type DeviceOrientationEventStatic = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};
type DeviceMotionEventStatic = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

export type PermResult = "granted" | "denied" | "unsupported";

/**
 * True when this device (iOS Safari) requires a real user gesture before
 * motion/orientation access can be requested. Everywhere else we can start
 * the compass automatically as soon as the page opens.
 */
/** The app's own compass (iOS, CoreLocation heading): no motion prompt and no tap needed, so the Qibla
 *  compass comes up on its own. Present only in app builds that ship NativeCompassPlugin.swift. */
type NativeCompassPlugin = {
  start(): Promise<void>;
  stop(): Promise<void>;
  addListener(event: "heading", cb: (e: { heading: number; accuracy?: number; beta?: number; gamma?: number }) => void): Promise<{ remove: () => Promise<void> }>;
};
export function nativeCompass(): NativeCompassPlugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: { isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> } }).Capacitor;
  try {
    return cap?.isPluginAvailable?.("NativeCompass") ? (cap.Plugins?.NativeCompass as NativeCompassPlugin) ?? null : null;
  } catch {
    return null;
  }
}

export function needsGesturePermission(): boolean {
  if (nativeCompass()) return false;
  if (typeof window === "undefined" || typeof DeviceOrientationEvent === "undefined") return false;
  const DOE = DeviceOrientationEvent as unknown as { requestPermission?: unknown };
  return typeof DOE.requestPermission === "function";
}

const PERM_OK_KEY = "qibla-perm-granted";

export function hasStoredPermission(): boolean {
  try {
    return localStorage.getItem(PERM_OK_KEY) === "1";
  } catch {
    return false;
  }
}

export function storePermissionGranted() {
  try {
    localStorage.setItem(PERM_OK_KEY, "1");
  } catch {
    // ignore
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let done = false;
    const t = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(fallback);
      }
    }, ms);
    p.then(
      (v) => {
        if (!done) {
          done = true;
          clearTimeout(t);
          resolve(v);
        }
      },
      () => {
        if (!done) {
          done = true;
          clearTimeout(t);
          resolve(fallback);
        }
      },
    );
  });
}

export function isNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  try {
    return cap?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/**
 * Ask iOS for motion + orientation access. Must be called directly from a user
 * gesture. On platforms without the prompt this resolves "granted" when the
 * orientation API exists at all.
 */
export async function requestOrientationPermission(): Promise<PermResult> {
  if (nativeCompass()) return "granted";
  if (typeof window === "undefined" || typeof DeviceOrientationEvent === "undefined") {
    return "unsupported";
  }
  const DOE = DeviceOrientationEvent as DeviceOrientationEventStatic;
  const DME =
    typeof DeviceMotionEvent !== "undefined"
      ? (DeviceMotionEvent as DeviceMotionEventStatic)
      : undefined;

  if (typeof DOE.requestPermission === "function") {
    const r = await withTimeout<PermResult>(
      DOE.requestPermission().then((v) => (v === "granted" ? "granted" : "denied")),
      12000,
      "denied",
    );
    return r;
  }
  if (DME && typeof DME.requestPermission === "function") {
    return withTimeout<PermResult>(
      DME.requestPermission().then((v) => (v === "granted" ? "granted" : "denied")),
      12000,
      "denied",
    );
  }
  return "granted";
}

export type Coords = { lat: number; lng: number };

export type PositionResult =
  | { ok: true; coords: Coords; source: "fresh" | "cached"; at: number }
  | { ok: false; error: string };

async function logLocationPermissionStatus(): Promise<void> {
  try {
    if (!("permissions" in navigator)) {
      console.log("[Location] Permission status:", "prompt-or-unavailable");
      return;
    }
    const permission = await navigator.permissions.query({ name: "geolocation" });
    console.log("[Location] Permission status:", permission.state);
  } catch {
    console.log("[Location] Permission status:", "unknown");
  }
}

async function webPosition(coarse = false): Promise<PositionResult> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    console.log("[Location] Permission status:", "unsupported");
    return Promise.resolve({ ok: false, error: "Location is not supported on this device." });
  }
  await logLocationPermissionStatus();
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({
          ok: false,
          error: "Location timed out. Check that location access is allowed, then try again.",
        });
      }
    }, 18000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        console.log("[Location] Permission status:", "granted");
        console.log("[Location] Got coordinates:", coords.lat, coords.lng);
        resolve({ ok: true, coords, source: "fresh", at: Date.now() });
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        console.log("[Location] Permission status:", err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
        resolve({
          ok: false,
          error:
            err.code === err.PERMISSION_DENIED
              ? "Location permission denied. Allow location access for this app, then try again."
              : `Could not get your location. ${err.message}`,
        });
      },
      coarse ? { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 } : { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}

const POS_CACHE_KEY = "qibla-pos-cache";
const POS_CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 14; // 14 days

export function getCachedPosition(): (Coords & { at: number }) | null {
  try {
    const raw = localStorage.getItem(POS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { lat: number; lng: number; at: number };
    if (typeof parsed.lat !== "number" || typeof parsed.lng !== "number") return null;
    if (Date.now() - parsed.at > POS_CACHE_MAX_AGE) return null;
    return { lat: parsed.lat, lng: parsed.lng, at: parsed.at };
  } catch {
    return null;
  }
}

function cachePosition(coords: Coords) {
  try {
    localStorage.setItem(POS_CACHE_KEY, JSON.stringify({ ...coords, at: Date.now() }));
  } catch {
    // ignore
  }
}

/**
 * Get a position once. A recent cached fix is reused so the browser does not
 * prompt for location on every visit. Inside the native wrapper we try the
 * native plugin first, falling back to the web geolocation API.
 */
/** `coarse`: city-level is enough (prayer times), so take a quick network fix instead of waiting for GPS. */
export async function getPosition(opts?: { force?: boolean; coarse?: boolean }): Promise<PositionResult> {
  const coarse = !!opts?.coarse;
  if (!opts?.force) {
    const cached = getCachedPosition();
    if (cached) return { ok: true, coords: cached, source: "cached", at: cached.at };
  }

  const platform = typeof window !== "undefined" ? (window as any).Capacitor?.getPlatform?.() : undefined;
  // Android's WebView forwards navigator.geolocation to the native permission
  // prompt, and using this single path avoids plugin/manifest drift.
  if (platform === "android") {
    const android = await webPosition(coarse);
    if (android.ok) cachePosition(android.coords);
    return android.ok ? { ...android, source: "fresh", at: Date.now() } : android;
  }

  if (isNative()) {
    try {
      const { Geolocation } = await import("@capacitor/geolocation");
      try {
        const perm = await Geolocation.requestPermissions();
        if (perm.location === "denied" && perm.coarseLocation === "denied") {
          return {
            ok: false,
            error:
              "Location permission denied. Enable location for this app in your device settings.",
          };
        }
      } catch {
        // requestPermissions may be unimplemented; continue and let the read decide
      }
      const pos = await Geolocation.getCurrentPosition(coarse
        ? { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 }
        : { enableHighAccuracy: true, timeout: 15000 });
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      console.log("[Location] Permission status:", "granted");
      console.log("[Location] Got coordinates:", coords.lat, coords.lng);
      cachePosition(coords);
      return { ok: true, coords, source: "fresh", at: Date.now() };
    } catch {
      // Plugin missing or unimplemented in this native build: use the web API.
      const fallback = await webPosition(coarse);
      if (fallback.ok) cachePosition(fallback.coords);
      return fallback.ok
        ? { ok: true, coords: fallback.coords, source: "fresh", at: Date.now() }
        : fallback;
    }
  }

  const web = await webPosition(coarse);
  if (web.ok) cachePosition(web.coords);
  return web.ok ? { ok: true, coords: web.coords, source: "fresh", at: Date.now() } : web;
}


/**
 * Continuously watch the device position. Every GPS update is pushed to
 * `onUpdate` so the Qibla bearing and distance always reflect where the user
 * actually is — no cached fixes, no manual refresh. Returns an unsubscribe.
 */
export function watchPosition(
  onUpdate: (coords: Coords) => void,
  onError?: (msg: string) => void,
): () => void {
  let cancelled = false;
  let cleanup: (() => void) | null = null;

  const startWeb = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        cachePosition(coords);
        onUpdate(coords);
      },
      (err) =>
        onError?.(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Allow location access for this app."
            : err.message,
        ),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    cleanup = () => navigator.geolocation.clearWatch(id);
  };

  if (isNative()) {
    void (async () => {
      try {
        const { Geolocation } = await import("@capacitor/geolocation");
        const id = await Geolocation.watchPosition({ enableHighAccuracy: true }, (pos, err) => {
          if (pos) {
            const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            cachePosition(coords);
            onUpdate(coords);
          } else if (err) {
            onError?.(err.message ?? "Location error");
          }
        });
        if (cancelled) await Geolocation.clearWatch({ id });
        else cleanup = () => void Geolocation.clearWatch({ id });
      } catch {
        // Plugin missing in this build: use the web API.
        startWeb();
      }
    })();
  } else {
    startWeb();
  }

  return () => {
    cancelled = true;
    cleanup?.();
  };
}


export function normalizeHeading(h: number) {
  return ((h % 360) + 360) % 360;
}

export type Reading = {
  heading: number | null;
  absolute: boolean;
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
};

export function readOrientation(e: DeviceOrientationEvent): Reading {
  const anyE = e as DeviceOrientationEvent & { webkitCompassHeading?: number };
  let heading: number | null = null;
  let absolute = e.absolute === true;
  if (typeof anyE.webkitCompassHeading === "number" && anyE.webkitCompassHeading >= 0) {
    heading = normalizeHeading(anyE.webkitCompassHeading);
    absolute = true;
  } else if (typeof e.alpha === "number") {
    const so =
      typeof window !== "undefined" ? ((window.screen?.orientation?.angle ?? 0) as number) : 0;
    heading = normalizeHeading(360 - e.alpha + so);
  }
  return {
    heading,
    absolute,
    alpha: typeof e.alpha === "number" ? e.alpha : null,
    beta: typeof e.beta === "number" ? e.beta : null,
    gamma: typeof e.gamma === "number" ? e.gamma : null,
  };
}

/**
 * Subscribe to orientation events. Both `deviceorientationabsolute` and
 * `deviceorientation` are attached, but only ONE source is ever used: the
 * absolute event wins as soon as it fires. Mixing the two makes the heading
 * flip between two different reference frames, which looks like a compass
 * spinning a full turn or two arrows fighting each other.
 */
export function subscribeOrientation(cb: (r: Reading, raw: DeviceOrientationEvent | null) => void) {
  if (typeof window === "undefined") return () => {};
  const native = nativeCompass();
  if (native) {
    let handle: { remove: () => Promise<void> } | null = null, closed = false;
    void native.addListener("heading", e => {
      if (typeof e.heading === "number" && e.heading >= 0) cb({ heading: normalizeHeading(e.heading), absolute: true, alpha: null, beta: e.beta ?? null, gamma: e.gamma ?? null }, null);
    }).then(h => { if (closed) void h.remove(); else handle = h; });
    void native.start().catch(() => {});
    return () => { closed = true; void handle?.remove(); void native.stop().catch(() => {}); };
  }
  let source: "absolute" | "plain" | null = null;

  const make = (kind: "absolute" | "plain") => (e: Event) => {
    if (source === null) source = kind;
    // Once an absolute feed exists, ignore the relative one entirely.
    if (kind !== source) {
      if (kind === "absolute") source = "absolute";
      else return;
    }
    const doe = e as DeviceOrientationEvent;
    cb(readOrientation(doe), doe);
  };

  const absHandler = make("absolute");
  const plainHandler = make("plain");
  window.addEventListener("deviceorientationabsolute", absHandler, true);
  window.addEventListener("deviceorientation", plainHandler, true);
  return () => {
    window.removeEventListener("deviceorientationabsolute", absHandler, true);
    window.removeEventListener("deviceorientation", plainHandler, true);
  };

}
