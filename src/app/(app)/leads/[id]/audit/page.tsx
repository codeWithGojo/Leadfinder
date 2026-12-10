import { Suspense } from "react";
import { AuditReport } from "@/components/audit/audit-report";
import { SkeletonRows } from "@/components/ui/skeleton";

export const metadata = { title: "Website audit" };

export default function AuditPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <AuditReport />
    </Suspense>
  );
}
