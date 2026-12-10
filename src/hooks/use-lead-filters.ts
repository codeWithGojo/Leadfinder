"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { LeadFilters } from "@/types";

export const DEFAULT_FILTERS: LeadFilters = {
  q: "", jobId: "", country: "", city: "", category: "", websiteStatus: "", minOpportunity: 0, minPresence: 0, confidence: "", leadStatus: "", sort: "opportunity", dir: "desc", page: 1, pageSize: 12,
};

/** Lead filters live in the URL so views are shareable and survive reloads. */
export function useLeadFilters() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();

  const filters = useMemo<LeadFilters>(() => {
    const n = (k: string, d: number) => (sp.get(k) ? Number(sp.get(k)) || d : d);
    return {
      ...DEFAULT_FILTERS,
      q: sp.get("q") ?? "",
      jobId: sp.get("job") ?? "",
      country: sp.get("country") ?? "",
      city: sp.get("city") ?? "",
      category: sp.get("category") ?? "",
      websiteStatus: (sp.get("status") ?? "") as LeadFilters["websiteStatus"],
      minOpportunity: n("minOpportunity", 0),
      minPresence: n("minPresence", 0),
      confidence: (sp.get("confidence") ?? "") as LeadFilters["confidence"],
      leadStatus: (sp.get("pipeline") ?? "") as LeadFilters["leadStatus"],
      sort: (sp.get("sort") ?? "opportunity") as LeadFilters["sort"],
      dir: (sp.get("dir") ?? "desc") as LeadFilters["dir"],
      page: n("page", 1),
    };
  }, [sp]);

  const update = useCallback(
    (patch: Partial<LeadFilters>) => {
      const next = { ...filters, ...patch, page: patch.page ?? 1 };
      const map: Record<string, string | number> = {
        q: next.q, job: next.jobId, country: next.country, city: next.city, category: next.category, status: next.websiteStatus,
        minOpportunity: next.minOpportunity, minPresence: next.minPresence, confidence: next.confidence, pipeline: next.leadStatus,
        sort: next.sort === "opportunity" ? "" : next.sort, dir: next.dir === "desc" ? "" : next.dir, page: next.page === 1 ? "" : next.page,
      };
      const qs = new URLSearchParams();
      Object.entries(map).forEach(([k, v]) => v && qs.set(k, String(v)));
      router.replace(`${path}${qs.size ? `?${qs}` : ""}`, { scroll: false });
    },
    [filters, path, router],
  );

  return { filters, update, reset: () => router.replace(path, { scroll: false }) };
}
