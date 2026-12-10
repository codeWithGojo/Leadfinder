import { Suspense } from "react";
import { BusinessProfile } from "@/components/business/business-profile";
import { SkeletonRows } from "@/components/ui/skeleton";

export const metadata = { title: "Business profile" };

export default function BusinessPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <BusinessProfile />
    </Suspense>
  );
}
