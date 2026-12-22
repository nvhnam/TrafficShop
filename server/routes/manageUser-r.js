import express from "express";
import bcrypt from "bcrypt";
import UserModel from "../models/manageUser-m.js";

const saltRounds = 10;
const ALLOWED = [
  "username",
  "email",
  "password",
  "age",
  "is_verified",
  "is_admin",
];

const pickUserFields = async (body = {}) => {
  const out = {};
  for (const key of ALLOWED) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  if (out.email !== undefined) {
    const email = out.email === null ? "" : String(out.email).trim();
    if (email) out.email = email.toLowerCase();
    else delete out.email;
  }
  // Never store an empty/NULL password via the admin API; hash anything else.
  if (!out.password) delete out.password;
  else out.password = await bcrypt.hash(String(out.password), saltRounds);
  for (const flag of ["is_verified", "is_admin"]) {
    if (out[flag] !== undefined) {
      out[flag] = out[flag] === true || out[flag] === 1 || out[flag] === "1" || out[flag] === "true" ? 1 : 0;
    }
  }
  return out;
};

// Response copy without the password hash.
const withoutPassword = ({ password, ...rest }) => rest;

const handleUser = express.Router();

handleUser.get("/users", async (req, res) => {
  try {
    const [users] = await UserModel.getAllUsers();
    res.json(users);
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

handleUser.post("/users", async (req, res) => {
  try {
    const newUser = await pickUserFields(req.body);
    if (!newUser.username || !newUser.email) {
      return res.status(400).json({ error: "username and email are required" });
    }
    const user = await UserModel.createUser(newUser);
    res.status(201).json(withoutPassword(user));
  } catch (error) {
    console.error("Error:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email already in use" });
    }
    res.status(500).json({ error: "Internal Server Error" });
  }
});

handleUser.delete("/users/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;
    await UserModel.deleteUser(user_id);
    res.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

handleUser.put("/users/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;
    const updatedUser = await pickUserFields(req.body);
    if (Object.keys(updatedUser).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }
    await UserModel.updateUser(user_id, updatedUser);
    res.json({ message: "User updated successfully" });
  } catch (error) {
    console.error("Error:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email already in use" });
    }
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default handleUser;
