import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Railway volume path in production.
// Fall back to the existing local database location during development.
const dbPath =
  process.env.DATABASE_PATH || path.join(__dirname, "data", "taskboard.db");

// Ensure the database directory exists.
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

try {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
} catch (error) {
  db.close();
  throw error;
}

export default db;
