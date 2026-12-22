import express from "express";
import passport from "passport";
import cors from "cors";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { dbPool } from "../dbconfig.js";
import cookieSession from "cookie-session";
import User, { sanitizeUser } from "../models/auth-m.js";
import { SESSION_SECRET } from "../config/sessionSecret.js";

const CLIENT_PORT = process.env.CLIENT_PORT;
const CLIENT_URL = process.env.CLIENT_URL || `http://localhost:${CLIENT_PORT}`;
const SERVER_PORT = process.env.PORT;
const SERVER_URL = process.env.BACKEND_URL || `http://localhost:${SERVER_PORT}`;
const USER_PROFILE_URL = process.env.USER_PROFILE_URL;

const oauth2User = express.Router();

oauth2User.use(
  cors({
    origin: `${CLIENT_URL || `http://localhost:${CLIENT_PORT}`}`,
    credentials: true,
    methods: "GET,POST,PUT,DELETE,OPTIONS",
    allowedHeaders: "Content-Type, Authorization",
  })
);

oauth2User.use(
  cookieSession({
    name: "session",
    keys: [SESSION_SECRET],
    maxAge: 24 * 60 * 60 * 1000,
    sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
    secure: process.env.NODE_ENV === "production" ? true : false,
    httpOnly: true,
  })
);

oauth2User.use((req, res, next) => {
  if (req.session) {
    if (typeof req.session.regenerate !== "function") {
      req.session.regenerate = (callback) => {
        if (typeof callback === "function") callback();
      };
    }
    if (typeof req.session.save !== "function") {
      req.session.save = (callback) => {
        if (typeof callback === "function") callback();
      };
    }
  }
  next();
});

oauth2User.use(passport.initialize());
oauth2User.use(passport.session());

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `/auth/google/callback`,
      userProfileURL: USER_PROFILE_URL,
      state: true,
    },
    async (accessToken, refreshToken, profile, done) => {
      let user = null;
      let err = null;
      try {
        const email = String(profile.emails?.[0]?.value ?? "")
          .trim()
          .toLowerCase();
        const emailVerified =
          profile.emails?.[0]?.verified === true ||
          profile.emails?.[0]?.verified === "true" ||
          profile._json?.email_verified === true ||
          profile._json?.verified_email === true;

        const checkExist = "SELECT * FROM user WHERE google_id = ? LIMIT 1";
        const [results] = await dbPool.query(checkExist, [profile.id]);

        if (results.length > 0) {
          user = results[0];
        } else if (email && emailVerified) {
          const [byEmail] = await dbPool.query(
            "SELECT * FROM user WHERE email = ? LIMIT 1",
            [email]
          );
          if (byEmail.length > 0) {
            const existing = byEmail[0];
            // Already linked to a different Google account: refuse.
            if (!existing.google_id) {
              let linkedOk = false;
              try {
                let result;
                if (existing.is_verified) {
                  [result] = await dbPool.query(
                    "UPDATE user SET google_id = ? WHERE user_id = ? AND google_id IS NULL",
                    [profile.id, existing.user_id]
                  );
                } else {
                  // Google proved email ownership; drop the unverified password
                  // so a pre-registered stranger's password can't be used.
                  [result] = await dbPool.query(
                    "UPDATE user SET google_id = ?, is_verified = 1, password = NULL, verification_token = NULL WHERE user_id = ? AND google_id IS NULL",
                    [profile.id, existing.user_id]
                  );
                }
                linkedOk = result.affectedRows === 1;
              } catch (linkErr) {
                if (linkErr?.code !== "ER_DUP_ENTRY") throw linkErr;
              }
              if (linkedOk) {
                const [linked] = await dbPool.query(
                  "SELECT * FROM user WHERE user_id = ? LIMIT 1",
                  [existing.user_id]
                );
                user = linked[0] || null;
              }
            }
          } else {
            try {
              await dbPool.query(
                "INSERT INTO user (username, email, google_id, is_verified) VALUES (?, ?, ?, 1)",
                [profile.displayName, email, profile.id]
              );
            } catch (insertErr) {
              // Race: another request created the row meanwhile.
              if (insertErr?.code !== "ER_DUP_ENTRY") throw insertErr;
            }
            const [newUser] = await dbPool.query(checkExist, [profile.id]);
            user = newUser[0] || null;
          }
        }
      } catch (error) {
        err = error;
      }
      return err ? done(err, null) : done(null, user || false);
    }
  )
);

passport.serializeUser((user, done) => {
  done(null, sanitizeUser(user));
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

oauth2User.get(
  "/auth/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

oauth2User.get(
  "/auth/google/callback",
  passport.authenticate("google", {
    successRedirect: `${CLIENT_URL || `http://localhost:${CLIENT_PORT}`}`,
    failureRedirect: `${CLIENT_URL || `http://localhost:${CLIENT_PORT}`}/login?error=google_link`,
  })
);

oauth2User.get("/profile", async (req, res) => {
  try {
    if (req.user?.user_id) {
      const [rows] = await dbPool.query(
        "SELECT * FROM user WHERE user_id = ?",
        [req.user.user_id]
      );
      const row = rows[0];
      if (row) {
        return res.status(200).json({
          user: sanitizeUser(row),
          token: User.generateToken(row.user_id),
        });
      }
    }
    res.status(401).json({ status: "error", message: "Not authenticated" });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

oauth2User.post("/logout", (req, res) => {
  req.session = null;
  res.clearCookie("session");
  res.json({ message: "Logout successful" });
});

export default oauth2User;
