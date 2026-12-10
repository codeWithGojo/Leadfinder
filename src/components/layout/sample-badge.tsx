"use client";
import { useSampleData } from "@/hooks/use-sample-data";
import { SampleTag } from "@/components/ui/sample-tag";

/** Shown next to every app page title while the data is fictional. */
export function SampleBadge() {
  return useSampleData() ? <SampleTag className="align-middle" /> : null;
}
