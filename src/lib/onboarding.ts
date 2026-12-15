"use client";
import { useSyncExternalStore } from "react";

/** First-run checklist progress, kept in this browser only. */
export type OnboardingStep = "research" | "evidence" | "pipeline" | "pitch";
type State = Partial<Record<OnboardingStep | "dismissed", true>>;

const KEY = "ll.onboarding.v1";
const listeners = new Set<() => void>();
let cache: State | null = null;
const EMPTY: State = {};

function read(): State {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "{}") as State;
  } catch {
    cache = {};
  }
  return cache;
}

function write(next: State) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: progress lasts for this page only */
  }
  listeners.forEach((l) => l());
}

export function markOnboarding(step: OnboardingStep | "dismissed", value = true) {
  const cur = read();
  if (Boolean(cur[step]) === value) return;
  const next = { ...cur };
  if (value) next[step] = true;
  else delete next[step];
  write(next);
}

export function useOnboarding(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => EMPTY,
  );
}
