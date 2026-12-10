"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export interface QueryState<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  refetch: () => Promise<void>;
  setData: (updater: (prev: T | undefined) => T | undefined) => void;
}

/**
 * Tiny fetch-state hook (no extra dependency). Re-runs when `key` changes,
 * ignores stale responses, and optionally polls.
 */
export function useQuery<T>(key: string | null, fn: () => Promise<T>, opts: { pollMs?: number } = {}): QueryState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState<boolean>(key !== null);
  const fnRef = useRef(fn);
  const reqId = useRef(0);

  useEffect(() => {
    fnRef.current = fn;
  });

  const run = useCallback(async (silent = false) => {
    if (key === null) return;
    const id = ++reqId.current;
    if (!silent) setLoading(true);
    try {
      const res = await fnRef.current();
      if (id === reqId.current) {
        setDataState(res);
        setError(null);
      }
    } catch (e) {
      if (id === reqId.current) setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching on key change is the purpose of this hook
    void run();
  }, [run]);

  useEffect(() => {
    if (!opts.pollMs || key === null) return;
    const t = setInterval(() => void run(true), opts.pollMs);
    return () => clearInterval(t);
  }, [opts.pollMs, key, run]);

  const setData = useCallback((u: (prev: T | undefined) => T | undefined) => setDataState(u), []);
  return { data, error, loading, refetch: () => run(), setData };
}
