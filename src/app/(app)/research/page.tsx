import { Suspense } from "react";
import { ResearchWorkspace } from "@/components/research/research-workspace";
import { SkeletonRows } from "@/components/ui/skeleton";

export const metadata = { title: "AI Research" };

export default function ResearchPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={6} />}>
      <ResearchWorkspace />
    </Suspense>
  );
}
