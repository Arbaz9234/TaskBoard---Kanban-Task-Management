import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dataDir = path.join(__dirname, "data");
const databaseFile = path.join(dataDir, "taskboard.db");

const dataDirExisted = fs.existsSync(dataDir);
const databaseExisted = fs.existsSync(databaseFile);

async function main() {
  let db;
  let rl;

  try {
    if (databaseExisted) {
      rl = createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      console.log("\n WARNING: DATABASE RESET");
      console.log("This operation will permanently delete all existing data.");
      console.log(
        "All users, boards, tasks, comments, and activity logs will be removed.\n",
      );

      const answer = await rl.question(
        'Are you sure you want to continue? Type "yes" to confirm: ',
      );

      if (!["y", "yes"].includes(answer.trim().toLowerCase())) {
        console.log("\nDatabase reset cancelled. No data was changed.");
        return;
      }
    } else {
      console.log("\nNo existing database found. Creating a new database...");
    }

    const databaseModule = await import("./db.js");
    db = databaseModule.default;

    const seedSQL = fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8");

    const resetDatabase = db.transaction(() => {
      db.exec(`
        DELETE FROM activity_log;
        DELETE FROM comments;
        DELETE FROM tasks;
        DELETE FROM columns;
        DELETE FROM board_members;
        DELETE FROM boards;
        DELETE FROM users;
      `);

      db.exec("DELETE FROM sqlite_sequence;");

      db.exec(seedSQL);
    });

    resetDatabase();

    console.log("\nDatabase successfully reset and seeded.");
    console.log("User: arbaz@example.com / ArbazTahir1234");
  } catch (error) {
    console.error("\nDatabase operation failed:", error.message);

    if (db?.open) {
      db.close();
    }

    if (!dataDirExisted) {
      try {
        fs.rmSync(dataDir, { recursive: true, force: true });
        console.log(
          "\nFresh database setup failed. Newly created data folder removed.",
        );
      } catch (cleanupError) {
        console.error("Could not remove data folder:", cleanupError.message);
      }
    } else {
      console.log(
        "\nExisting data folder preserved. No folder cleanup performed.",
      );
    }

    process.exitCode = 1;
  } finally {
    rl?.close();

    if (db?.open) {
      db.close();
    }
  }
}

main();
