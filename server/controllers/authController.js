import bcrypt from "bcryptjs";
import db from "../db.js";
import { publicUser, signToken } from "../middleware/auth.js";
import {
  trimmedVal,
  isValidEmail,
  isValidPassword,
} from "../utils/validators.js";

//register new user
export function register(req, res) {
  const name = trimmedVal(req.body?.name);
  const email = trimmedVal(req.body?.email).toLocaleLowerCase();
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (name.length < 2) {
    return res.status(400).json({
      message: "Please enter your name.",
    });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({
      message: "Please enter a valid email address.",
    });
  }
  if (!isValidPassword(password)) {
    return res.status(400).json({
      message: "Password must be at least 6 characters.",
    });
  }

  const existing = db
    .prepare("SELECT id, is_deleted FROM users WHERE email = ?")
    .get(email);

  if (existing && existing.is_deleted === 0) {
    return res.status(409).json({
      message: "An account with this email already exists.",
    });
  }

  //hash password
  try {
    const passwordHash = bcrypt.hashSync(password, 10);
    let userId;
    const wasReactivated = existing?.is_deleted === 1;

    if (existing && existing.is_deleted === 1) {
      //soft deleted account
      //reactivate

      db.prepare(
        `
        UPDATE users 
        SET name = ?,
          password_hash = ?,
          is_deleted = 0,
          deleted_at = NULL
        WHERE id = ?
      `,
      ).run(name, passwordHash, existing.id);

      userId = existing.id;
    } else {
      //create new account
      const result = db
        .prepare(
          `
          INSERT INTO users (name, email, password_hash)
          VALUES (?, ?, ?)
        `,
        )
        .run(name, email, passwordHash);

      userId = result.lastInsertRowid;
    }

    const created = db
      .prepare(
        `
        SELECT id, name, email, created_at
        FROM users
        WHERE id = ? AND is_deleted = 0
      `,
      )
      .get(userId);

    return res.status(201).json({
      token: signToken(created),
      user: publicUser(created),
      message: wasReactivated
        ? "Your previous account has been reactivated."
        : "Account created successfully.",
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Registration failed.",
    });
  }
}

//Login
export function login(req, res) {
  const email = trimmedVal(req.body?.email).toLocaleLowerCase();
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";
  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required!",
    });
  }
  const user = db
    .prepare(
      `
      SELECT * 
      FROM users
      WHERE email = ? AND is_deleted = 0
    `,
    )
    .get(email);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({
      message: "Invalid email or password.",
    });
  }

  return res.json({
    token: signToken(user),
    user: publicUser(user),
  });
}

export function getCurrentUser(req, res) {
  return res.json({
    user: publicUser(req.user),
  });
}

export function getRecentUsers(req, res) {
  const users = db
    .prepare(
      `
      SELECT id, name, email
      FROM users
      WHERE is_deleted = 0
      ORDER BY created_at DESC, id DESC
      LIMIT 2
    `,
    )
    .all();

  return res.json({ users });
}

// Soft-delete the currently authenticated user's account
export function deleteAccount(req, res) {
  try {
    const userId = req.user.id;

    const result = db.transaction(() => {
      // Prevent deletion if the user owns any boards
      const ownedBoards = db
        .prepare(
          `
          SELECT id, name
          FROM boards
          WHERE owner_id = ?
        `,
        )
        .all(userId);

      if (ownedBoards.length > 0) {
        return "owns_boards";
      }

      // Remove the user from task assignments
      db.prepare(
        `
        UPDATE tasks
        SET assignee_id = NULL
        WHERE assignee_id = ?
      `,
      ).run(userId);

      // Soft-delete the account
      db.prepare(
        `
        UPDATE users
        SET is_deleted = 1,
            deleted_at = CURRENT_TIMESTAMP
        WHERE id = ? AND is_deleted = 0
      `,
      ).run(userId);

      return "deleted";
    })();

    if (result === "owns_boards") {
      return res.status(409).json({
        message:
          "You must transfer ownership or delete your boards before deleting your account.",
      });
    }

    return res.json({
      message: "Account deleted successfully.",
    });
  } catch (error) {
    console.error("Account deletion failed:", error);

    return res.status(500).json({
      message: "Account deletion failed.",
    });
  }
}
