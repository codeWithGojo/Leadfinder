"use client";
import { ErrorState } from "@/components/ui/states";
import { Card } from "@/components/ui/card";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="mx-auto max-w-xl">
      <ErrorState error={error} onRetry={reset} />
    </Card>
  );
}
