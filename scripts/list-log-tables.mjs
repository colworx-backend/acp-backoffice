import fs from "fs";
import mysql from "mysql2/promise";

const env = fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const line = env
  .split(/\r?\n/)
  .filter((l) => !l.trim().startsWith("#"))
  .find((l) => l.startsWith("DATABASE_URL_READONLY="));
if (!line) {
  console.error("DATABASE_URL_READONLY missing");
  process.exit(1);
}
const u = new URL(line.slice("DATABASE_URL_READONLY=".length).trim());
const db = decodeURIComponent(u.pathname.slice(1));

const conn = await mysql.createConnection({
  host: u.hostname,
  port: Number(u.port || 3306),
  user: decodeURIComponent(u.username),
  password: decodeURIComponent(u.password),
  database: db,
  connectTimeout: 20_000,
});

try {
  console.log("host", u.hostname);
  console.log("db", db);

  const [tables] = await conn.query(
    `SELECT TABLE_NAME, TABLE_ROWS, ROUND(DATA_LENGTH/1024/1024,2) AS MB
       FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ?
        AND (
          TABLE_NAME LIKE '%log%'
          OR TABLE_NAME LIKE '%crash%'
          OR TABLE_NAME LIKE '%audit%'
          OR TABLE_NAME LIKE '%curl%'
          OR TABLE_NAME LIKE '%session%'
        )
      ORDER BY TABLE_NAME`,
    [db],
  );
  console.log("\n=== log-like tables ===");
  console.table(tables);

  for (const t of tables) {
    const name = t.TABLE_NAME;
    try {
      const [cols] = await conn.query(
        `SELECT COLUMN_NAME, DATA_TYPE
           FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
          ORDER BY ORDINAL_POSITION`,
        [db, name],
      );
      const [cnt] = await conn.query(`SELECT COUNT(*) AS c FROM \`${name}\``);
      const [sample] = await conn.query(`SELECT * FROM \`${name}\` LIMIT 1`);
      console.log(`\n--- ${name} | count=${cnt[0].c} ---`);
      console.log(
        "cols:",
        cols.map((c) => c.COLUMN_NAME).join(", "),
      );
      if (sample[0]) {
        const preview = {};
        for (const [k, v] of Object.entries(sample[0])) {
          const s = v == null ? null : String(v);
          preview[k] = s && s.length > 80 ? s.slice(0, 80) + "…" : s;
        }
        console.log("sample:", preview);
      } else {
        console.log("sample: (empty)");
      }
    } catch (e) {
      console.log(`\n--- ${name} ERROR ---`, e.message);
    }
  }
} catch (e) {
  console.error("error", e.code || "", e.message);
  process.exitCode = 2;
} finally {
  await conn.end();
}
