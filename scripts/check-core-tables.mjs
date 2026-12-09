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
  "tbl_facility1",
  "tbl_patient_demographic",
  "tbl_user_directory",
  "tbl_company",
  "tbl_spirometer_test",
  "tbl_art_patients",
];

for (const table of tables) {
  try {
    const [rows] = await c.query(`SELECT COUNT(*) AS c FROM \`${table}\``);
    console.log(table, rows[0].c);
  } catch (e) {
    console.log(table, "ERR", e.code || e.message);
  }
}

await c.end();
