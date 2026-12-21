import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "data");

fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "taskboard.db"));

try {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
} catch (error) {
  db.close();
  throw error;
}

export default db;
