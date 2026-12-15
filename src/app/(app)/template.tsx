import type { ReactNode } from "react";

/**
 * Route transition: quick lift + fade done in CSS. A JS-driven initial
 * opacity:0 would keep server-rendered content invisible until hydration
 * (the blank dashboard after /demo); a CSS animation plays immediately.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
