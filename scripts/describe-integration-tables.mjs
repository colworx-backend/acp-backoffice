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

const tables = [
  "tbl_PCC_webhook",
  "tbl_PCC_ProgressNotes",
  "tbl_PCC_Observations",
  "tbl_PCC_Auth_Token",
  "tbl_emr_sso_logs",
  "tbl_MatrixCare_CensusSubscriberFeed",
  "tbl_MatrixCare_Hl7_Messages",
  "tbl_MatrixCare_ProgressNote",
  "tbl_MatrixCare_Observations",
];

for (const table of tables) {
  try {
    const [cols] = await c.query(`SHOW COLUMNS FROM \`${table}\``);
    console.log("\n##", table);
    console.log(cols.map((col) => col.Field).join(", "));
  } catch (e) {
    console.log("\n##", table, "ERR", e.code || e.message);
  }
}

await c.end();
