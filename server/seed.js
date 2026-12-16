import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import db from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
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

      // Reset AUTOINCREMENT counters
      db.exec("DELETE FROM sqlite_sequence;");

      // Insert fresh seed data
      db.exec(seedSQL);
    });

    resetDatabase();

    console.log("\nDatabase successfully reset and seeded.");
    console.log("User: arbaz@example.com / password456");
  } finally {
    rl.close();
    db.close();
  }
}

main().catch((error) => {
  console.error("Database reset failed:", error.message);
  process.exitCode = 1;
});
