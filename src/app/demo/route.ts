import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE } from "@/lib/demo";

/** Starts a demo session: sets a non-secret flag cookie and opens the dashboard with sample data. */
export function GET(request: NextRequest) {
  const to = request.nextUrl.clone();
  to.pathname = "/dashboard";
  to.search = "";
  const res = NextResponse.redirect(to);
  res.cookies.set(DEMO_COOKIE, "1", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
  return res;
}
