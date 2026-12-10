import { ImageResponse } from "next/og";
import { SITE } from "@/config/site";

export const alt = `${SITE.name}: ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#08090a", color: "#eceeea", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: "#c6f36b", display: "flex", alignItems: "center", justifyContent: "center", color: "#0c1006", fontSize: 34, fontWeight: 700 }}>L</div>
          <div style={{ fontSize: 34, fontWeight: 600 }}>{SITE.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Find businesses that need you.</div>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, color: "#a3a8a1" }}>With the evidence to prove it.</div>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 26, color: "#c6f36b" }}>Verified web presence · Measured audits · WhatsApp-first pitches</div>
      </div>
    ),
    size,
  );
}
