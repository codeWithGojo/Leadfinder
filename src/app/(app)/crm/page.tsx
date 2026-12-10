import { Suspense } from "react";
import { CrmView } from "@/components/crm/crm-view";
import { SkeletonRows } from "@/components/ui/skeleton";

export const metadata = { title: "Saved leads" };

export default function CrmPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <CrmView />
    </Suspense>
  );
}
