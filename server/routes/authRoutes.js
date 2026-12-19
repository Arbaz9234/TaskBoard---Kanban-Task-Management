import { Router } from "express";

import {
  register,
  login,
  getCurrentUser,
  getRecentUsers,
  deleteAccount,
} from "../controllers/authController.js";

import { authenticate } from "../middleware/auth.js";

const router = Router();

//Routes
router.post("/register", register);
router.post("/login", login);

//Protected routes
router.get("/me", authenticate, getCurrentUser);
router.delete("/me", authenticate, deleteAccount);
//Public route
router.get("/recent-users", getRecentUsers);

export default router;
