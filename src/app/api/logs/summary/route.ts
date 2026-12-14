import { NextResponse } from "next/server";
import { getLogsSummary } from "@/lib/logs/db-logs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const data = await getLogsSummary();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        ok: false,
        error: message,
        fetchedAt: new Date().toISOString(),
        summary: { crashes: null, curlErrors: null, logins24h: null },
        warnings: [message],
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
