import db from "../db.js";

//get user's role
export function getBoardRole(boardId, userId) {
  const row = db
    .prepare(
      `
        SELECT role
        FROM board_members
        WHERE board_id = ? AND user_id = ?
      `,
    )
    .get(boardId, userId);
  return row?.role || null;
}

//check if user has access to board if exists
export function requireBoardAccess(req, res, next) {
  const boardId = Number(req.params.boardId || req.params.id);

  //check boardId is valid
  if (!Number.isSafeInteger(boardId) || boardId <= 0) {
    return res.status(400).json({
      message: "Invalid board ID.",
    });
  }

  //check if board exists
  const board = db
    .prepare(
      `
        SELECT id
        FROM boards
        WHERE id = ?
      `,
    )
    .get(boardId);

  if (!board) {
    return res.status(404).json({
      message: "Board not found.",
    });
  }

  //check if user has access to board
  const role = getBoardRole(boardId, req.user.id);
  if (!role) {
    return res.status(403).json({
      message: "You do not have access to this board.",
    });
  }

  //attach user role to request object
  req.boardRole = role;
  return next();
}

//Allow only board owners
export function requireBoardOwner(req, res, next) {
  return requireBoardAccess(req, res, () => {
    if (req.boardRole !== "owner") {
      return res.status(403).json({
        message: "Board owner permission is required.",
      });
    }
    return next();
  });
}
