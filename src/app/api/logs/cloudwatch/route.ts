import { NextResponse } from "next/server";
import { listCloudWatchEvents } from "@/lib/logs/cloudwatch";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const data = await listCloudWatchEvents({
    groupId: searchParams.get("group") || undefined,
    hours: Number(searchParams.get("hours") || "24") || 24,
    q: searchParams.get("q") || "",
    limit: Number(searchParams.get("limit") || "50") || 50,
    nextToken: searchParams.get("nextToken") || undefined,
  });

  return NextResponse.json(data, {
    status: data.ok ? 200 : 502,
    headers: { "Cache-Control": "no-store" },
  });
}
