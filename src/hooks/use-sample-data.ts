"use client";
import { useSyncExternalStore } from "react";
import { env } from "@/lib/env";
import { isSampleData } from "@/lib/demo";

const noop = () => () => {};
/** Whether the UI is showing fictional sample data. Server snapshot follows the build-time mode. */
export function useSampleData(): boolean {
  return useSyncExternalStore(noop, isSampleData, () => env.dataMode === "demo");
}
