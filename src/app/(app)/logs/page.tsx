"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Search,
  X,
} from "lucide-react";
import { KpiCard } from "@/components/ui/kpi-card";
import { acplusUiClasses } from "@/lib/design-system";
import { onBackofficeRefresh } from "@/lib/refresh";
import { cn } from "@/lib/utils";

type Tab = "crashes" | "curls" | "logins" | "cloudwatch";

type CwGroup = { id: string; label: string; group: string };
type CwEvent = {
  id: string;
  timestamp: string;
  stream: string;
  message: string;
  preview: string;
  level: "error" | "warn" | "info" | "debug" | "unknown";
};
type CwResponse = {
  ok: boolean;
  region: string;
  groupId: string;
  groupName: string;
  groups: CwGroup[];
  hours: number;
  events: CwEvent[];
  nextToken: string | null;
  warning?: string;
  error?: string;
  fetchedAt?: string;
};

type SummaryResponse = {
  ok: boolean;
  fetchedAt: string;
  source: string;
  db?: { host: string; database: string };
  summary: {
    crashes: number | null;
    curlErrors: number | null;
    logins24h: number | null;
  };
  warnings: string[];
  error?: string;
};

type CrashRow = {
  logId: string;
  user: string;
  userId: string;
  screen: string;
  preview: string;
  crash: string;
  device: string;
  os: string;
  app: string;
  when: string;
  timeZone: string;
  lineNumber: string;
  proid: string;
};

type ListResponse = {
  ok: boolean;
  type: Tab;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  rows: Record<string, string>[];
  warning?: string;
  error?: string;
};

const TABS: { id: Tab; label: string }[] = [
  { id: "crashes", label: "Crash logs" },
  { id: "curls", label: "Curl / outbound" },
  { id: "logins", label: "Login sessions" },
  { id: "cloudwatch", label: "CloudWatch" },
];

const CW_HOURS = [
  { id: "1", label: "1h" },
  { id: "6", label: "6h" },
  { id: "24", label: "24h" },
  { id: "72", label: "3d" },
] as const;

const DAY_OPTIONS = [
  { id: "1", label: "24h" },
  { id: "7", label: "7d" },
  { id: "30", label: "30d" },
  { id: "all", label: "All" },
] as const;

const PAGE_SIZES = [25, 50, 100];

function fmt(value: number | null | undefined) {
  if (value == null) return "—";
  return value.toLocaleString();
}

function httpTone(code: string) {
  if (code.startsWith("2")) return "bg-emerald-100 text-emerald-800";
  if (code.startsWith("4")) return "bg-amber-100 text-amber-800";
  if (code.startsWith("5") || code === "0") return "bg-red-100 text-red-700";
  return "bg-slate-100 text-slate-700";
}

export default function LogsPage() {
  const [tab, setTab] = useState<Tab>("crashes");
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [list, setList] = useState<ListResponse | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState("");

  const [q, setQ] = useState("");
  const [qDraft, setQDraft] = useState("");
  const [days, setDays] = useState("all");
  const [http, setHttp] = useState<"all" | "ok" | "error">("all");
  const [screen, setScreen] = useState("");
  const [device, setDevice] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [crashModal, setCrashModal] = useState<CrashRow | null>(null);
  const [copied, setCopied] = useState(false);

  const [cwGroup, setCwGroup] = useState("servicev2");
  const [cwHours, setCwHours] = useState("24");
  const [cwData, setCwData] = useState<CwResponse | null>(null);
  const [cwLoading, setCwLoading] = useState(false);
  const [cwModal, setCwModal] = useState<CwEvent | null>(null);
  const [cwCopied, setCwCopied] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await fetch("/api/logs/summary", { cache: "no-store" });
      const json = (await res.json()) as SummaryResponse;
      if (!res.ok || !json.ok) throw new Error(json.error || "Summary failed.");
      setSummary(json);
    } catch (e) {
      setSummary(null);
      setError(e instanceof Error ? e.message : "Summary failed.");
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const loadList = useCallback(async () => {
    if (tab === "cloudwatch") return;
    setLoadingList(true);
    setError("");
    try {
      const params = new URLSearchParams({
        type: tab,
        page: String(page),
        pageSize: String(pageSize),
        days,
        q,
        http,
        screen,
        device,
      });
      const res = await fetch(`/api/logs/list?${params}`, { cache: "no-store" });
      const json = (await res.json()) as ListResponse;
      if (!res.ok || !json.ok) throw new Error(json.error || "List failed.");
      setList(json);
      if (json.warning) setError(json.warning);
    } catch (e) {
      setList(null);
      setError(e instanceof Error ? e.message : "List failed.");
    } finally {
      setLoadingList(false);
    }
  }, [tab, page, pageSize, days, q, http, screen, device]);

  const loadCloudWatch = useCallback(async () => {
    setCwLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        group: cwGroup,
        hours: cwHours,
        q,
        limit: "50",
      });
      const res = await fetch(`/api/logs/cloudwatch?${params}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as CwResponse;
      setCwData(json);
      if (!json.ok) throw new Error(json.error || "CloudWatch failed.");
      if (json.warning) setError(json.warning);
    } catch (e) {
      setError(e instanceof Error ? e.message : "CloudWatch failed.");
    } finally {
      setCwLoading(false);
    }
  }, [cwGroup, cwHours, q]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (tab === "cloudwatch") void loadCloudWatch();
    else void loadList();
  }, [tab, loadList, loadCloudWatch]);

  useEffect(() => {
    return onBackofficeRefresh(() => {
      void loadSummary();
      if (tab === "cloudwatch") void loadCloudWatch();
      else void loadList();
    });
  }, [loadSummary, loadList, loadCloudWatch, tab]);

  useEffect(() => {
    setPage(1);
  }, [tab, q, days, http, screen, device, pageSize]);

  useEffect(() => {
    if (!crashModal) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setCrashModal(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [crashModal]);

  const rangeLabel = useMemo(() => {
    if (tab === "crashes")
      return "Newest first (by Local_Date_Time). Preview + View more for full stack.";
    if (tab === "curls") return "Newest first by id.";
    if (tab === "cloudwatch")
      return `CloudWatch · ${cwData?.groupName || "…"} · last ${cwHours}h · newest first.`;
    return `Login sessions · ${days === "all" ? "all dates" : `last ${days}d`} · newest first.`;
  }, [tab, days, cwHours, cwData?.groupName]);

  function applySearch(e: React.FormEvent) {
    e.preventDefault();
    setQ(qDraft.trim());
  }

  async function copyCrash(row: CrashRow) {
    const text = [
      `Log ID: ${row.logId}`,
      `When: ${row.when || "—"}`,
      `Timezone: ${row.timeZone || "—"}`,
      `User: ${row.user}${row.userId ? ` (${row.userId})` : ""}`,
      `Screen: ${row.screen || "—"}`,
      `Device: ${row.device || "—"}`,
      `OS: ${row.os || "—"}`,
      `App: ${row.app || "—"}`,
      `Line: ${row.lineNumber || "—"}`,
      `PROID: ${row.proid || "—"}`,
      "",
      "Crash:",
      row.crash || "",
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  const total = list?.total ?? 0;
  const totalPages = list?.totalPages ?? 1;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className={acplusUiClasses.pageShell}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={acplusUiClasses.pageSubtitle}>
            DB-backed logs (crash · curl · login sessions). CloudWatch later.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {summary?.source}
            {summary?.db?.database ? ` · ${summary.db.database}` : ""}
            {summary?.fetchedAt
              ? ` · ${new Date(summary.fetchedAt).toLocaleString()}`
              : ""}
          </p>
        </div>
        {loadingSummary || loadingList || cwLoading ? (
          <span className="text-xs font-medium text-acplus-teal">Loading…</span>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          title="Crash rows"
          value={fmt(summary?.summary.crashes)}
          footer="tbl_ga_crash_log"
          tone={(summary?.summary.crashes ?? 0) > 0 ? "warn" : "default"}
        />
        <KpiCard
          title="Curl errors / non-2xx"
          value={fmt(summary?.summary.curlErrors)}
          footer="curl_logs"
          tone={(summary?.summary.curlErrors ?? 0) > 0 ? "critical" : "ok"}
        />
        <KpiCard
          title="Logins (24h)"
          value={fmt(summary?.summary.logins24h)}
          footer="tbl_ga_login_sessions"
        />
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-[0_8px_24px_-18px_rgba(0,122,139,0.45)] ring-1 ring-slate-200/80">
        <div className={cn(acplusUiClasses.cardHeader, "px-4 py-3")}>
          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                  tab === t.id
                    ? "bg-acplus-gradient text-white shadow"
                    : "bg-white/80 text-slate-600 ring-1 ring-slate-200 hover:bg-white",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 border-b border-slate-100 px-4 py-3">
          <form
            onSubmit={applySearch}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={qDraft}
                onChange={(e) => setQDraft(e.target.value)}
                placeholder={
                  tab === "crashes"
                    ? "Search crash, screen, user…"
                    : tab === "curls"
                      ? "Search URI, URL, error, user…"
                      : tab === "cloudwatch"
                        ? "Search CloudWatch message token…"
                        : "Search user, device, facility, session…"
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none ring-acplus-teal focus:bg-white focus:ring-2"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-acplus-gradient px-4 py-2 text-sm font-semibold text-white shadow"
            >
              Search
            </button>
            {(q || screen || device || http !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setQDraft("");
                  setScreen("");
                  setDevice("");
                  setHttp("all");
                }}
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              >
                Clear
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {tab === "cloudwatch" ? (
              <>
                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
                  {(cwData?.groups?.length
                    ? cwData.groups
                    : [
                        { id: "servicev2", label: "ACP Service v2", group: "" },
                        { id: "service", label: "ACP Service (legacy)", group: "" },
                        { id: "dev", label: "ACP Dev", group: "" },
                      ]
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setCwGroup(g.id)}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-xs font-semibold",
                        cwGroup === g.id
                          ? "bg-white text-acplus-teal-dark shadow"
                          : "text-slate-500 hover:text-slate-800",
                      )}
                      title={g.group}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
                  {CW_HOURS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setCwHours(h.id)}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-xs font-semibold",
                        cwHours === h.id
                          ? "bg-white text-acplus-teal-dark shadow"
                          : "text-slate-500 hover:text-slate-800",
                      )}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {tab === "logins" ? (
              <div className="flex items-center gap-1 rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
                {DAY_OPTIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDays(d.id)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold",
                      days === d.id
                        ? "bg-white text-acplus-teal-dark shadow"
                        : "text-slate-500 hover:text-slate-800",
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            ) : null}

            {tab === "curls" ? (
              <div className="flex items-center gap-1 rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
                {(
                  [
                    ["all", "All"],
                    ["ok", "2xx"],
                    ["error", "Errors"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setHttp(id)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold",
                      http === id
                        ? "bg-white text-acplus-teal-dark shadow"
                        : "text-slate-500 hover:text-slate-800",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            {tab === "crashes" ? (
              <>
                <input
                  value={screen}
                  onChange={(e) => setScreen(e.target.value)}
                  placeholder="Screen"
                  className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-acplus-teal"
                />
                <input
                  value={device}
                  onChange={(e) => setDevice(e.target.value)}
                  placeholder="Device"
                  className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-acplus-teal"
                />
              </>
            ) : null}

            {tab === "logins" ? (
              <input
                value={device}
                onChange={(e) => setDevice(e.target.value)}
                placeholder="Device model"
                className="w-40 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-acplus-teal"
              />
            ) : null}

            <p className="ml-auto text-[11px] text-slate-400">{rangeLabel}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === "cloudwatch" ? (
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">When</th>
                  <th className="px-3 py-2.5">Level</th>
                  <th className="px-3 py-2.5">Stream</th>
                  <th className="px-3 py-2.5">Message</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {(cwData?.events ?? []).map((ev, i) => (
                  <tr
                    key={ev.id || `cw-${i}`}
                    className="border-t border-slate-100 align-top hover:bg-slate-50/70"
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                      {ev.timestamp
                        ? new Date(ev.timestamp).toLocaleString()
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-semibold capitalize",
                          ev.level === "error"
                            ? "bg-red-100 text-red-700"
                            : ev.level === "warn"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700",
                        )}
                      >
                        {ev.level}
                      </span>
                    </td>
                    <td className="max-w-[160px] truncate px-3 py-2.5 font-mono text-[10px] text-slate-400">
                      {ev.stream || "—"}
                    </td>
                    <td className="max-w-md px-3 py-2.5 text-xs text-slate-700">
                      {ev.preview || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setCwCopied(false);
                          setCwModal(ev);
                        }}
                        className="rounded-lg px-2.5 py-1 text-xs font-semibold text-acplus-teal-dark ring-1 ring-slate-200 hover:bg-slate-50"
                      >
                        View more
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {tab === "crashes" ? (
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">When</th>
                  <th className="px-3 py-2.5">User</th>
                  <th className="px-3 py-2.5">Screen</th>
                  <th className="px-3 py-2.5">Device</th>
                  <th className="px-3 py-2.5">Crash</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {(list?.rows ?? []).map((raw, i) => {
                  const r = raw as unknown as CrashRow;
                  return (
                    <tr
                      key={r.logId ? `crash-${r.logId}` : `crash-${page}-${i}`}
                      className="border-t border-slate-100 align-top hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                        {r.when || "—"}
                        <div className="text-[10px] text-slate-400">
                          {[r.app && `app ${r.app}`, r.os]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div>{r.user || "—"}</div>
                        {r.userId ? (
                          <div className="text-[10px] text-slate-400">
                            {r.userId}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">{r.screen || "—"}</td>
                      <td className="px-3 py-2.5 text-xs">{r.device || "—"}</td>
                      <td className="max-w-sm px-3 py-2.5 text-xs text-slate-700">
                        {r.preview || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setCopied(false);
                            setCrashModal(r);
                          }}
                          className="rounded-lg px-2.5 py-1 text-xs font-semibold text-acplus-teal-dark ring-1 ring-slate-200 hover:bg-slate-50"
                        >
                          View more
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : null}

          {tab === "curls" ? (
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">ID</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">URI / URL</th>
                  <th className="px-3 py-2.5">HTTP</th>
                  <th className="px-3 py-2.5">Error</th>
                </tr>
              </thead>
              <tbody>
                {(list?.rows ?? []).map((r, i) => (
                  <tr
                    key={r.id ? `curl-${r.id}` : `curl-${page}-${i}`}
                    className="border-t border-slate-100 align-top hover:bg-slate-50/70"
                  >
                    <td className="px-3 py-2.5 text-xs text-slate-500">{r.id}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium">{r.method || "—"}</div>
                      <div className="text-xs text-slate-500">{r.methodUri}</div>
                    </td>
                    <td className="max-w-sm break-all px-3 py-2.5 font-mono text-xs">
                      {r.requestUrl || "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-semibold",
                          httpTone(r.httpCode || ""),
                        )}
                      >
                        {r.httpCode || "—"}
                      </span>
                    </td>
                    <td className="max-w-xs px-3 py-2.5 font-mono text-xs text-red-700">
                      {r.error || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {tab === "logins" ? (
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">When</th>
                  <th className="px-3 py-2.5">User</th>
                  <th className="px-3 py-2.5">Facility</th>
                  <th className="px-3 py-2.5">Device</th>
                  <th className="px-3 py-2.5">Session</th>
                  <th className="px-3 py-2.5">Ended</th>
                </tr>
              </thead>
              <tbody>
                {(list?.rows ?? []).map((r, i) => (
                  <tr
                    key={
                      r.sessionId
                        ? `login-${r.sessionId}`
                        : `login-${page}-${i}-${r.userId || "u"}`
                    }
                    className="border-t border-slate-100 hover:bg-slate-50/70"
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                      {r.when || "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div>{r.user || "—"}</div>
                      {r.userId && r.user !== r.userId ? (
                        <div className="text-[10px] text-slate-400">
                          {r.userId}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-xs">{r.facility || "—"}</td>
                    <td className="px-3 py-2.5 text-xs">
                      {r.device || "—"}
                      <div className="text-[10px] text-slate-400">
                        {[r.app && `app ${r.app}`, r.os]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </td>
                    <td className="max-w-[140px] truncate px-3 py-2.5 font-mono text-[10px] text-slate-400">
                      {r.sessionId || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                      {r.ended || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {tab !== "cloudwatch" && !loadingList && !(list?.rows?.length) ? (
            <p className="px-4 py-10 text-center text-sm text-slate-400">
              No rows for this filter.
            </p>
          ) : null}
          {tab === "cloudwatch" && !cwLoading && !(cwData?.events?.length) ? (
            <p className="px-4 py-10 text-center text-sm text-slate-400">
              No CloudWatch events for this window.
            </p>
          ) : null}
        </div>

        {tab === "cloudwatch" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
            <p className="text-xs text-slate-500">
              {(cwData?.events?.length ?? 0).toLocaleString()} events
              {cwData?.region ? ` · ${cwData.region}` : ""}
              {cwData?.fetchedAt
                ? ` · ${new Date(cwData.fetchedAt).toLocaleString()}`
                : ""}
            </p>
            <button
              type="button"
              disabled={cwLoading}
              onClick={() => void loadCloudWatch()}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 disabled:opacity-40"
            >
              Refresh
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
            <p className="text-xs text-slate-500">
              {total === 0
                ? "0 results"
                : `Showing ${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()}`}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-500">
                Rows
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                >
                  {PAGE_SIZES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={page <= 1 || loadingList}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <span className="text-xs font-medium text-slate-600">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loadingList}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {cwModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setCwModal(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-acplus-heading">
                  CloudWatch event
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {cwModal.timestamp
                    ? new Date(cwModal.timestamp).toLocaleString()
                    : "—"}
                  {cwData?.groupName ? ` · ${cwData.groupName}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(cwModal.message);
                    setCwCopied(true);
                    window.setTimeout(() => setCwCopied(false), 1600);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-acplus-gradient px-3 py-1.5 text-xs font-semibold text-white shadow"
                >
                  {cwCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {cwCopied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => setCwModal(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="grid gap-3 border-b border-slate-100 px-5 py-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Level
                </p>
                <p className="text-sm capitalize text-slate-800">{cwModal.level}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Stream
                </p>
                <p className="break-all text-sm text-slate-800">
                  {cwModal.stream || "—"}
                </p>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
              <pre className="whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-100">
                {cwModal.message || "(empty)"}
              </pre>
            </div>
          </div>
        </div>
      ) : null}

      {crashModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setCrashModal(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-acplus-heading">
                  Crash details
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {crashModal.when || "—"}
                  {crashModal.timeZone ? ` · ${crashModal.timeZone}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyCrash(crashModal)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-acplus-gradient px-3 py-1.5 text-xs font-semibold text-white shadow"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => setCrashModal(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="grid gap-3 border-b border-slate-100 px-5 py-4 sm:grid-cols-2">
              {(
                [
                  ["User", crashModal.user],
                  ["User ID", crashModal.userId],
                  ["Screen", crashModal.screen],
                  ["Device", crashModal.device],
                  ["OS", crashModal.os],
                  ["App", crashModal.app],
                  ["Line", crashModal.lineNumber],
                  ["PROID", crashModal.proid],
                  ["Log ID", crashModal.logId],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {label}
                  </p>
                  <p className="break-all text-sm text-slate-800">
                    {value || "—"}
                  </p>
                </div>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Crash stack / text
              </p>
              <pre className="whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-100">
                {crashModal.crash || "(empty)"}
              </pre>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
