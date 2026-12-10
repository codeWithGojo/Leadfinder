export function Logo({ withText = true }: { withText?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid h-8 w-8 place-items-center rounded-[10px] bg-lime text-lime-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_6px_20px_-8px_rgb(198_243_107/0.7)]">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
          <path d="m9.5 10 1.8 1.8L15 8.2" />
        </svg>
      </span>
      {withText && (
        <span className="text-[15px] font-semibold tracking-tight">
          LocalLead<span className="ml-1 font-normal text-muted">AI</span>
        </span>
      )}
    </span>
  );
}
