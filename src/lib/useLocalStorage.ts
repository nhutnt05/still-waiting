// localStorage-backed state for convex-helpers' SessionProvider (its `useStorage` option:
// "localStorage is shared between tabs"), so one visitor keeps one anonymous session across tabs
// and a reload can't double-count a heart.
import { useCallback, useState } from "react";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initialValue : (JSON.parse(raw) as T);
    } catch {
      return initialValue;
    }
  });
  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // private mode / storage full: the session lives for this tab only
      }
    },
    [key],
  );
  return [value, set] as const;
}
