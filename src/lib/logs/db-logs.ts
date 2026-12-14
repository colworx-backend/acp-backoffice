import type { RowDataPacket } from "mysql2/promise";
import { getReadonlyDbMeta, readCount, readQuery } from "@/lib/db/readonly";

export type LogType = "crashes" | "curls" | "logins";

export type CrashLogRow = {
  logId: string;
  user: string;
  userId: string;
  screen: string;
  /** Short preview for table */
  preview: string;
  /** Full crash text for modal */
  crash: string;
  device: string;
  os: string;
  app: string;
  when: string;
  timeZone: string;
  lineNumber: string;
  proid: string;
};

function previewText(value: string, max = 120): string {
  const oneLine = value.replace(/\s+/g, " ").trim();
  if (oneLine.length <= max) return oneLine;
  return `${oneLine.slice(0, max)}…`;
}

/** Keep displayable date string; never throw on weird MySQL / app formats. */
function asDisplayDate(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime()) || value.getFullYear() < 2000) return "";
    return value.toLocaleString();
  }
  const s = String(value).trim();
  if (!s || s.startsWith("0000-00-00")) return "";
  const d = new Date(s);
  if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 2000) {
    return d.toLocaleString();
  }
  return s;
}

function collateEq(a: string, b: string) {
  return `CONVERT(${a} USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(${b} USING utf8mb4) COLLATE utf8mb4_unicode_ci`;
}

export type CurlLogRow = {
  id: string;
  emrId: string;
  userId: string;
  methodUri: string;
  method: string;
  requestUrl: string;
  httpCode: string;
  error: string;
};

export type LoginLogRow = {
  sessionId: string;
  userId: string;
  user: string;
  device: string;
  os: string;
  app: string;
  facility: string;
  when: string;
  ended: string;
};

export type LogsSummary = {
  crashes: number | null;
  curlErrors: number | null;
  logins24h: number | null;
};

export type LogsListResult = {
  ok: boolean;
  type: LogType;
  fetchedAt: string;
  source: string;
  db: { host: string; database: string; user: string };
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  rows: CrashLogRow[] | CurlLogRow[] | LoginLogRow[];
  warning?: string;
};

export type LogsSummaryResult = {
  ok: boolean;
  fetchedAt: string;
  source: string;
  db: { host: string; database: string; user: string };
  summary: LogsSummary;
  warnings: string[];
};

export type LogsListFilters = {
  type: LogType;
  page?: number;
  pageSize?: number;
  q?: string;
  days?: number | "all";
  /** curls: all | ok | error */
  http?: "all" | "ok" | "error";
  screen?: string;
  device?: string;
};

function isMissing(error: unknown): boolean {
  const err = error as { code?: string; message?: string };
  const msg = err.message || String(error);
  const code = err.code || "";
  return (
    code === "ER_NO_SUCH_TABLE" ||
    code === "ER_BAD_FIELD_ERROR" ||
    msg.includes("doesn't exist") ||
    msg.includes("Unknown column") ||
    msg.includes("ER_NO_SUCH_TABLE") ||
    msg.includes("ER_BAD_FIELD_ERROR")
  );
}

function like(value: string) {
  return `%${value.replace(/[%_]/g, "\\$&")}%`;
}

function clampPage(page: number) {
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

function clampPageSize(size: number) {
  if (!Number.isFinite(size)) return 25;
  return Math.min(Math.max(Math.floor(size), 10), 100);
}

export async function getLogsSummary(): Promise<LogsSummaryResult> {
  const warnings: string[] = [];
  let crashes: number | null = null;
  let curlErrors: number | null = null;
  let logins24h: number | null = null;

  try {
    crashes = await readCount("SELECT COUNT(*) AS c FROM tbl_ga_crash_log");
  } catch (e) {
    if (isMissing(e)) warnings.push("tbl_ga_crash_log not available.");
    else throw e;
  }

  try {
    curlErrors = await readCount(
      `SELECT COUNT(*) AS c FROM curl_logs
        WHERE (error IS NOT NULL AND TRIM(error) <> '')
           OR CAST(httpcode AS CHAR) NOT LIKE '2%'`,
    );
  } catch (e) {
    if (isMissing(e)) warnings.push("curl_logs not available.");
    else throw e;
  }

  try {
    logins24h = await readCount(
      `SELECT COUNT(*) AS c FROM tbl_ga_login_sessions
        WHERE Session_Created_Date >= NOW() - INTERVAL 1 DAY
           OR Session_Date_Time >= NOW() - INTERVAL 1 DAY`,
    );
  } catch (e) {
    if (isMissing(e)) {
      // Session_Created_Date may be missing — retry simpler
      try {
        logins24h = await readCount(
          `SELECT COUNT(*) AS c FROM tbl_ga_login_sessions
            WHERE Session_Date_Time >= NOW() - INTERVAL 1 DAY`,
        );
      } catch (e2) {
        if (isMissing(e2)) warnings.push("tbl_ga_login_sessions not available.");
        else throw e2;
      }
    } else throw e;
  }

  return {
    ok: true,
    fetchedAt: new Date().toISOString(),
    source: "DB read-only · crash / curl / login sessions",
    db: getReadonlyDbMeta(),
    summary: { crashes, curlErrors, logins24h },
    warnings,
  };
}

export async function getLogsList(
  filters: LogsListFilters,
): Promise<LogsListResult> {
  const page = clampPage(filters.page ?? 1);
  const pageSize = clampPageSize(filters.pageSize ?? 25);
  const offset = (page - 1) * pageSize;
  const q = (filters.q || "").trim();
  const days = filters.days ?? 7;
  const base = {
    ok: true as const,
    type: filters.type,
    fetchedAt: new Date().toISOString(),
    source: "DB read-only",
    db: getReadonlyDbMeta(),
    page,
    pageSize,
  };

  if (filters.type === "crashes") {
    return loadCrashPage({ ...base, q, days, pageSize, offset, screen: filters.screen, device: filters.device });
  }
  if (filters.type === "curls") {
    return loadCurlPage({
      ...base,
      q,
      days,
      pageSize,
      offset,
      http: filters.http ?? "all",
    });
  }
  return loadLoginPage({ ...base, q, days, pageSize, offset, device: filters.device });
}

async function loadCrashPage(args: {
  ok: true;
  type: LogType;
  fetchedAt: string;
  source: string;
  db: { host: string; database: string; user: string };
  page: number;
  pageSize: number;
  q: string;
  days: number | "all";
  offset: number;
  screen?: string;
  device?: string;
}): Promise<LogsListResult> {
  try {
    const where: string[] = ["1=1"];
    const params: unknown[] = [];
    if (args.q) {
      where.push(
        `(COALESCE(c.Crash_Log,'') LIKE ? OR COALESCE(c.Screen_Name,'') LIKE ?
          OR COALESCE(u.First_Name,'') LIKE ? OR COALESCE(u.Last_Name,'') LIKE ?
          OR COALESCE(u.Username,'') LIKE ? OR COALESCE(c.User_ID,'') LIKE ?)`,
      );
      const l = like(args.q);
      params.push(l, l, l, l, l, l);
    }
    if (args.screen?.trim()) {
      where.push("COALESCE(c.Screen_Name,'') LIKE ?");
      params.push(like(args.screen.trim()));
    }
    if (args.device?.trim()) {
      where.push("COALESCE(c.Device_Model,'') LIKE ?");
      params.push(like(args.device.trim()));
    }
    // Local_Date_Time is free-text; no reliable day filter — ignore days for crash

    const whereSql = where.join(" AND ");
    const total =
      (await readCount(
        `SELECT COUNT(*) AS c
       FROM tbl_ga_crash_log c
       LEFT JOIN tbl_user_directory u
         ON ${collateEq("u.User_ID", "c.User_ID")}
       WHERE ${whereSql}`,
        params,
      )) ?? 0;

    const rows = await readQuery<RowDataPacket[]>(
      `SELECT
         c.Log_ID,
         c.User_ID,
         COALESCE(
           NULLIF(TRIM(CONCAT_WS(' ', u.First_Name, u.Last_Name)), ''),
           NULLIF(TRIM(u.Username), ''),
           NULLIF(TRIM(u.Email), ''),
           'Unknown'
         ) AS User_Name,
         c.Screen_Name,
         c.Crash_Log,
         c.Device_Model,
         c.OS_version,
         c.APP_version,
         c.Local_Date_Time,
         c.TimeZone,
         c.Line_Number,
         c.PROID
       FROM tbl_ga_crash_log c
       LEFT JOIN tbl_user_directory u
         ON ${collateEq("u.User_ID", "c.User_ID")}
       WHERE ${whereSql}
       ORDER BY
         COALESCE(
           STR_TO_DATE(c.Local_Date_Time, '%b-%d-%Y, %h:%i %p'),
           STR_TO_DATE(c.Local_Date_Time, '%b-%d-%Y, %H:%i'),
           STR_TO_DATE(c.Local_Date_Time, '%b-%d-%Y, %H:%i:%s'),
           STR_TO_DATE(c.Local_Date_Time, '%Y-%m-%d %H:%i:%s')
         ) DESC,
         c.Log_ID DESC
       LIMIT ? OFFSET ?`,
      [...params, args.pageSize, args.offset],
    );

    return {
      ...args,
      total,
      totalPages: Math.max(1, Math.ceil(total / args.pageSize)),
      rows: rows.map((r) => {
        const crash = String(r.Crash_Log ?? "");
        return {
          logId: String(r.Log_ID ?? ""),
          user: String(r.User_Name ?? "Unknown"),
          userId: String(r.User_ID ?? ""),
          screen: String(r.Screen_Name ?? ""),
          preview: previewText(crash),
          crash,
          device: String(r.Device_Model ?? ""),
          os: String(r.OS_version ?? ""),
          app: String(r.APP_version ?? ""),
          when: String(r.Local_Date_Time ?? ""),
          timeZone: String(r.TimeZone ?? ""),
          lineNumber: String(r.Line_Number ?? ""),
          proid: String(r.PROID ?? ""),
        };
      }),
    };
  } catch (error) {
    if (isMissing(error)) {
      return {
        ...args,
        total: 0,
        totalPages: 1,
        rows: [],
        warning: "tbl_ga_crash_log not available.",
      };
    }
    throw error;
  }
}

async function loadCurlPage(args: {
  ok: true;
  type: LogType;
  fetchedAt: string;
  source: string;
  db: { host: string; database: string; user: string };
  page: number;
  pageSize: number;
  q: string;
  days: number | "all";
  offset: number;
  http: "all" | "ok" | "error";
}): Promise<LogsListResult> {
  try {
    const where: string[] = ["1=1"];
    const params: unknown[] = [];

    if (args.q) {
      where.push(
        `(COALESCE(method_uri,'') LIKE ? OR COALESCE(request_url,'') LIKE ?
          OR COALESCE(error,'') LIKE ? OR COALESCE(User_ID,'') LIKE ?
          OR CAST(id AS CHAR) LIKE ?)`,
      );
      const l = like(args.q);
      params.push(l, l, l, l, l);
    }
    if (args.http === "ok") {
      where.push(`CAST(httpcode AS CHAR) LIKE '2%' AND (error IS NULL OR TRIM(error) = '')`);
    } else if (args.http === "error") {
      where.push(
        `((error IS NOT NULL AND TRIM(error) <> '') OR CAST(httpcode AS CHAR) NOT LIKE '2%')`,
      );
    }
    // curl_logs often has no Created_At — day filter skipped if no column

    const whereSql = where.join(" AND ");
    const total =
      (await readCount(
        `SELECT COUNT(*) AS c FROM curl_logs WHERE ${whereSql}`,
        params,
      )) ?? 0;

    const rows = await readQuery<RowDataPacket[]>(
      `SELECT
         id, EMR_ID, User_ID, method_uri, method, request_url, httpcode,
         LEFT(COALESCE(error, ''), 240) AS error_snip
       FROM curl_logs
       WHERE ${whereSql}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`,
      [...params, args.pageSize, args.offset],
    );

    return {
      ...args,
      total,
      totalPages: Math.max(1, Math.ceil(total / args.pageSize)),
      rows: rows.map((r) => ({
        id: String(r.id ?? ""),
        emrId: String(r.EMR_ID ?? ""),
        userId: String(r.User_ID ?? ""),
        methodUri: String(r.method_uri ?? ""),
        method: String(r.method ?? ""),
        requestUrl: String(r.request_url ?? "").slice(0, 160),
        httpCode: String(r.httpcode ?? ""),
        error: String(r.error_snip ?? ""),
      })),
    };
  } catch (error) {
    if (isMissing(error)) {
      return {
        ...args,
        total: 0,
        totalPages: 1,
        rows: [],
        warning: "curl_logs not available.",
      };
    }
    throw error;
  }
}

function mapLoginRow(r: RowDataPacket): LoginLogRow {
  const when =
    asDisplayDate(r.Session_Created_Date) ||
    asDisplayDate(r.Session_Date_Time) ||
    String(r.Session_Created_Raw ?? r.Session_Date_Raw ?? "").trim();
  const ended =
    asDisplayDate(r.End_Session_Date_Time) ||
    String(r.End_Session_Raw ?? "").trim();
  const userName = String(r.User_Name ?? "").trim();
  const userId = String(r.User_ID ?? "");
  return {
    sessionId: String(r.Session_ID ?? ""),
    userId,
    user: userName && userName !== "Unknown" ? userName : userId || "Unknown",
    device: String(r.Device_Model ?? "").trim() || "—",
    os: String(r.OS_version ?? ""),
    app: String(r.APP_version ?? ""),
    facility:
      String(r.Facility_Name ?? "").trim() ||
      (r.PROID != null && String(r.PROID) !== "" ? `PROID ${r.PROID}` : "—"),
    when:
      when && !when.startsWith("0000") && when !== "Invalid Date" ? when : "—",
    ended:
      ended && !ended.startsWith("0000") && ended !== "Invalid Date"
        ? ended
        : "—",
  };
}

async function loadLoginPage(args: {
  ok: true;
  type: LogType;
  fetchedAt: string;
  source: string;
  db: { host: string; database: string; user: string };
  page: number;
  pageSize: number;
  q: string;
  days: number | "all";
  offset: number;
  device?: string;
}): Promise<LogsListResult> {
  const empty = {
    ...args,
    total: 0,
    totalPages: 1,
    rows: [] as LoginLogRow[],
  };

  try {
    const where: string[] = ["1=1"];
    const params: unknown[] = [];

    // Prefer Session_Created_Date (real DATETIME). Session_Date_Time can be app string.
    if (args.days !== "all" && Number(args.days) > 0) {
      where.push(`s.Session_Created_Date >= NOW() - INTERVAL ? DAY`);
      params.push(Number(args.days));
    }
    if (args.q) {
      where.push(
        `(COALESCE(u.First_Name,'') LIKE ? OR COALESCE(u.Last_Name,'') LIKE ?
          OR COALESCE(u.Username,'') LIKE ? OR COALESCE(u.Email,'') LIKE ?
          OR COALESCE(s.User_ID,'') LIKE ? OR COALESCE(s.Device_Model,'') LIKE ?
          OR COALESCE(f.PROVNAME,'') LIKE ? OR COALESCE(s.Session_ID,'') LIKE ?)`,
      );
      const l = like(args.q);
      params.push(l, l, l, l, l, l, l, l);
    }
    if (args.device?.trim()) {
      where.push("COALESCE(s.Device_Model,'') LIKE ?");
      params.push(like(args.device.trim()));
    }
    const whereSql = where.join(" AND ");

    try {
      const total =
        (await readCount(
          `SELECT COUNT(*) AS c
             FROM tbl_ga_login_sessions s
             LEFT JOIN tbl_user_directory u ON ${collateEq("u.User_ID", "s.User_ID")}
             LEFT JOIN tbl_providers1 f
               ON CONVERT(f.PROID USING utf8mb4) COLLATE utf8mb4_unicode_ci
                = CONVERT(s.PROID USING utf8mb4) COLLATE utf8mb4_unicode_ci
            WHERE ${whereSql}`,
          params,
        )) ?? 0;

      const rows = await readQuery<RowDataPacket[]>(
        `SELECT
           s.Session_ID, s.User_ID, s.PROID,
           COALESCE(
             NULLIF(TRIM(CONCAT_WS(' ', u.First_Name, u.Last_Name)), ''),
             NULLIF(TRIM(u.Username), ''),
             NULLIF(TRIM(u.Email), ''),
             'Unknown'
           ) AS User_Name,
           s.Device_Model, s.OS_version, s.APP_version,
           COALESCE(NULLIF(TRIM(f.PROVNAME), ''), '') AS Facility_Name,
           s.Session_Date_Time, s.End_Session_Date_Time, s.Session_Created_Date,
           CAST(s.Session_Date_Time AS CHAR) AS Session_Date_Raw,
           CAST(s.End_Session_Date_Time AS CHAR) AS End_Session_Raw,
           CAST(s.Session_Created_Date AS CHAR) AS Session_Created_Raw
         FROM tbl_ga_login_sessions s
         LEFT JOIN tbl_user_directory u ON ${collateEq("u.User_ID", "s.User_ID")}
         LEFT JOIN tbl_providers1 f
           ON CONVERT(f.PROID USING utf8mb4) COLLATE utf8mb4_unicode_ci
            = CONVERT(s.PROID USING utf8mb4) COLLATE utf8mb4_unicode_ci
         WHERE ${whereSql}
         ORDER BY s.Session_Created_Date DESC, s.Session_ID DESC
         LIMIT ? OFFSET ?`,
        [...params, args.pageSize, args.offset],
      );

      return {
        ...args,
        total,
        totalPages: Math.max(1, Math.ceil(total / args.pageSize)),
        rows: rows.map(mapLoginRow),
      };
    } catch (inner) {
      if (!isMissing(inner)) throw inner;

      // Fallback: no joins / filter only on session table
      const w2 = ["1=1"];
      const p2: unknown[] = [];
      if (args.days !== "all" && Number(args.days) > 0) {
        w2.push(`Session_Created_Date >= NOW() - INTERVAL ? DAY`);
        p2.push(Number(args.days));
      }
      if (args.q) {
        w2.push(
          `(COALESCE(User_ID,'') LIKE ? OR COALESCE(Device_Model,'') LIKE ? OR COALESCE(Session_ID,'') LIKE ?)`,
        );
        const l = like(args.q);
        p2.push(l, l, l);
      }
      if (args.device?.trim()) {
        w2.push("COALESCE(Device_Model,'') LIKE ?");
        p2.push(like(args.device.trim()));
      }
      const sqlWhere = w2.join(" AND ");
      const total =
        (await readCount(
          `SELECT COUNT(*) AS c FROM tbl_ga_login_sessions WHERE ${sqlWhere}`,
          p2,
        )) ?? 0;
      const rows = await readQuery<RowDataPacket[]>(
        `SELECT
           Session_ID, User_ID, PROID, 'Unknown' AS User_Name,
           Device_Model, OS_version, APP_version, '' AS Facility_Name,
           Session_Date_Time, End_Session_Date_Time, Session_Created_Date,
           CAST(Session_Date_Time AS CHAR) AS Session_Date_Raw,
           CAST(End_Session_Date_Time AS CHAR) AS End_Session_Raw,
           CAST(Session_Created_Date AS CHAR) AS Session_Created_Raw
         FROM tbl_ga_login_sessions
         WHERE ${sqlWhere}
         ORDER BY Session_Created_Date DESC, Session_ID DESC
         LIMIT ? OFFSET ?`,
        [...p2, args.pageSize, args.offset],
      );
      return {
        ...args,
        total,
        totalPages: Math.max(1, Math.ceil(total / args.pageSize)),
        rows: rows.map(mapLoginRow),
      };
    }
  } catch (error) {
    if (isMissing(error)) {
      return { ...empty, warning: "tbl_ga_login_sessions not available." };
    }
    throw error;
  }
}
