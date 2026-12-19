
import db from "../db.js";
import { trimmedVal } from "../utils/validators.js";
import { getBoardRole } from "../middleware/boardAccess.js";

// Create a column in a board
export function createColumn(req, res) {
  const boardId = Number(req.params.id);
  const name = trimmedVal(req.body?.name);

  // Validate column name
  if (!name) {
    return res.status(400).json({
      message: "Column name is required.",
    });
  }

  try {
    // Calculate the next column position
    const nextPosition = db
      .prepare(
        `
        SELECT COALESCE(MAX(position), 0) + 1 AS position
        FROM columns
        WHERE board_id = ?
        `,
      )
      .get(boardId).position;

    // Insert the new column
    const result = db
      .prepare(
        `
        INSERT INTO columns (board_id, name, position)
        VALUES (?, ?, ?)
        `,
      )
      .run(boardId, name, nextPosition);

    return res.status(201).json({
      id: Number(result.lastInsertRowid),
    });
  } catch (error) {
    console.error("Column creation failed:", error);

    return res.status(500).json({
      message: "Unable to create the column.",
    });
  }
}

// Rename a column
export function renameColumn(req, res) {
  const columnId = Number(req.params.id);
  const name = trimmedVal(req.body?.name);

  // Validate column ID
  if (!Number.isSafeInteger(columnId) || columnId <= 0) {
    return res.status(400).json({
      message: "A valid column ID is required.",
    });
  }

  // Validate column name
  if (!name) {
    return res.status(400).json({
      message: "Column name is required.",
    });
  }

  // Find the column
  const column = db
    .prepare("SELECT id, board_id, name FROM columns WHERE id = ?")
    .get(columnId);

  if (!column) {
    return res.status(404).json({
      message: "Column not found.",
    });
  }

  // Check board membership
  const role = getBoardRole(column.board_id, req.user.id);

  if (!role) {
    return res.status(403).json({
      message: "You do not have access to this column.",
    });
  }

  try {
    db.prepare(
      `
      UPDATE columns
      SET name = ?
      WHERE id = ?
      `,
    ).run(name, columnId);

    return res.json({
      message: "Column renamed successfully.",
    });
  } catch (error) {
    console.error("Column rename failed:", error);

    return res.status(500).json({
      message: "Unable to rename the column.",
    });
  }
}

 // Move a column to a new position
export function moveColumn(req, res) {
  const columnId = Number(req.params.id);
  const requestedPosition = Number(req.body?.position);

  // Validate column ID
  if (!Number.isSafeInteger(columnId) || columnId <= 0) {
    return res.status(400).json({
      message: "A valid column ID is required.",
    });
  }

  // Validate requested position
  if (
    req.body?.position === undefined ||
    !Number.isInteger(requestedPosition) ||
    requestedPosition < 0
  ) {
    return res.status(400).json({
      message: "A valid column position is required.",
    });
  }

  // Find the column
  const column = db
    .prepare("SELECT id, board_id, name FROM columns WHERE id = ?")
    .get(columnId);

  if (!column) {
    return res.status(404).json({
      message: "Column not found.",
    });
  }

  // Check board membership
  const role = getBoardRole(column.board_id, req.user.id);

  if (!role) {
    return res.status(403).json({
      message: "You do not have access to this column.",
    });
  }

  try {
    const moveColumnTransaction = db.transaction(() => {
      // Get all columns belonging to this board
      const columns = db
        .prepare(
          `
          SELECT id, name
          FROM columns
          WHERE board_id = ?
          ORDER BY position ASC, id ASC
          `,
        )
        .all(column.board_id);

      // Remove the current column from its old position
      const currentIndex = columns.findIndex(
        (item) => item.id === columnId,
      );

      const [movingColumn] = columns.splice(currentIndex, 1);

      // Insert it at the requested position
      const newIndex = Math.min(
        requestedPosition,
        columns.length,
      );

      columns.splice(newIndex, 0, movingColumn);

      // Update all positions sequentially
      const updatePosition = db.prepare(
        "UPDATE columns SET position = ? WHERE id = ?",
      );

      columns.forEach((item, index) => {
        updatePosition.run(index + 1, item.id);
      });
    });

    moveColumnTransaction();

    return res.json({
      message: "Column reordered successfully.",
    });
  } catch (error) {
    console.error("Column reordering failed:", error);

    return res.status(500).json({
      message: "Unable to reorder the column.",
    });
  }
}

// Delete a column and its tasks
export function deleteColumn(req, res) {
  const columnId = Number(req.params.id);

  // Validate column ID
  if (!Number.isSafeInteger(columnId) || columnId <= 0) {
    return res.status(400).json({
      message: "A valid column ID is required.",
    });
  }

  // Find the column
  const column = db
    .prepare("SELECT id, board_id FROM columns WHERE id = ?")
    .get(columnId);

  if (!column) {
    return res.status(404).json({
      message: "Column not found.",
    });
  }

  // Check board ownership
  const role = getBoardRole(column.board_id, req.user.id);

  if (role !== "owner") {
    return res.status(403).json({
      message: "Board owner permission is required.",
    });
  }

  try {
    const deleteColumnTransaction = db.transaction(() => {

      db.prepare(
        "DELETE FROM columns WHERE id = ?",
      ).run(columnId);

      // Reorder remaining columns
      const columns = db
        .prepare(
          `
          SELECT id
          FROM columns
          WHERE board_id = ?
          ORDER BY position ASC, id ASC
          `,
        )
        .all(column.board_id);

      const updatePosition = db.prepare(
        "UPDATE columns SET position = ? WHERE id = ?",
      );

      columns.forEach((item, index) => {
        updatePosition.run(index + 1, item.id);
      });
    });

    deleteColumnTransaction();

    return res.json({
      message: "Column and its tasks deleted successfully.",
    });
  } catch (error) {
    console.error("Column deletion failed:", error);

    return res.status(500).json({
      message: "Unable to delete the column.",
    });
  }
}

