import { Router } from "express";

import {
  register,
  login,
  getCurrentUser,
  getRecentUsers,
} from "../controllers/authController.js";

import { authenticate } from "../middleware/auth.js";

const router = Router();

//Routes
router.post("/register", register);
router.post("/login", login);

//Protected routes
router.get("/me", authenticate, getCurrentUser);

//Public route
router.get("/recent-users", getRecentUsers);

export default router;
