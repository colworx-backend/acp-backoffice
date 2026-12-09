import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Auth disabled for now — open local/demo access. Re-enable later for Tailscale deploy. */
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
