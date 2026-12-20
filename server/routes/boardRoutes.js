import { Router } from "express";
import {
  getBoards,
  createBoard,
  getBoardById,
  updateBoard,
  deleteBoard,
  addBoardMember,
  removeBoardMember,
  leaveBoard,
} from "../controllers/boardController.js";
import { getBoardTasks } from "../controllers/taskController.js";
import { authenticate } from "../middleware/auth.js";
import {
  requireBoardAccess,
  requireBoardOwner,
} from "../middleware/boardAccess.js";
import { createColumn } from "../controllers/columnController.js";

const router = Router();

router.get("/", authenticate, getBoards);
router.post("/", authenticate, createBoard);
router.get("/:id", authenticate, requireBoardAccess, getBoardById);
router.get("/:id/tasks", authenticate, requireBoardAccess, getBoardTasks);
router.put("/:id", authenticate, requireBoardOwner, updateBoard);
router.delete("/:id", authenticate, requireBoardOwner, deleteBoard);
router.post("/:id/members", authenticate, requireBoardOwner, addBoardMember);
router.delete("/:id/members/me", authenticate, requireBoardAccess, leaveBoard);
router.delete(
  "/:id/members/:userId",
  authenticate,
  requireBoardOwner,
  removeBoardMember,
);
// Columns
router.post("/:id/columns", authenticate, requireBoardAccess, createColumn);
export default router;
