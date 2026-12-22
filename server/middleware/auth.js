import jwt from "jsonwebtoken";
import { dbPool } from "../dbconfig.js";

// Verifies the Bearer token. Returns the userId, or null after sending a 401.
function authenticate(req, res) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res
      .status(401)
      .json({ status: "error", message: "Authentication required" });
    return null;
  }
  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (!payload || !payload.userId) {
      throw new Error("Missing userId");
    }
    req.auth = { userId: payload.userId };
    return payload.userId;
  } catch (error) {
    res
      .status(401)
      .json({ status: "error", message: "Invalid or expired token" });
    return null;
  }
}

// Sets req.auth when the request carries a valid Bearer token. Without a token,
// or with an expired or invalid one, the request goes on as a guest. Used by the
// assistant, which also serves shoppers who are not logged in.
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (match) {
    try {
      const payload = jwt.verify(match[1], process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
      if (payload && payload.userId) req.auth = { userId: payload.userId };
    } catch (error) {
      // Go on as a guest.
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (authenticate(req, res) === null) return;
  next();
}

export async function requireAdmin(req, res, next) {
  const userId = authenticate(req, res);
  if (userId === null) return;
  try {
    const [rows] = await dbPool.query(
      "SELECT is_admin FROM user WHERE user_id = ?",
      [userId]
    );
    if (!rows.length || !rows[0].is_admin) {
      return res.status(403).json({ status: "error", message: "Admin only" });
    }
    next();
  } catch (error) {
    console.error("Error checking admin", error);
    res.status(500).json({ status: "error", message: "Internal Server Error" });
  }
}
