import db from "../db.js";
import { isValidEmail, trimmedVal } from "../utils/validators.js";
import { serializeMember, serializeTask } from "../utils/serializers.js";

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

// GET board by ID
export function getBoardById(req, res) {
  const boardId = Number(req.params.id);

  // Fetch board info
  const board = db
    .prepare(
      `
    SELECT
      b.*
    FROM boards b
    WHERE b.id = ?
  `,
    )
    .get(boardId);

  // Check whether board exists
  if (!board) {
    return res.status(404).json({
      message: "Board not found.",
    });
  }

  // Fetch board members
  const members = db
    .prepare(
      `
  SELECT
    bm.*,
    u.name,
    u.email
  FROM board_members bm
  JOIN users u ON u.id = bm.user_id
  WHERE bm.board_id = ?
    AND u.is_deleted = 0
  ORDER BY
    CASE bm.role WHEN 'owner' THEN 0 ELSE 1 END,
    u.name
`,
    )
    .all(boardId);

  // Fetch columns
  const columns = db
    .prepare(
      `
    SELECT id, name, position
    FROM columns
    WHERE board_id = ?
    ORDER BY position ASC, id ASC
  `,
    )
    .all(boardId);

  // Fetch tasks
  const tasks = db
    .prepare(
      `
    SELECT
      t.*,
      assignee.name AS assignee_name,
      CASE
        WHEN creator.is_deleted = 1 THEN 'Deleted user'
        ELSE creator.name
      END AS creator_name,
      column_ref.name AS column_name,

      (
        SELECT COUNT(*)
        FROM comments c
        WHERE c.task_id = t.id
      ) AS comment_count

    FROM tasks t

    LEFT JOIN users assignee
      ON assignee.id = t.assignee_id
      AND assignee.is_deleted = 0

    JOIN users creator
      ON creator.id = t.created_by

    JOIN columns column_ref
      ON column_ref.id = t.column_id

    WHERE t.board_id = ?

    ORDER BY
      column_ref.position ASC,
      t.position ASC,
      t.id ASC
  `,
    )
    .all(boardId);

  // Calculate board number for the current user
  const userBoards = db
    .prepare(
      `
    SELECT b.id
    FROM boards b
    JOIN board_members bm
      ON bm.board_id = b.id
    WHERE bm.user_id = ?
    ORDER BY b.created_at ASC, b.id ASC
  `,
    )
    .all(req.user.id);

  const boardNumber = userBoards.findIndex((item) => item.id === boardId) + 1;

  // Group tasks by column ID
  const tasksByColumn = new Map();

  for (const task of tasks) {
    const columnTasks = tasksByColumn.get(task.column_id) || [];

    columnTasks.push({
      ...serializeTask(task),
      commentCount: task.comment_count,
    });

    tasksByColumn.set(task.column_id, columnTasks);
  }

  // Build the response
  return res.json({
    board: {
      id: board.id,
      boardNumber,
      name: board.name,
      description: board.description,
      ownerId: board.owner_id,
      createdAt: board.created_at,
      role: req.boardRole,
    },

    members: members.map(serializeMember),

    columns: columns.map((column) => ({
      id: column.id,
      name: column.name,
      position: column.position,
      tasks: tasksByColumn.get(column.id) || [],
    })),
  });
}

// Update board details (name and description)
export function updateBoard(req, res) {
  const boardId = Number(req.params.id);

  const name = trimmedVal(req.body?.name);
  const description = trimmedVal(req.body?.description);

  // Validate board name
  if (!name) {
    return res.status(400).json({
      message: "Board name is required.",
    });
  }

  try {
    const result = db
      .prepare(
        `
      UPDATE boards
      SET name = ?, description = ?
      WHERE id = ?
    `,
      )
      .run(name, description, boardId);

    if (result.changes === 0) {
      return res.status(404).json({
        message: "Board not found.",
      });
    }

    const updatedBoard = db
      .prepare(
        `
      SELECT *
      FROM boards
      WHERE id = ?
    `,
      )
      .get(boardId);

    return res.json({
      message: "Board updated successfully.",
      board: {
        id: updatedBoard.id,
        name: updatedBoard.name,
        description: updatedBoard.description,
        ownerId: updatedBoard.owner_id,
        createdAt: updatedBoard.created_at,
      },
    });
  } catch (error) {
    console.error("Board update failed:", error);

    return res.status(500).json({
      message: "Unable to update the board.",
    });
  }
}

//Delete board by ID
export function deleteBoard(req, res) {
  const boardId = Number(req.params.id);

  try {
    const result = db
      .prepare(
        `
      DELETE FROM boards
      WHERE id = ?
    `,
      )
      .run(boardId);

    if (result.changes === 0) {
      return res.status(404).json({
        message: "Board not found.",
      });
    }

    return res.json({
      message: "Board deleted successfully.",
    });
  } catch (error) {
    console.error("Board deletion failed:", error);

    return res.status(500).json({
      message: "Unable to delete the board.",
    });
  }
}

//Add member to board
export function addBoardMember(req, res) {
  const boardId = Number(req.params.id);
  const email = trimmedVal(req.body?.email).toLowerCase();

  // Validate email
  if (!isValidEmail(email)) {
    return res.status(400).json({
      message: "Please provide a valid email address.",
    });
  }

  // Find active user
  const user = db
    .prepare(
      `
    SELECT id, name, email, created_at
    FROM users
    WHERE email = ? AND is_deleted = 0
  `,
    )
    .get(email);

  if (!user) {
    return res.status(404).json({
      message: "User not found.",
    });
  }

  try {
    const addMemberTransaction = db.transaction(() => {
      // Insert user as a member
      const result = db
        .prepare(
          `
        INSERT INTO board_members (board_id, user_id, role)
        VALUES (?, ?, 'member')
      `,
        )
        .run(boardId, user.id);

      // Fetch the newly added member
      return db
        .prepare(
          `
        SELECT
          bm.id,
          bm.user_id,
          bm.role,
          bm.created_at,
          u.name,
          u.email
        FROM board_members bm
        JOIN users u ON u.id = bm.user_id
        WHERE bm.id = ?
      `,
        )
        .get(result.lastInsertRowid);
    });

    const newMember = addMemberTransaction();

    return res.status(201).json({
      message: "Member added successfully.",
      member: serializeMember(newMember),
    });
  } catch (error) {
    // Handle duplicate membership
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({
        message: "User is already a member of this board.",
      });
    }

    console.error("Adding board member failed:", error);

    return res.status(500).json({
      message: "Unable to add the board member.",
    });
  }
}

// Delete member from board using b.id and u.id
export function removeBoardMember(req, res) {
  const boardId = Number(req.params.id);
  const userId = Number(req.params.userId);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(400).json({
      message: "A valid user ID is required.",
    });
  }

  try {
    const removeMemberTransaction = db.transaction(() => {
      // Check if target user is a member
      const member = db
        .prepare(
          `
        SELECT id, role
        FROM board_members
        WHERE board_id = ? AND user_id = ?
      `,
        )
        .get(boardId, userId);

      if (!member) {
        return "not_found";
      }

      // Prevent removing the board owner
      if (member.role === "owner") {
        return "owner";
      }

      // Unassign tasks assigned to the member
      db.prepare(
        `
        UPDATE tasks
        SET assignee_id = NULL
        WHERE board_id = ? AND assignee_id = ?
      `,
      ).run(boardId, userId);

      // Remove board membership
      db.prepare(
        `
        DELETE FROM board_members
        WHERE id = ?
      `,
      ).run(member.id);

      return "removed";
    });

    const result = removeMemberTransaction();

    if (result === "not_found") {
      return res.status(404).json({
        message: "User is not a member of this board.",
      });
    }

    if (result === "owner") {
      return res.status(400).json({
        message: "The board owner cannot be removed.",
      });
    }

    return res.json({
      message: "Member removed successfully.",
    });
  } catch (error) {
    console.error("Removing board member failed:", error);

    return res.status(500).json({
      message: "Unable to remove the board member.",
    });
  }
}

// Let member leave the board

export function leaveBoard(req, res) {
  const boardId = Number(req.params.id);
  const userId = req.user.id;

  try {
    const leaveBoardTransaction = db.transaction(() => {
      // Check if the current user is a board member
      const member = db
        .prepare(
          `
        SELECT id, role
        FROM board_members
        WHERE board_id = ? AND user_id = ?
      `,
        )
        .get(boardId, userId);

      if (!member) {
        return "not_found";
      }

      // Prevent the board owner from leaving
      if (member.role === "owner") {
        return "owner";
      }

      // Unassign tasks assigned to the current user
      db.prepare(
        `
        UPDATE tasks
        SET assignee_id = NULL
        WHERE board_id = ? AND assignee_id = ?
      `,
      ).run(boardId, userId);

      // Remove the current user's membership
      db.prepare(
        `
        DELETE FROM board_members
        WHERE id = ?
      `,
      ).run(member.id);

      return "left";
    });

    const result = leaveBoardTransaction();

    if (result === "not_found") {
      return res.status(404).json({
        message: "You are not a member of this board.",
      });
    }

    if (result === "owner") {
      return res.status(400).json({
        message: "The board owner cannot leave the board.",
      });
    }

    return res.json({
      message: "You have left the board successfully.",
    });
  } catch (error) {
    console.error("Leaving board failed:", error);

    return res.status(500).json({
      message: "Unable to leave the board.",
    });
  }
}
