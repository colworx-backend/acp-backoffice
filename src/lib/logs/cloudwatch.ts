import {
  CloudWatchLogsClient,
  FilterLogEventsCommand,
} from "@aws-sdk/client-cloudwatch-logs";
import {
  getCloudWatchConfig,
  type CloudWatchLogGroupDef,
} from "@/lib/config";

export type CloudWatchEventRow = {
  id: string;
  timestamp: string;
  timestampMs: number;
  stream: string;
  message: string;
  preview: string;
  level: "error" | "warn" | "info" | "debug" | "unknown";
};

export type CloudWatchListResult = {
  ok: boolean;
  fetchedAt: string;
  region: string;
  groupId: string;
  groupName: string;
  groups: CloudWatchLogGroupDef[];
  hours: number;
  events: CloudWatchEventRow[];
  nextToken: string | null;
  warning?: string;
  error?: string;
};

let client: CloudWatchLogsClient | null = null;

function getClient(): CloudWatchLogsClient {
  if (client) return client;
  const cfg = getCloudWatchConfig();
  client = new CloudWatchLogsClient({
    region: cfg.region,
    ...(cfg.credentials ? { credentials: cfg.credentials } : {}),
  });
  return client;
}

function detectLevel(message: string): CloudWatchEventRow["level"] {
  const m = message.toLowerCase();
  if (/\b(error|exception|fatal|critical)\b/.test(m)) return "error";
  if (/\b(warn|warning)\b/.test(m)) return "warn";
  if (/\b(debug)\b/.test(m)) return "debug";
  if (/\b(info)\b/.test(m)) return "info";
  return "unknown";
}

function preview(message: string, max = 160): string {
  const one = message.replace(/\s+/g, " ").trim();
  return one.length <= max ? one : `${one.slice(0, max)}…`;
}

function resolveGroup(groupId: string): CloudWatchLogGroupDef {
  const groups = getCloudWatchConfig().groups;
  return groups.find((g) => g.id === groupId) || groups[0];
}

export async function listCloudWatchEvents(params: {
  groupId?: string;
  hours?: number;
  q?: string;
  limit?: number;
  nextToken?: string;
}): Promise<CloudWatchListResult> {
  const cfg = getCloudWatchConfig();
  const group = resolveGroup(params.groupId || cfg.groups[0]?.id || "servicev2");
  const hours = Math.min(Math.max(params.hours ?? 24, 1), 168);
  const limit = Math.min(Math.max(params.limit ?? 50, 10), 100);
  const q = (params.q || "").trim();
  const fetchedAt = new Date().toISOString();

  if (!group?.group) {
    return {
      ok: false,
      fetchedAt,
      region: cfg.region,
      groupId: "",
      groupName: "",
      groups: cfg.groups,
      hours,
      events: [],
      nextToken: null,
      error: "No CloudWatch log groups configured.",
    };
  }

  const endTime = Date.now();
  const startTime = endTime - hours * 60 * 60 * 1000;

  try {
    const response = await getClient().send(
      new FilterLogEventsCommand({
        logGroupName: group.group,
        startTime,
        endTime,
        interleaved: true,
        limit,
        nextToken: params.nextToken || undefined,
        // CloudWatch filter pattern: simple token search when q present
        ...(q
          ? {
              filterPattern: `"${q.replace(/["\\]/g, "")}"`,
            }
          : {}),
      }),
    );

    const events: CloudWatchEventRow[] = (response.events ?? []).map((ev, i) => {
      const message = String(ev.message ?? "");
      const ts = Number(ev.timestamp ?? 0);
      return {
        id: `${ev.eventId || `${ts}-${i}`}`,
        timestamp: ts ? new Date(ts).toISOString() : "",
        timestampMs: ts,
        stream: String(ev.logStreamName ?? ""),
        message,
        preview: preview(message),
        level: detectLevel(message),
      };
    });

    // Newest first (FilterLogEvents is roughly chronological)
    events.sort((a, b) => b.timestampMs - a.timestampMs);

    return {
      ok: true,
      fetchedAt,
      region: cfg.region,
      groupId: group.id,
      groupName: group.group,
      groups: cfg.groups,
      hours,
      events,
      nextToken: response.nextToken || null,
      warning: !cfg.credentials
        ? "Using default AWS credential chain (no AWS_ACCESS_KEY_ID in env)."
        : undefined,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      fetchedAt,
      region: cfg.region,
      groupId: group.id,
      groupName: group.group,
      groups: cfg.groups,
      hours,
      events: [],
      nextToken: null,
      error: message,
    };
  }
}
