import tls from "node:tls";
import {
  getHealthHosts,
  getHealthProbeConfig,
  type HostDefinition,
} from "@/lib/config";

export type { HostDefinition, HostPlatform } from "@/lib/config";

export type HostProbeResult = HostDefinition & {
  reachable: boolean;
  latencyMs: number | null;
  sslExpiresAt: string | null;
  sslDaysLeft: number | null;
  sslStatus: "ok" | "warn" | "critical" | "unknown";
  error?: string;
  checkedAt: string;
};

function sslStatusFromDays(
  days: number | null,
  warnDays: number,
  criticalDays: number,
): HostProbeResult["sslStatus"] {
  if (days == null) return "unknown";
  if (days <= criticalDays) return "critical";
  if (days <= warnDays) return "warn";
  return "ok";
}

export function probeHost(def: HostDefinition): Promise<HostProbeResult> {
  const { warnDays, criticalDays, timeoutMs, port } = getHealthProbeConfig();
  const checkedAt = new Date().toISOString();
  const started = Date.now();

  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: def.host,
        port,
        servername: def.host,
        rejectUnauthorized: false,
        timeout: timeoutMs,
      },
      () => {
        const latencyMs = Date.now() - started;
        const cert = socket.getPeerCertificate();
        let sslExpiresAt: string | null = null;
        let sslDaysLeft: number | null = null;

        if (cert && cert.valid_to) {
          const expires = new Date(cert.valid_to);
          if (!Number.isNaN(expires.getTime())) {
            sslExpiresAt = expires.toISOString();
            sslDaysLeft = Math.ceil(
              (expires.getTime() - Date.now()) / (24 * 60 * 60 * 1000),
            );
          }
        }

        socket.end();
        resolve({
          ...def,
          reachable: true,
          latencyMs,
          sslExpiresAt,
          sslDaysLeft,
          sslStatus: sslStatusFromDays(sslDaysLeft, warnDays, criticalDays),
          checkedAt,
        });
      },
    );

    socket.on("timeout", () => {
      socket.destroy();
      resolve({
        ...def,
        reachable: false,
        latencyMs: null,
        sslExpiresAt: null,
        sslDaysLeft: null,
        sslStatus: "unknown",
        error: "Timeout",
        checkedAt,
      });
    });

    socket.on("error", (err) => {
      resolve({
        ...def,
        reachable: false,
        latencyMs: null,
        sslExpiresAt: null,
        sslDaysLeft: null,
        sslStatus: "unknown",
        error: err.message || "Connection failed",
        checkedAt,
      });
    });
  });
}

export async function probeAllHosts(): Promise<HostProbeResult[]> {
  const hosts = getHealthHosts();
  return Promise.all(hosts.map((h) => probeHost(h)));
}

export function buildAttentionFromHosts(hosts: HostProbeResult[]) {
  const { latencyWarnMs } = getHealthProbeConfig();
  const items: {
    severity: "critical" | "warn";
    title: string;
    detail: string;
    owner: string;
  }[] = [];

  for (const host of hosts) {
    if (!host.reachable) {
      items.push({
        severity: "critical",
        title: `${host.host} unreachable`,
        detail: host.error || "TLS/HTTPS probe failed on refresh.",
        owner: String(host.platform),
      });
      continue;
    }
    if (host.sslStatus === "critical") {
      items.push({
        severity: "critical",
        title: `SSL critical · ${host.host}`,
        detail: `Certificate expires in ${host.sslDaysLeft} day(s).`,
        owner: String(host.platform),
      });
    } else if (host.sslStatus === "warn") {
      items.push({
        severity: "warn",
        title: `SSL warning · ${host.host}`,
        detail: `Certificate expires in ${host.sslDaysLeft} day(s).`,
        owner: String(host.platform),
      });
    } else if (host.latencyMs != null && host.latencyMs > latencyWarnMs) {
      items.push({
        severity: "warn",
        title: `High latency · ${host.host}`,
        detail: `TLS handshake ${host.latencyMs} ms.`,
        owner: String(host.platform),
      });
    }
  }

  return items.sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === "critical" ? -1 : 1,
  );
}
