import { NextResponse } from "next/server";
import { getLogsList, type LogType } from "@/lib/logs/db-logs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TYPES = new Set<LogType>(["crashes", "curls", "logins"]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const typeRaw = (searchParams.get("type") || "crashes") as LogType;
    if (!TYPES.has(typeRaw)) {
      return NextResponse.json(
        { ok: false, error: "type must be crashes|curls|logins" },
        { status: 400 },
      );
    }
    const page = Number(searchParams.get("page") || "1");
    const pageSize = Number(searchParams.get("pageSize") || "25");
    const daysRaw = searchParams.get("days") || "7";
    const days = daysRaw === "all" ? ("all" as const) : Number(daysRaw) || 7;
    const httpRaw = searchParams.get("http") || "all";
    const http =
      httpRaw === "ok" || httpRaw === "error" ? httpRaw : ("all" as const);

    const data = await getLogsList({
      type: typeRaw,
      page,
      pageSize,
      q: searchParams.get("q") || "",
      days,
      http,
      screen: searchParams.get("screen") || "",
      device: searchParams.get("device") || "",
    });

    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        ok: false,
        error: message,
        rows: [],
        total: 0,
        totalPages: 1,
        page: 1,
        pageSize: 25,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
