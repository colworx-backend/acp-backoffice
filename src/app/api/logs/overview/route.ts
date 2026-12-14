import { NextResponse } from "next/server";
import { getLogsSummary } from "@/lib/logs/db-logs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** @deprecated Prefer /api/logs/summary + /api/logs/list */
export async function GET() {
  try {
    const data = await getLogsSummary();
    return NextResponse.json(
      { ...data, crashes: [], curls: [], logins: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
