import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { getDatabaseUrlReadonly } from "@/lib/config";

/**
 * Read-only MySQL access for Backoffice.
 * Hard rules: SELECT-only, never writes.
 */

let pool: Pool | null = null;

function getDatabaseUrl(): string {
  const url = getDatabaseUrlReadonly();
  if (!url) {
    throw new Error(
      "DATABASE_URL_READONLY (or DATABASE_URL) is not set in env",
    );
  }
  return url;
}

function buildPoolConfig() {
  const raw = getDatabaseUrl();
  const parsed = new URL(raw);
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
    connectionLimit: 2,
    connectTimeout: 15_000,
    enableKeepAlive: false,
  };
}

function assertSelectOnly(sql: string) {
  const normalized = sql.replace(/\s+/g, " ").trim().toLowerCase();
  if (!normalized.startsWith("select") && !normalized.startsWith("show")) {
    throw new Error("Backoffice DB is read-only. Only SELECT/SHOW allowed.");
  }
  if (
    /\b(insert|update|delete|drop|alter|create|truncate|replace|grant|revoke|call|load)\b/i.test(
      normalized,
    )
  ) {
    throw new Error("Blocked non-read SQL for Backoffice.");
  }
}

export function getReadonlyPool(): Pool {
  if (!pool) {
    pool = mysql.createPool(buildPoolConfig());
  }
  return pool;
}

/** Drop pool so next request reloads after .env.local change (dev). */
export async function resetReadonlyPool() {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end();
}

export async function readQuery<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = [],
): Promise<T> {
  assertSelectOnly(sql);
  const db = getReadonlyPool();
  const connection = await db.getConnection();
  try {
    const [rows] = await connection.query<T>(sql, params);
    return rows;
  } finally {
    connection.release();
  }
}

export async function readCount(
  sql: string,
  params: unknown[] = [],
): Promise<number | null> {
  try {
    const rows = await readQuery<RowDataPacket[]>(sql, params);
    const first = rows[0] as Record<string, unknown> | undefined;
    if (!first) return 0;
    const value = Object.values(first)[0];
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  } catch (error) {
    const err = error as { code?: string; message?: string };
    const message = err.message || String(error);
    const code = err.code || "";
    if (
      code === "ER_NO_SUCH_TABLE" ||
      code === "ER_TABLEACCESS_DENIED_ERROR" ||
      code === "ER_BAD_DB_ERROR" ||
      message.includes("ER_NO_SUCH_TABLE") ||
      message.includes("doesn't exist") ||
      message.includes("Unknown table") ||
      message.includes("ER_TABLEACCESS_DENIED")
    ) {
      return null;
    }
    throw error;
  }
}

export function getReadonlyDbMeta() {
  try {
    const parsed = new URL(getDatabaseUrl());
    return {
      host: parsed.hostname,
      database: decodeURIComponent(parsed.pathname.replace(/^\//, "")),
      user: decodeURIComponent(parsed.username),
    };
  } catch {
    return { host: "", database: "", user: "" };
  }
}
