import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="tabular text-7xl font-semibold tracking-[-0.05em] text-white/10">404</p>
        <h1 className="mt-2 text-xl font-medium">Page not found</h1>
        <p className="mt-1 text-sm text-muted">The page you&apos;re looking for doesn&apos;t exist.</p>
        <Link href="/dashboard" className="mt-6 inline-flex h-10 items-center rounded-xl bg-lime px-4 text-sm font-medium text-lime-ink">Back to dashboard</Link>
      </div>
    </main>
  );
}
