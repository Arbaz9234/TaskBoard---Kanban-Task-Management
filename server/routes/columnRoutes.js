import { Router } from "express";

import { deleteColumn, moveColumn, renameColumn } from "../controllers/columnController.js";

import { authenticate } from "../middleware/auth.js";

const router = Router();

router.put("/:id", authenticate, renameColumn);
router.patch("/:id/move", authenticate, moveColumn);
router.delete("/:id", authenticate, deleteColumn);

export default router;
