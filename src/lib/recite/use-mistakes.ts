import { useMemo, useSyncExternalStore } from "react";
import { emptyLogSnapshot, groupMistakes, loadMistakes, mistakeTotal, subscribeMistakes } from "./mistake-log";

/** Live mistake history for screens: the raw log, surah groups and the badge count. */
export function useMistakes() {
  const log = useSyncExternalStore(subscribeMistakes, loadMistakes, emptyLogSnapshot);
  return useMemo(() => ({ log, groups: groupMistakes(log), total: mistakeTotal(log) }), [log]);
}
