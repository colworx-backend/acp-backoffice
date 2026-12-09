import fs from "fs";
import mysql from "mysql2/promise";

const env = fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const line = env.split(/\n/).find((l) => l.startsWith("DATABASE_URL_READONLY="));
if (!line) {
  console.error("DATABASE_URL_READONLY missing");
  process.exit(1);
}
const raw = line.slice("DATABASE_URL_READONLY=".length).trim();
const u = new URL(raw);
const pool = mysql.createPool({
  host: u.hostname,
  port: Number(u.port || 3306),
  user: decodeURIComponent(u.username),
  password: decodeURIComponent(u.password),
  database: decodeURIComponent(u.pathname.slice(1)),
  connectTimeout: 15_000,
  connectionLimit: 1,
});

try {
  const [rows] = await pool.query("SELECT COUNT(*) AS c FROM tbl_facility1");
  console.log("host", u.hostname);
  console.log("db", decodeURIComponent(u.pathname.slice(1)));
  console.log("facility_count", rows[0].c);
  await pool.end();
} catch (e) {
  console.error("error", e.code || "", e.message);
  try {
    await pool.end();
  } catch {}
  process.exit(2);
}
