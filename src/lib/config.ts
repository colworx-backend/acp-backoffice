/**
 * Runtime config from environment only — no production secrets/hosts in code.
 */

export type HostPlatform =
  | "CMS / Admin"
  | "Facility Portal"
  | "Portal / Sales"
  | "CDN"
  | "ATA"
  | "Webhooks"
  | "Backend / API"
  | string;

export type HostDefinition = {
  host: string;
  platform: HostPlatform;
  path?: string;
};

function numEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function getDatabaseUrlReadonly(): string {
  return (
    process.env.DATABASE_URL_READONLY?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    ""
  );
}

export function getHealthHosts(): HostDefinition[] {
  const raw = process.env.HEALTH_HOSTS_JSON?.trim();
  if (!raw) {
    throw new Error(
      "HEALTH_HOSTS_JSON is required in env (JSON array of {host, platform, path?}).",
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("HEALTH_HOSTS_JSON must be valid JSON.");
  }
  if (!Array.isArray(parsed) || !parsed.length) {
    throw new Error("HEALTH_HOSTS_JSON must be a non-empty JSON array.");
  }
  return parsed
    .map((row) => {
      const item = row as HostDefinition;
      if (!item?.host || typeof item.host !== "string") return null;
      return {
        host: item.host.trim(),
        platform: String(item.platform || "Backend / API"),
        path: item.path ? String(item.path) : undefined,
      };
    })
    .filter((h): h is HostDefinition => Boolean(h));
}

export function getHealthProbeConfig() {
  return {
    warnDays: numEnv("HEALTH_SSL_WARN_DAYS", 30),
    criticalDays: numEnv("HEALTH_SSL_CRITICAL_DAYS", 14),
    timeoutMs: numEnv("HEALTH_PROBE_TIMEOUT_MS", 8_000),
    latencyWarnMs: numEnv("HEALTH_LATENCY_WARN_MS", 2_500),
    port: numEnv("HEALTH_PROBE_PORT", 443),
  };
}

export function getDemoAuthConfig() {
  return {
    email: (process.env.BACKOFFICE_DEMO_EMAIL || "").trim().toLowerCase(),
    password: process.env.BACKOFFICE_DEMO_PASSWORD || "",
  };
}
