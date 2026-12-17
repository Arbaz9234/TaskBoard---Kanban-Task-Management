import { Router } from "express";
import { getBoards, createBoard } from "../controllers/boardController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.get("/", authenticate, getBoards);
router.post("/", authenticate, createBoard);
export default router;
