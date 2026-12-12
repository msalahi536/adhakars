/** Base URL for Quran content (Quran.com v4 paths). In the browser it is our /api/qf passthrough, which adds the
 *  Quran Foundation credentials server-side (routes/api/qf.$.ts). During server rendering there is no origin for a
 *  relative URL, so the legacy public API is used there. */
export const QURAN_API = typeof window === "undefined" ? "https://api.quran.com/api/v4" : "/api/qf";
