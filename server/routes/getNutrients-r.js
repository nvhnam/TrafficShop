import express from "express";
const getNutrients = express.Router();

import { requireAuth } from "../middleware/auth.js";
import Nutrients from "../models/getNutrients-m.js";
import Cart from "../models/getCart-m.js";

getNutrients.get("/nutrients", async (req, res) => {
  try {
    const nutrients = await Nutrients.getAllNutrients();
    res.json(nutrients);
  } catch (error) {
    console.error("Error", error);
    res.status(500).send("Internal Server Error");
  }
});

getNutrients.get("/nutrients/:userId", requireAuth, async (req, res) => {
  const { userId } = req.params;
  if (String(userId) !== String(req.auth.userId)) {
    return res.status(403).json({ status: "error", message: "Forbidden" });
  }

  try {
    const cart = await Cart.getUserCartWithNutrients(userId);

    if (!cart.cartItems.length) {
      return res.status(404).json({ message: "Cart is empty." });
    }

    res.json({ totalNutrition: cart.totalNutrition });
  } catch (error) {
    console.error("Error fetching nutrition data", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

export default getNutrients;
