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
  const hosts: HostDefinition[] = [];
  for (const row of parsed) {
    const item = row as Partial<HostDefinition> | null;
    if (!item?.host || typeof item.host !== "string") continue;
    hosts.push({
      host: item.host.trim(),
      platform: String(item.platform || "Backend / API"),
      path: item.path ? String(item.path) : undefined,
    });
  }
  if (!hosts.length) {
    throw new Error("HEALTH_HOSTS_JSON must contain at least one valid host.");
  }
  return hosts;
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

export type CloudWatchLogGroupDef = {
  id: string;
  label: string;
  group: string;
};

const DEFAULT_CW_GROUPS: CloudWatchLogGroupDef[] = [
  {
    id: "servicev2",
    label: "ACP Service v2",
    group: "/aws/elasticbeanstalk/acp/servicev2/logs",
  },
  {
    id: "service",
    label: "ACP Service (legacy)",
    group: "/aws/elasticbeanstalk/acp/service/logs",
  },
  {
    id: "dev",
    label: "ACP Dev",
    group: "/aws/elasticbeanstalk/acp/dev/logs",
  },
];

export function getCloudWatchLogGroups(): CloudWatchLogGroupDef[] {
  const raw = process.env.CLOUDWATCH_LOG_GROUPS_JSON?.trim();
  if (!raw) return DEFAULT_CW_GROUPS;
  try {
    const parsed = JSON.parse(raw) as CloudWatchLogGroupDef[];
    if (!Array.isArray(parsed) || !parsed.length) return DEFAULT_CW_GROUPS;
    return parsed
      .map((row) => ({
        id: String(row.id || "").trim(),
        label: String(row.label || row.group || "").trim(),
        group: String(row.group || "").trim(),
      }))
      .filter((r) => r.id && r.group);
  } catch {
    return DEFAULT_CW_GROUPS;
  }
}

export function getCloudWatchConfig() {
  const region = (process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1").trim();
  const accessKeyId = (process.env.AWS_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.AWS_SECRET_ACCESS_KEY || "").trim();
  const sessionToken = (process.env.AWS_SESSION_TOKEN || "").trim() || undefined;
  return {
    region,
    groups: getCloudWatchLogGroups(),
    credentials:
      accessKeyId && secretAccessKey
        ? { accessKeyId, secretAccessKey, sessionToken }
        : undefined,
  };
}
