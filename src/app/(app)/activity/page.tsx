"use client";

import { useCallback, useEffect, useState } from "react";
import { KpiCard } from "@/components/ui/kpi-card";
import { acplusUiClasses } from "@/lib/design-system";
import { onBackofficeRefresh } from "@/lib/refresh";
import { cn } from "@/lib/utils";

type Platform = "all" | "cms" | "facility" | "acplus" | "ata";

type OverviewResponse = {
  ok: boolean;
  platform: Platform;
  scale: {
    facilities: number | null;
    patients: number | null;
    users: number | null;
    corporates: number | null;
    aras: number | null;
    sessions: number | null;
  };
  reliability: { note: string };
  integrations: {
    pccIn: { inRange: number | null; allTime: number | null; latest: string | null };
    pccOut: { inRange: number | null; allTime: number | null; latest: string | null };
    matrixIn: { inRange: number | null; allTime: number | null; latest: string | null };
    matrixOut: { inRange: number | null; allTime: number | null; latest: string | null };
    pccTokenAgeHours: number | null;
    note: string;
  };
  source: string;
  db?: { host: string; database: string; user: string };
  warning?: string;
  fetchedAt: string;
};

const RANGES = [
  { id: "1", label: "Last 24 hours" },
  { id: "2", label: "Last 2 days" },
  { id: "4", label: "Last 4 days" },
  { id: "7", label: "Last week" },
  { id: "all", label: "All time" },
  { id: "custom", label: "Custom date" },
] as const;

const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "all", label: "All ACPlus" },
  { id: "cms", label: "CMS / Admin" },
  { id: "facility", label: "Facility Portal" },
  { id: "acplus", label: "ACPlus app" },
  { id: "ata", label: "ATA" },
];

function fmt(value: number | null | undefined) {
  if (value == null) return "—";
  return value.toLocaleString();
}

function integrationFooter(bucket?: {
  allTime: number | null;
  latest: string | null;
}) {
  if (!bucket) return "—";
  const all =
    bucket.allTime == null ? "all-time —" : `all-time ${bucket.allTime.toLocaleString()}`;
  const last = bucket.latest
    ? `last ${new Date(bucket.latest).toLocaleDateString()}`
    : "no rows";
  return `${all} · ${last}`;
}

export default function ActivityPage() {
  const [rangeId, setRangeId] = useState("1");
  const [platform, setPlatform] = useState<Platform>("all");
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const days =
        rangeId === "all" ? "all" : rangeId === "custom" ? "7" : rangeId;
      const res = await fetch(
        `/api/activity/overview?platform=${encodeURIComponent(platform)}&days=${encodeURIComponent(days)}`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as OverviewResponse;
      if (!res.ok || !json.ok) {
        throw new Error("Failed to load activity overview.");
      }
      setData(json);
      if (json.warning) setError(json.warning);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Load failed.");
    } finally {
      setLoading(false);
    }
  }, [platform, rangeId]);

  useEffect(() => {
    void load();
    return onBackofficeRefresh(() => {
      void load();
    });
  }, [load]);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)] md:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-acplus-teal">
              ACPlus activity
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Across CMS, Facility Portal, ACPlus app, ATA + shared API — loads
              on open / refresh only.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {RANGES.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => setRangeId(tag.id)}
                className={cn(
                  "rounded-full px-3.5 py-2 text-xs font-semibold transition",
                  rangeId === tag.id
                    ? "bg-acplus-gradient text-white shadow-sm"
                    : "border-2 border-gray-300 bg-white text-gray-700 hover:border-gray-400 hover:bg-gray-50",
                )}
              >
                {tag.label}
              </button>
            ))}
            <select
              className={cn(
                acplusUiClasses.filterTrigger,
                "h-10 w-auto min-w-[11rem] rounded-full px-4 text-xs font-semibold shadow-none",
              )}
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform)}
              aria-label="ACPlus platform filter"
            >
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void load()}
              className={cn(
                acplusUiClasses.outlinePillButton,
                "h-10 px-4 text-xs font-semibold",
              )}
            >
              Refresh
            </button>
          </div>
        </div>
        {error ? (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {error}
          </p>
        ) : null}
        {data ? (
          <p className="mt-2 text-[11px] text-slate-400">
            Source: {data.source}
            {data.db?.host ? ` · ${data.db.host}` : ""}
            {data.db?.database ? ` / ${data.db.database}` : ""}
            {data.fetchedAt
              ? ` · ${new Date(data.fetchedAt).toLocaleString()}`
              : ""}
            {loading ? " · refreshing…" : ""}
          </p>
        ) : null}
      </section>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Scale
        </p>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard title="Facilities" value={fmt(data?.scale.facilities)} footer="tbl_facility1" />
          <KpiCard title="Patients" value={fmt(data?.scale.patients)} footer="tbl_patient_demographic" />
          <KpiCard title="Users" value={fmt(data?.scale.users)} footer="tbl_user_directory" />
          <KpiCard title="Corporates / companies" value={fmt(data?.scale.corporates)} footer="tbl_company" />
          <KpiCard title="ARA assessments" value={fmt(data?.scale.aras)} footer="tbl_spirometer_test" />
          <KpiCard title="ATA / ART patients" value={fmt(data?.scale.sessions)} footer="tbl_art_patients" />
        </section>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Reliability
        </p>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard title="Crashes" value="—" footer="CloudWatch next" tone="warn" />
          <KpiCard title="API failures" value="—" footer="CloudWatch next" tone="warn" />
          <KpiCard title="Job / Lambda fails" value="—" footer="AWS next" />
        </section>
        <p className="mt-2 text-xs text-slate-500">
          {data?.reliability.note || "—"}
        </p>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Integrations
        </p>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="PCC in"
            value={fmt(data?.integrations.pccIn.inRange)}
            footer={integrationFooter(data?.integrations.pccIn)}
          />
          <KpiCard
            title="PCC out"
            value={fmt(data?.integrations.pccOut.inRange)}
            footer={integrationFooter(data?.integrations.pccOut)}
          />
          <KpiCard
            title="MatrixCare in"
            value={fmt(data?.integrations.matrixIn.inRange)}
            footer={integrationFooter(data?.integrations.matrixIn)}
          />
          <KpiCard
            title="MatrixCare out"
            value={fmt(data?.integrations.matrixOut.inRange)}
            footer={integrationFooter(data?.integrations.matrixOut)}
          />
        </section>
        <p className="mt-2 text-xs text-slate-500">
          {data?.integrations.note || "—"}
          {data?.integrations.pccTokenAgeHours != null
            ? ` · PCC OAuth token last refresh ~${data.integrations.pccTokenAgeHours}h ago.`
            : ""}
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)]">
        <div className={cn(acplusUiClasses.cardHeader, "px-5 py-4")}>
          <h3 className={acplusUiClasses.sectionTitle}>Who / what / when</h3>
          <p className="mt-1 text-sm text-slate-500">
            Drill-down: actor, facility, platform, action, result, time. Platform
            filter:{" "}
            <span className="font-semibold text-acplus-teal-dark">
              {PLATFORMS.find((p) => p.id === platform)?.label}
            </span>
            .
          </p>
        </div>
        <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-5 py-10 text-center">
          <div className={acplusUiClasses.accentBar} />
          <p className="text-sm font-semibold text-acplus-heading">
            Event feed next
          </p>
          <p className="max-w-md text-sm text-slate-500">
            Scale KPIs read production DB on demand (SELECT only). Event-level
            who/what/when will come from CloudWatch / ops logs next.
          </p>
        </div>
      </section>
    </div>
  );
}
