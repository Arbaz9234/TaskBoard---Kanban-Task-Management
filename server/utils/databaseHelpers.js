import db from "../db.js";

// Sync SQLite autoincrement sequence with highest ID present

export function syncSequence(tableName) {
  const allowedTables = [
    "boards",
    "board_members",
    "columns",
    "tasks",
    "comments",
    "activity_log",
  ];

  if (!allowedTables.includes(tableName)) {
    throw new Error(`Table ${tableName} is not allowed for sequence sync.`);
  }

  //find highest id present
  const maxId = db
    .prepare(`SELECT COALESCE(MAX(id), 0) as max_id FROM ${tableName}`)
    .get().max_id;

  //update sqlite_sequence table
  db.prepare(`UPDATE sqlite_sequence SET seq = ? WHERE name = ?`).run(
    maxId,
    tableName,
  );
}
