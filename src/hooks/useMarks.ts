"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseMarks } from "@/lib/hamburg";
import type { Marks } from "@/lib/hamburg";

const KEY = "hh-merkliste";
const listeners = new Set<() => void>();
// Used when the browser blocks storage; the list then lasts for this visit.
let fallback: string | null = null;

function read(): string | null {
  try {
    return window.localStorage.getItem(KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

// Saved places live only in this browser.
export function useMarks() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const marks = useMemo(() => parseMarks(raw), [raw]);
  const update = useCallback((change: (marks: Marks) => Marks) => {
    const next = JSON.stringify(change(parseMarks(read())));
    try {
      window.localStorage.setItem(KEY, next);
      fallback = null;
    } catch {
      fallback = next;
    }
    listeners.forEach((l) => l());
  }, []);
  return { marks, update };
}
