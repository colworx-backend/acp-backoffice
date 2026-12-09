import { NextRequest, NextResponse } from "next/server";
import {
  fetchActivityOverview,
  type ActivityPlatform,
} from "@/lib/activity/overview";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PLATFORMS = new Set<ActivityPlatform>([
  "all",
  "cms",
  "facility",
  "acplus",
  "ata",
]);

export async function GET(request: NextRequest) {
  const raw = String(request.nextUrl.searchParams.get("platform") || "all");
  const platform = (PLATFORMS.has(raw as ActivityPlatform)
    ? raw
    : "all") as ActivityPlatform;
  const daysRaw = String(request.nextUrl.searchParams.get("days") || "1");
  // "all" or 0 => all-time
  const days =
    daysRaw === "all" || daysRaw === "0" ? 0 : Number(daysRaw || 1);

  const overview = await fetchActivityOverview(platform, days);
  return NextResponse.json(
    { ok: true, ...overview },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
