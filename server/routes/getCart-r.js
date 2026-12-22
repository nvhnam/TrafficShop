import express from "express";
const getCart = express.Router();

import Cart from "../models/getCart-m.js";
import { requireAuth } from "../middleware/auth.js";

const forbidden = (res) =>
  res.status(403).json({ status: "error", message: "Forbidden" });

getCart.get("/cart/:userId", requireAuth, async (req, res) => {
  try {
    if (String(req.params.userId) !== String(req.auth.userId)) {
      return forbidden(res);
    }
    const userId = req.params.userId;
    const cart = await Cart.getUserCart(userId);
    res.json({ status: cart.status, cartItem: cart.cartItems });
  } catch (error) {
    console.error("Error", error);
    res.status(500).send("Internal Server Error");
  }
});

getCart.get("/cart-with-nutrients/:userId", requireAuth, async (req, res) => {
  try {
    if (String(req.params.userId) !== String(req.auth.userId)) {
      return forbidden(res);
    }
    const userId = req.params.userId;
    const cart = await Cart.getUserCartWithNutrients(userId);
    res.json({
      status: cart.status,
      cartItem: cart.cartItems,
      totalNutrition: cart.totalNutrition,
      totalPrice: cart.totalPrice,
    });
  } catch (error) {
    console.error("Error", error);
    res.status(500).send("Internal Server Error");
  }
});

getCart.post("/cart/add", requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const productId = req.body.productId;

    const cart = await Cart.postUserCart(userId, productId);
    console.log("Added cart in backend: ", cart.status, cart.message);
    if (cart.status === 404 || cart.status === 409) {
      return res.status(cart.status).json({ message: cart.message });
    }
    res.json(cart);
  } catch (error) {
    console.error("Error", error);
    res.status(500).send("Internal Server Error");
  }
});

getCart.delete("/cart/:userId/:productId", requireAuth, async (req, res) => {
  const { userId, productId } = req.params;

  try {
    if (String(req.params.userId) !== String(req.auth.userId)) {
      return forbidden(res);
    }
    await Cart.removeProductFromCart(userId, productId);
    res.status(200).send("Product removed successfully");
  } catch (error) {
    console.error("Error removing product from cart", error);
    res.status(500).send("Internal Server Error");
  }
});

export default getCart;
