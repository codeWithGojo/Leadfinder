import { Suspense } from "react";
import { PitchGenerator } from "@/components/pitches/pitch-generator";
import { SkeletonRows } from "@/components/ui/skeleton";

export const metadata = { title: "Pitch generator" };

export default function PitchesPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={6} />}>
      <PitchGenerator />
    </Suspense>
  );
}
