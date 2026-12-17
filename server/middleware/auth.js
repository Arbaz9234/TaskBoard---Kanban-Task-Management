import jwt from "jsonwebtoken";
import db from "../db.js";

const JWT_SECRET = process.env.JWT_SECRET;

// stop server if secret is missing
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not configured.");
}

//Generate JWT token
export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    JWT_SECRET,
    { expiresIn: "12h" },
  );
}

//Return public info
export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.created_at,
  };
}

//verify jwt

export function authenticate(req, res, next) {
  const header = req.headers.authorization || "";

  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({
      message: "Authentication required.",
    });
  }

  //Verify JWT
  let payload;

  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (error) {
    console.error("JWT verification failed:", error.message);

    return res.status(401).json({
      message: "Invalid or expired token.",
    });
  }

  // Check the user in the database
  try {
    const user = db
      .prepare(
        `
        SELECT id, name, email, created_at
        FROM users
        WHERE id = ? AND is_deleted = 0
      `,
      )
      .get(payload.id);

    if (!user) {
      return res.status(401).json({
        message: "Invalid authentication token.",
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error("Database lookup failed:", error);

    return res.status(500).json({
      message: "Authentication check failed.",
    });
  }
}
