"use client";
import { forwardRef, type ButtonHTMLAttributes, type PointerEvent } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-lime text-lime-ink hover:bg-[#d2f784] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_8px_24px_-12px_rgb(198_243_107/0.6)]",
  secondary: "bg-elev-2 text-fg border border-line-strong hover:bg-[#232829]",
  outline: "border border-line-strong text-fg hover:border-white/25 hover:bg-white/[0.03]",
  ghost: "text-muted hover:text-fg hover:bg-white/[0.05]",
  danger: "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-[10px]",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-5 text-[15px] gap-2 rounded-[14px]",
  icon: "h-9 w-9 rounded-xl",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** subtle magnetic pull toward the cursor */
  magnetic?: boolean;
}

/**
 * Premium button: press-depth, shine sweep on hover (primary), optional magnetic pull,
 * loading state that keeps width stable.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "secondary", size = "md", loading, magnetic, disabled, children, onPointerMove, onPointerLeave, ...rest },
  ref,
) {
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (magnetic && e.pointerType !== "touch") {
      const r = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.18;
      const y = (e.clientY - r.top - r.height / 2) * 0.25;
      e.currentTarget.style.transform = `translate(${x}px, ${y}px)`;
    }
    onPointerMove?.(e);
  };
  const leave = (e: PointerEvent<HTMLButtonElement>) => {
    if (magnetic) e.currentTarget.style.transform = "";
    onPointerLeave?.(e);
  };
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      onPointerMove={move}
      onPointerLeave={leave}
      className={cn(
        "group/btn relative inline-flex select-none items-center justify-center overflow-hidden whitespace-nowrap font-medium",
        "transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-out active:scale-[0.97]",
        "disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {variant === "primary" && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent opacity-0 transition-none group-hover/btn:left-[130%] group-hover/btn:opacity-100 group-hover/btn:transition-[left,opacity] group-hover/btn:duration-700"
        />
      )}
      {loading && <Loader2 className="absolute h-4 w-4 animate-spin" />}
      <span className={cn("relative inline-flex items-center gap-[inherit]", loading && "invisible")}>{children}</span>
    </button>
  );
});
