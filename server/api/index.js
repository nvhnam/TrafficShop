import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import cookieSession from "cookie-session";
import { config as dotenvConfig } from "dotenv";
import { SESSION_SECRET } from "../config/sessionSecret.js";

dotenvConfig();

const PORT = process.env.PORT;
const CLIENT_PORT = process.env.CLIENT_PORT;
const CLIENT_URL = process.env.CLIENT_URL || `http://localhost:${CLIENT_PORT}`;

const app = express();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(express.json());
app.use(
  cors({
    origin: `${CLIENT_URL || `http://localhost:${CLIENT_PORT}`}`,
    credentials: true,
    methods: "GET,POST,PUT,DELETE,OPTIONS",
    allowedHeaders: "Content-Type, Authorization",
  })
);

app.use(
  cookieSession({
    name: "session",
    keys: [SESSION_SECRET],
    maxAge: 24 * 60 * 60 * 1000,
    sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
    secure: process.env.NODE_ENV === "production" ? true : false,
    httpOnly: true,
  })
);

app.use(cookieParser());

// Get all products in "product" table for UI
import { requireAdmin } from "../middleware/auth.js";
import getProduct from "../routes/getProduct-r.js";
app.use("/", getProduct);
import getNutrients from "../routes/getNutrients-r.js";
app.use("/", getNutrients);

import catalogue from "../routes/catalogue-r.js";
app.use("/", catalogue);

// Shop assistant
import assistant from "../routes/assistant-r.js";
app.use("/", assistant);

// Get cart
import getCart from "../routes/getCart-r.js";
app.use("/", getCart);

// User
import authUser from "../routes/auth-r.js";
app.use("/auth", authUser);

import oauth2User from "../routes/oauth2-r.js";
app.use("/", oauth2User);

// Admin
import handleProduct from "../routes/manageProduct-r.js";
app.use("/mng-product", requireAdmin, handleProduct);

import handleNutrients from "../routes/manageNutrients-r.js";
app.use("/mng-nutrients", requireAdmin, handleNutrients);

import handleCategory from "../routes/manageCategory-r.js";
app.use("/mng-category", requireAdmin, handleCategory);

import handleRecord from "../routes/manageRecord-r.js";
app.use("/mng-record", requireAdmin, handleRecord);

import handleUser from "../routes/manageUser-r.js";
app.use("/mng-user", requireAdmin, handleUser);

import recordChoice from "../routes/record-r.js";
app.use("/record", recordChoice);

// Enable this for local dev use
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

export default app;
