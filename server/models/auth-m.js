import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { dbPool } from "../dbconfig.js";
import { config as dotenvConfig } from "dotenv";
import sendVerificationMail from "../config/nodeMailerConfig.js";
import crypto from "crypto";

dotenvConfig();

const saltRounds = 10;
// Valid bcrypt hash of a random string, used only for constant-ish timing.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", saltRounds);

export const sanitizeUser = (row) =>
  row
    ? {
        user_id: row.user_id,
        username: row.username,
        email: row.email,
        age: row.age,
        is_verified: row.is_verified,
        is_admin: row.is_admin,
      }
    : row;

export default class User {
  constructor(username, email, password) {
    this.username = username;
    this.email = email;
    this.password = password;
  }

  static async registerUser(username, email, password) {
    try {
      email = String(email).trim().toLowerCase();
      const checkExist = `SELECT * FROM user WHERE username = ? OR email = ?`;
      const [results] = await dbPool.query(checkExist, [username, email]);
      const existingUser = results[0];

      if (existingUser) {
        return { status: 401, error: "Username or email already exists" };
      }

      const token = crypto.randomBytes(32).toString("hex");

      const hashedPassword = await bcrypt.hash(password, saltRounds);
      const sql = `INSERT INTO user (username, email, password, verification_token) VALUES (?, ?, ?, ?)`;
      const [newUser] = await dbPool.query(sql, [
        username,
        email,
        hashedPassword,
        token,
      ]);

      await sendVerificationMail(email, username, token);

      return {
        status: 200,
        message:
          "Registration successful! Check your email to verify your account.",
      };
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return { status: 401, error: "Username or email already exists" };
      }
      console.error("Error registering user:", error);
      throw error;
    }
  }

  static async loginUser(email, password) {
    const thePassword = password;
    try {
      const query = `SELECT * FROM user WHERE email = ?`;
      const [results] = await dbPool.query(query, [email]);
      const user = results[0];
      const invalid = { status: 401, message: "Invalid email or password" };

      if (!user || !user.password) {
        // Dummy compare to reduce timing differences.
        await bcrypt.compare(String(thePassword), DUMMY_HASH);
        return invalid;
      }

      const checkPassword = await bcrypt.compare(
        String(thePassword),
        user.password
      );
      if (!checkPassword) {
        return invalid;
      }

      if (!user.is_verified) {
        return { status: 403, message: "Please verify your email first" };
      }

      // Tạo JWT token khi đăng nhập thành công
      const token = this.generateToken(user.user_id);

      return { status: 200, other: sanitizeUser(user), token: token };
    } catch (error) {
      console.error("Error logging in user:", error);
      throw error;
    }
  }

  static async getUserByUsername(username) {
    try {
      const query = `SELECT * FROM user WHERE username = ?`;
      const [results] = await dbPool.query(query, [username]);
      return results[0];
    } catch (error) {
      console.error("Error fetching user by username:", error);
      throw error;
    }
  }

  static generateToken(userId) {
    return jwt.sign({ userId }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });
  }
}
