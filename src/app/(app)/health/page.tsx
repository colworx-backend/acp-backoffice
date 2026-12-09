"use client";

import { useCallback, useEffect, useState } from "react";
import { KpiCard } from "@/components/ui/kpi-card";
import { acplusUiClasses } from "@/lib/design-system";
import { onBackofficeRefresh } from "@/lib/refresh";
import { cn } from "@/lib/utils";

type HostRow = {
  host: string;
  platform: string;
  reachable: boolean;
  latencyMs: number | null;
  sslExpiresAt: string | null;
  sslDaysLeft: number | null;
  sslStatus: "ok" | "warn" | "critical" | "unknown";
  error?: string;
  checkedAt: string;
};

type AttentionItem = {
  severity: "critical" | "warn";
  title: string;
  detail: string;
  owner: string;
};

type HealthResponse = {
  ok: boolean;
  checkedAt: string;
  hosts: HostRow[];
  attention: AttentionItem[];
  summary: {
    hostCount: number;
    down: number;
    sslWarn: number;
    sslCritical: number;
    attentionCount: number;
  };
};

function statusTone(row: HostRow) {
  if (!row.reachable) return "bg-red-100 text-red-700";
  if (row.sslStatus === "critical") return "bg-red-100 text-red-700";
  if (row.sslStatus === "warn") return "bg-amber-100 text-amber-800";
  return "bg-emerald-100 text-emerald-800";
}

function statusLabel(row: HostRow) {
  if (!row.reachable) return "Down";
  if (row.sslStatus === "critical") return "SSL critical";
  if (row.sslStatus === "warn") return "SSL warn";
  return "Up";
}

export default function HealthPage() {
  const [data, setData] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/health/hosts", { cache: "no-store" });
      const json = (await res.json()) as HealthResponse;
      if (!res.ok || !json.ok) throw new Error("Health probe failed.");
      setData(json);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Probe failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return onBackofficeRefresh(() => {
      void load();
    });
  }, [load]);

  const summary = data?.summary;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)] md:flex-row md:items-center md:justify-between md:p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-acplus-teal">
            Live probes
          </p>
          <p className="mt-1 text-sm text-slate-500">
            TLS reachability + SSL days left — only when this page opens or you
            hit Refresh (no background jobs).
          </p>
          {data?.checkedAt ? (
            <p className="mt-1 text-[11px] text-slate-400">
              Last check · {new Date(data.checkedAt).toLocaleString()}
              {loading ? " · probing…" : ""}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className={cn(
            acplusUiClasses.primaryButton,
            "h-10 px-5 text-xs font-semibold",
          )}
        >
          {loading ? "Probing…" : "Probe now"}
        </button>
      </section>

      {error ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {error}
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Attention items"
          value={summary ? String(summary.attentionCount) : "—"}
          footer="From live probes"
          tone="critical"
        />
        <KpiCard
          title="Hosts tracked"
          value={summary ? String(summary.hostCount) : "—"}
          footer="ACPlus estate"
          tone="ok"
        />
        <KpiCard
          title="Down"
          value={summary ? String(summary.down) : "—"}
          footer="Unreachable"
          tone={summary && summary.down > 0 ? "critical" : "default"}
        />
        <KpiCard
          title="SSL warn / critical"
          value={
            summary
              ? `${summary.sslWarn} / ${summary.sslCritical}`
              : "—"
          }
          footer="Days-left thresholds"
          tone="warn"
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)]">
        <div className={cn(acplusUiClasses.cardHeader, "px-5 py-4")}>
          <h3 className={acplusUiClasses.sectionTitle}>Attention / focus queue</h3>
          <p className="mt-1 text-sm text-slate-500">
            Auto-built from host probes. PCC / MatrixCare / Lambdas next.
          </p>
        </div>
        {!data?.attention?.length ? (
          <p className="px-5 py-8 text-sm text-slate-500">
            {loading
              ? "Running probes…"
              : "No probe-based attention items right now."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.attention.map((item) => (
              <li key={item.title} className="px-5 py-4">
                <p className="text-sm font-semibold text-acplus-heading">
                  {item.title}
                </p>
                <p className="mt-1 text-sm text-slate-500">{item.detail}</p>
                <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-acplus-teal">
                  {item.severity} · {item.owner}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)]">
        <div className={cn(acplusUiClasses.cardHeader, "px-5 py-4")}>
          <h3 className={acplusUiClasses.sectionTitle}>Domain & SSL board</h3>
          <p className="mt-1 text-sm text-slate-500">
            Controlled from this web app on demand.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Host</th>
                <th className="px-5 py-3 font-semibold">Platform</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Latency</th>
                <th className="px-5 py-3 font-semibold">SSL days left</th>
              </tr>
            </thead>
            <tbody>
              {(data?.hosts || []).map((row) => (
                <tr
                  key={row.host}
                  className="border-b border-slate-100 transition hover:bg-acplus-page/80 last:border-0"
                >
                  <td className="px-5 py-3.5 font-medium text-acplus-heading">
                    {row.host}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{row.platform}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
                        statusTone(row),
                      )}
                    >
                      {statusLabel(row)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {row.latencyMs != null ? `${row.latencyMs} ms` : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {row.sslDaysLeft != null ? row.sslDaysLeft : "—"}
                  </td>
                </tr>
              ))}
              {!data?.hosts?.length && !loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-sm text-slate-500"
                  >
                    No probe results yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-acplus-teal">
            PointClickCare
          </p>
          <h3 className={cn(acplusUiClasses.sectionTitle, "mt-1")}>
            PCC in / out
          </h3>
          <p className="mt-2 text-sm text-slate-500">
            Next in this same app: SSO/token windows, failures, webhook hosts —
            on refresh only.
          </p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-acplus-teal">
            MatrixCare
          </p>
          <h3 className={cn(acplusUiClasses.sectionTitle, "mt-1")}>
            MatrixCare in / out
          </h3>
          <p className="mt-2 text-sm text-slate-500">
            Same depth as PCC, controlled from Backoffice UI.
          </p>
        </section>
      </div>
    </div>
  );
}
