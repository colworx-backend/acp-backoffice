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

async function like(pattern) {
  const [rows] = await c.query("SHOW TABLES LIKE ?", [pattern]);
  return rows.map((r) => Object.values(r)[0]);
}

console.log("spiro", await like("%spiro%"));
console.log("ara", await like("%ara%"));
console.log("art", (await like("%art%")).slice(0, 30));
console.log("company", await like("%compan%"));
console.log("corporate", await like("%corporate%"));
console.log("facility", await like("%facilit%"));
console.log("patient", (await like("%patient%")).slice(0, 20));
console.log("user", (await like("%user%")).slice(0, 20));

await c.end();
