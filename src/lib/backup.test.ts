import { expect, test } from "bun:test";
import { collect, isBackedUpKey, restorePlan } from "./backup-rules";

function store(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

test("only progress keys are backed up, never period, fasting, zakat, location or caches", () => {
  for (const k of ["hifz_state_v1", "lifetimeDhikr", "adhkar:morning:2026-12-01", "adhkar:salah_fajr:2026-12-01", "tafsir:note:2:255", "arabic_state_v2"]) expect(isBackedUpKey(k)).toBe(true);
  for (const k of ["period:cycles", "adhkar:fasting:v1", "zakat_v1", "adhkar:prayer-settings", "qibla-pos-cache", "adhkar:prayer-cache:v3:2026-12-01", "sb-xyz-auth-token", "husn:backup:device"]) expect(isBackedUpKey(k)).toBe(false);
});

test("collect takes a snapshot of the allowed keys", () => {
  const s = store({ hifz_state_v1: "{}", "period:cycles": "[]", lifetimeDhikr: '{"total":3}' });
  expect(collect(s, 5)).toEqual({ v: 1, at: 5, data: { hifz_state_v1: "{}", lifetimeDhikr: '{"total":3}' } });
});

test("a new phone gets everything from the backup", () => {
  const remote = { v: 1 as const, at: 1, data: { hifz_state_v1: '{"pages":{"1":{}}}', "adhkar:morning:2026-12-01": '{"a":1}' } };
  expect(restorePlan(store(), remote)).toEqual(remote.data);
});

test("the device wins, except totals that are further along in the backup", () => {
  const local = store({ "husn:name": "Moe", lifetimeDhikr: '{"total":10}', hifz_state_v1: '{"pages":{"1":{}}}' });
  const remote = { v: 1 as const, at: 1, data: { "husn:name": "Old", lifetimeDhikr: '{"total":500}', hifz_state_v1: '{"pages":{"1":{},"2":{}}}', "period:cycles": "[]" } };
  expect(restorePlan(local, remote)).toEqual({ lifetimeDhikr: '{"total":500}', hifz_state_v1: '{"pages":{"1":{},"2":{}}}' });
});
