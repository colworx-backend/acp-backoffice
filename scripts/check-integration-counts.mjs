import fs from "fs";
import mysql from "mysql2/promise";

const env = fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const line = env.split(/\n/).find((l) => l.startsWith("DATABASE_URL_READONLY="));
const raw = line.slice("DATABASE_URL_READONLY=".length).trim();
const u = new URL(raw);
const c = await mysql.createConnection({
  host: u.hostname,
  port: Number(u.port || 3306),
  user: decodeURIComponent(u.username),
  password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
});

const checks = [
  ["pcc_webhook_all", "SELECT COUNT(*) c, MAX(Created_At) latest FROM tbl_PCC_webhook"],
  ["pcc_webhook_1d", "SELECT COUNT(*) c FROM tbl_PCC_webhook WHERE Created_At >= (NOW() - INTERVAL 1 DAY)"],
  ["pcc_webhook_7d", "SELECT COUNT(*) c FROM tbl_PCC_webhook WHERE Created_At >= (NOW() - INTERVAL 7 DAY)"],
  ["pcc_webhook_30d", "SELECT COUNT(*) c FROM tbl_PCC_webhook WHERE Created_At >= (NOW() - INTERVAL 30 DAY)"],
  ["pcc_notes_all", "SELECT COUNT(*) c, MAX(Created_At) latest FROM tbl_PCC_ProgressNotes"],
  ["pcc_notes_1d", "SELECT COUNT(*) c FROM tbl_PCC_ProgressNotes WHERE Created_At >= (NOW() - INTERVAL 1 DAY)"],
  ["pcc_notes_30d", "SELECT COUNT(*) c FROM tbl_PCC_ProgressNotes WHERE Created_At >= (NOW() - INTERVAL 30 DAY)"],
  ["pcc_obs_all", "SELECT COUNT(*) c, MAX(Created_At) latest FROM tbl_PCC_Observations"],
  ["pcc_obs_30d", "SELECT COUNT(*) c FROM tbl_PCC_Observations WHERE Created_At >= (NOW() - INTERVAL 30 DAY)"],
  ["mc_feed_all", "SELECT COUNT(*) c, MAX(Created_Date) latest FROM tbl_MatrixCare_CensusSubscriberFeed"],
  ["mc_feed_30d", "SELECT COUNT(*) c FROM tbl_MatrixCare_CensusSubscriberFeed WHERE Created_Date >= (NOW() - INTERVAL 30 DAY)"],
  ["mc_hl7_all", "SELECT COUNT(*) c, MAX(Created_Date) latest FROM tbl_MatrixCare_Hl7_Messages"],
  ["mc_hl7_30d", "SELECT COUNT(*) c FROM tbl_MatrixCare_Hl7_Messages WHERE Created_Date >= (NOW() - INTERVAL 30 DAY)"],
  ["mc_notes_all", "SELECT COUNT(*) c, MAX(Created_Date) latest FROM tbl_MatrixCare_ProgressNote"],
  ["mc_notes_30d", "SELECT COUNT(*) c FROM tbl_MatrixCare_ProgressNote WHERE Created_Date >= (NOW() - INTERVAL 30 DAY)"],
  ["mc_obs_all", "SELECT COUNT(*) c, MAX(Created_Date) latest FROM tbl_MatrixCare_Observations"],
  ["now", "SELECT NOW() AS now_utc_ish"],
];

for (const [name, sql] of checks) {
  try {
    const [rows] = await c.query(sql);
    console.log(name, rows[0]);
  } catch (e) {
    console.log(name, "ERR", e.code || e.message);
  }
}

await c.end();
