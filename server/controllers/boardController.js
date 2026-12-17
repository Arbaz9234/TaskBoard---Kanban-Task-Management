import db from "../db.js";
import { trimmedVal } from "../utils/validators.js";

//Fetch all boards of auth user
export function getBoards(req, res) {
  const boards = db
    .prepare(
      `
      SELECT
        b.id,
        b.name,
        b.description,
        b.created_at,
        bm.role,
        CASE
          WHEN owner.is_deleted = 1 THEN 'Deleted user'
          ELSE owner.name
        END AS owner_name,
        COUNT(DISTINCT t.id) AS task_count
      FROM boards b
      JOIN board_members bm
        ON bm.board_id = b.id
        AND bm.user_id = ?
      JOIN users owner
        ON owner.id = b.owner_id
      LEFT JOIN tasks t
        ON t.board_id = b.id
      GROUP BY b.id
      ORDER BY b.created_at ASC, b.id ASC
    `,
    )
    .all(req.user.id);

  res.json({
    boards: boards.map((board, index) => ({
      id: board.id,
      boardNumber: index + 1,
      name: board.name,
      description: board.description,
      role: board.role,
      ownerName: board.owner_name,
      taskCount: board.task_count,
      createdAt: board.created_at,
    })),
  });
}

// Create a board

export function createBoard(req, res) {
  const name = trimmedVal(req.body?.name);
  const description = trimmedVal(req.body?.description);

  // Validate board name.
  if (!name) {
    return res.status(400).json({
      message: "Board name is required.",
    });
  }

  try {
    // Execute operations in transaction.
    const createBoardTransaction = db.transaction(() => {
      // Insert in board table.
      const board = db
        .prepare(
          `
          INSERT INTO boards (name, description, owner_id)
          VALUES (?, ?, ?)
        `,
        )
        .run(name, description, req.user.id);

      const boardId = board.lastInsertRowid;

      // Add board owner.
      db.prepare(
        `
        INSERT INTO board_members (board_id, user_id, role)
        VALUES (?, ?, ?)
      `,
      ).run(boardId, req.user.id, "owner");

      // Create default columns.
      const defaultColumns = ["To Do", "In Progress", "Done"];

      const insertColumn = db.prepare(`
        INSERT INTO columns (board_id, name, position)
        VALUES (?, ?, ?)
      `);

      defaultColumns.forEach((columnName, index) => {
        insertColumn.run(boardId, columnName, index + 1);
      });

      return boardId;
    });

    // Execute the transaction.
    const boardId = createBoardTransaction();

    return res.status(201).json({
      id: Number(boardId),
    });
  } catch (error) {
    console.error("Board creation failed:", error);

    return res.status(500).json({
      message: "Unable to create the board.",
    });
  }
}
