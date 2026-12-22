import { dbPool } from "../dbconfig.js";
import { getRepository } from "../catalogue/index.js";
import { buildCartView, toProductRow } from "../catalogue/db-rows.js";

const NO_REFERENCED_ROW = 1452;

async function loadCart(userId) {
  const [lines] = await dbPool.query(
    `SELECT product_id, quantity FROM cart WHERE user_id = ?`,
    [userId]
  );
  const repository = await getRepository();
  const products = await repository.byIds(lines.map((l) => l.product_id));
  return { lines, products };
}

export default class Cart {
  static async getUserCart(userId) {
    try {
      const { lines, products } = await loadCart(userId);
      const cartItems = lines
        .filter((l) => products.has(Number(l.product_id)))
        .map((l) => ({
          ...toProductRow(products.get(Number(l.product_id))),
          quantity: l.quantity,
        }));

      if (!cartItems.length) {
        return { status: "error", message: "Cart is empty" };
      }
      return { status: "success", cartItems: cartItems };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getUserCartWithNutrients(userId) {
    try {
      const { lines, products } = await loadCart(userId);
      const { cartItems, totalNutrition, totalPrice } = buildCartView(lines, products);
      return {
        status: "success",
        cartItems,
        totalNutrition,
        totalPrice,
      };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async postUserCart(userId, productId) {
    if (!userId || !productId) {
      return {
        status: "error",
        message: "User ID and Product ID are required",
      };
    }
    try {
      const repository = await getRepository();
      if (!(await repository.byId(productId))) {
        return { status: 404, message: "Product not found" };
      }
      const checkQuery = `SELECT * FROM cart WHERE user_id = ? AND product_id = ?`;
      const [existingCartItem] = await dbPool.query(checkQuery, [
        userId,
        productId,
      ]);

      if (existingCartItem.length > 0) {
        const updateQuery = `UPDATE cart SET quantity = quantity + 1 WHERE user_id = ? AND product_id = ?`;
        await dbPool.query(updateQuery, [userId, productId]);
      } else {
        const insertQuery = `INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, 1)`;
        await dbPool.query(insertQuery, [userId, productId]);
      }
      return {
        status: 200,
        message: "Product added to cart successfully",
      };
    } catch (error) {
      const refused = error?.errno === NO_REFERENCED_ROW || error?.code === "ER_NO_REFERENCED_ROW_2";
      if (refused && String(error?.sqlMessage ?? "").includes("fk_product_cart")) {
        return {
          status: 409,
          message: "Cart cannot store this product",
        };
      }
      console.error("Error adding product to cart:", error);
      return { error: "Internal server error" };
    }
  }

  static async removeProductFromCart(userId, productId) {
    const query = `DELETE FROM cart WHERE user_id = ? AND product_id = ?`;
    const [result] = await dbPool.query(query, [userId, productId]);
    return result;
  }
}
