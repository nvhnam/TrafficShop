import express from "express";
import Record from "../models/record-m.js";
import { requireAuth } from "../middleware/auth.js";

const recordChoice = express.Router();

recordChoice.post("/rating", requireAuth, async (req, res) => {
  try {
    const { typeOfChart, date } = req.body;
    const recordId = await Record.createRecord(
      req.auth.userId,
      typeOfChart,
      date
    );
    res.status(201).json({ message: "Record created successfully", recordId });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ error: "Error creating record" });
  }
});

export default recordChoice;
