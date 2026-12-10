import { Suspense } from "react";
import { LeadsDirectory } from "@/components/leads/leads-directory";
import { SkeletonRows } from "@/components/ui/skeleton";

export const metadata = { title: "Businesses" };

export default function LeadsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <LeadsDirectory />
    </Suspense>
  );
}
