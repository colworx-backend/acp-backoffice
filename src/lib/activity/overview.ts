import { getReadonlyDbMeta, readCount, readQuery } from "@/lib/db/readonly";
import type { RowDataPacket } from "mysql2";

export type ActivityPlatform =
  | "all"
  | "cms"
  | "facility"
  | "acplus"
  | "ata";

type IntegrationBucket = {
  inRange: number | null;
  allTime: number | null;
  latest: string | null;
};

export type ActivityOverview = {
  platform: ActivityPlatform;
  rangeDays: number;
  scale: {
    facilities: number | null;
    patients: number | null;
    users: number | null;
    corporates: number | null;
    aras: number | null;
    sessions: number | null;
  };
  reliability: {
    note: string;
  };
  integrations: {
    pccIn: IntegrationBucket;
    pccOut: IntegrationBucket;
    matrixIn: IntegrationBucket;
    matrixOut: IntegrationBucket;
    pccTokenAgeHours: number | null;
    note: string;
  };
  source: "production-readonly" | "unavailable";
  // Always intended as production ACP DB (acp_pro1.3_db), never DEV.
  db?: { host: string; database: string; user: string };
  warning?: string;
  fetchedAt: string;
};

const emptyBucket = (): IntegrationBucket => ({
  inRange: null,
  allTime: null,
  latest: null,
});

async function sumNullable(values: Array<number | null>): Promise<number | null> {
  const present = values.filter((v): v is number => v != null);
  if (!present.length) return null;
  return present.reduce((a, b) => a + b, 0);
}

async function latestTimestamp(sql: string): Promise<string | null> {
  try {
    const rows = await readQuery<RowDataPacket[]>(sql);
    const value = rows[0] ? Object.values(rows[0])[0] : null;
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString();
  } catch {
    return null;
  }
}

function maxIso(dates: Array<string | null>): string | null {
  const valid = dates.filter((d): d is string => Boolean(d));
  if (!valid.length) return null;
  return valid.sort().at(-1) || null;
}

export async function fetchActivityOverview(
  platform: ActivityPlatform = "all",
  rangeDays = 1,
): Promise<ActivityOverview> {
  const fetchedAt = new Date().toISOString();
  // days <= 0 => all-time window
  const allTime = !Number.isFinite(rangeDays) || rangeDays <= 0;
  const days = allTime
    ? 0
    : Math.max(1, Math.min(3650, Math.floor(rangeDays || 1)));
  const db = getReadonlyDbMeta();

  const sinceCreatedAt = allTime
    ? `SELECT COUNT(*) AS c FROM __TABLE__`
    : `SELECT COUNT(*) AS c FROM __TABLE__ WHERE Created_At >= (NOW() - INTERVAL ? DAY)`;
  const sinceCreatedDate = allTime
    ? `SELECT COUNT(*) AS c FROM __TABLE__`
    : `SELECT COUNT(*) AS c FROM __TABLE__ WHERE Created_Date >= (NOW() - INTERVAL ? DAY)`;

  try {
    await readCount("SELECT 1 AS c");

    const rangeParams = allTime ? [] : [days];

    const [
      facilities,
      patients,
      users,
      corporates,
      aras,
      sessions,
      pccInRange,
      pccInAll,
      pccInLatest,
      pccNotesRange,
      pccNotesAll,
      pccNotesLatest,
      pccObsRange,
      pccObsAll,
      pccObsLatest,
      mcFeedRange,
      mcFeedAll,
      mcFeedLatest,
      mcHl7Range,
      mcHl7All,
      mcHl7Latest,
      mcNotesRange,
      mcNotesAll,
      mcNotesLatest,
      mcObsRange,
      mcObsAll,
      mcObsLatest,
      pccTokenAgeHours,
    ] = await Promise.all([
      readCount("SELECT COUNT(*) AS c FROM tbl_facility1"),
      readCount("SELECT COUNT(*) AS c FROM tbl_patient_demographic"),
      readCount("SELECT COUNT(*) AS c FROM tbl_user_directory"),
      readCount("SELECT COUNT(*) AS c FROM tbl_company"),
      readCount("SELECT COUNT(*) AS c FROM tbl_spirometer_test"),
      readCount("SELECT COUNT(*) AS c FROM tbl_art_patients"),

      readCount(
        sinceCreatedAt.replace("__TABLE__", "tbl_PCC_webhook"),
        rangeParams,
      ),
      readCount(`SELECT COUNT(*) AS c FROM tbl_PCC_webhook`),
      latestTimestamp(`SELECT MAX(Created_At) AS d FROM tbl_PCC_webhook`),

      readCount(
        sinceCreatedAt.replace("__TABLE__", "tbl_PCC_ProgressNotes"),
        rangeParams,
      ),
      readCount(`SELECT COUNT(*) AS c FROM tbl_PCC_ProgressNotes`),
      latestTimestamp(`SELECT MAX(Created_At) AS d FROM tbl_PCC_ProgressNotes`),

      readCount(
        sinceCreatedAt.replace("__TABLE__", "tbl_PCC_Observations"),
        rangeParams,
      ),
      readCount(`SELECT COUNT(*) AS c FROM tbl_PCC_Observations`),
      latestTimestamp(`SELECT MAX(Created_At) AS d FROM tbl_PCC_Observations`),

      readCount(
        sinceCreatedDate.replace(
          "__TABLE__",
          "tbl_MatrixCare_CensusSubscriberFeed",
        ),
        rangeParams,
      ),
      readCount(`SELECT COUNT(*) AS c FROM tbl_MatrixCare_CensusSubscriberFeed`),
      latestTimestamp(
        `SELECT MAX(Created_Date) AS d FROM tbl_MatrixCare_CensusSubscriberFeed`,
      ),

      readCount(
        sinceCreatedDate.replace("__TABLE__", "tbl_MatrixCare_Hl7_Messages"),
        rangeParams,
      ),
      readCount(`SELECT COUNT(*) AS c FROM tbl_MatrixCare_Hl7_Messages`),
      latestTimestamp(
        `SELECT MAX(Created_Date) AS d FROM tbl_MatrixCare_Hl7_Messages`,
      ),

      readCount(
        sinceCreatedDate.replace("__TABLE__", "tbl_MatrixCare_ProgressNote"),
        rangeParams,
      ),
      readCount(`SELECT COUNT(*) AS c FROM tbl_MatrixCare_ProgressNote`),
      latestTimestamp(
        `SELECT MAX(Created_Date) AS d FROM tbl_MatrixCare_ProgressNote`,
      ),

      readCount(
        sinceCreatedDate.replace("__TABLE__", "tbl_MatrixCare_Observations"),
        rangeParams,
      ),
      readCount(`SELECT COUNT(*) AS c FROM tbl_MatrixCare_Observations`),
      latestTimestamp(
        `SELECT MAX(Created_Date) AS d FROM tbl_MatrixCare_Observations`,
      ),

      readCount(
        `SELECT TIMESTAMPDIFF(HOUR, MAX(Last_Updated_Date), NOW()) AS c
         FROM tbl_PCC_Auth_Token`,
      ),
    ]);

    const pccOutRange = await sumNullable([pccNotesRange, pccObsRange]);
    const pccOutAll = await sumNullable([pccNotesAll, pccObsAll]);
    const matrixInRange = await sumNullable([mcFeedRange, mcHl7Range]);
    const matrixInAll = await sumNullable([mcFeedAll, mcHl7All]);
    const matrixOutRange = await sumNullable([mcNotesRange, mcObsRange]);
    const matrixOutAll = await sumNullable([mcNotesAll, mcObsAll]);

    return {
      platform,
      rangeDays: days,
      scale: {
        facilities,
        patients,
        users,
        corporates,
        aras,
        sessions,
      },
      reliability: {
        note: "Crashes / API fails / job fails wire from CloudWatch next.",
      },
      integrations: {
        pccIn: {
          inRange: pccInRange,
          allTime: pccInAll,
          latest: pccInLatest,
        },
        pccOut: {
          inRange: pccOutRange,
          allTime: pccOutAll,
          latest: maxIso([pccNotesLatest, pccObsLatest]),
        },
        matrixIn: {
          inRange: matrixInRange,
          allTime: matrixInAll,
          latest: maxIso([mcFeedLatest, mcHl7Latest]),
        },
        matrixOut: {
          inRange: matrixOutRange,
          allTime: matrixOutAll,
          latest: maxIso([mcNotesLatest, mcObsLatest]),
        },
        pccTokenAgeHours,
        note: allTime
          ? "Selected range = all time. Card value is full history; footer shows last event."
          : `Selected range = last ${days}d. 0 can be normal if no traffic in that window — ` +
            `card footer also shows all-time + last event.`,
      },
      source: "production-readonly",
      db,
      fetchedAt,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not read production database.";
    return {
      platform,
      rangeDays: days,
      scale: {
        facilities: null,
        patients: null,
        users: null,
        corporates: null,
        aras: null,
        sessions: null,
      },
      reliability: {
        note: "Unavailable until DB is reachable.",
      },
      integrations: {
        pccIn: emptyBucket(),
        pccOut: emptyBucket(),
        matrixIn: emptyBucket(),
        matrixOut: emptyBucket(),
        pccTokenAgeHours: null,
        note: "Unavailable until DB is reachable.",
      },
      source: "unavailable",
      db,
      warning: message,
      fetchedAt,
    };
  }
}
