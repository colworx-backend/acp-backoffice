import { NextResponse } from "next/server";
import {
  buildAttentionFromHosts,
  probeAllHosts,
} from "@/lib/health/hosts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const hosts = await probeAllHosts();
  const attention = buildAttentionFromHosts(hosts);
  const checkedAt = new Date().toISOString();

  const sslWarn = hosts.filter((h) => h.sslStatus === "warn").length;
  const sslCritical = hosts.filter((h) => h.sslStatus === "critical").length;
  const down = hosts.filter((h) => !h.reachable).length;

  return NextResponse.json(
    {
      ok: true,
      checkedAt,
      hosts,
      attention,
      summary: {
        hostCount: hosts.length,
        down,
        sslWarn,
        sslCritical,
        attentionCount: attention.length,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
