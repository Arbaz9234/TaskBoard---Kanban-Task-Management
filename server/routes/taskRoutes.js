import { Router } from "express";

import {
  createComment,
  createTask,
  deleteComment,
  deleteTask,
  getTaskById,
  moveTask,
  updateTask,
} from "../controllers/taskController.js";

import { authenticate } from "../middleware/auth.js";

const router = Router();

router.post("/columns/:id/tasks", authenticate, createTask); // Create task
router.get("/tasks/:id", authenticate, getTaskById); // Get task
router.put("/tasks/:id", authenticate, updateTask); // Update task
router.patch("/tasks/:id/move", authenticate, moveTask); // Move or reorder task
router.delete("/tasks/:id", authenticate, deleteTask); // Delete task
router.post("/tasks/:id/comments", authenticate, createComment); // Create comment
router.delete("/comments/:id", authenticate, deleteComment);
export default router;
