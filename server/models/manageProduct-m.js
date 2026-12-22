import { dbPool } from "../dbconfig.js";
import { getRepository } from "../catalogue/index.js";
import { toProductRow } from "../catalogue/db-rows.js";

async function readOnlyRepository() {
  const repository = await getRepository();
  return (await repository.info()).readOnly ? repository : null;
}

export default class ProductModel {
  static async getAllProducts() {
    try {
      const frozen = await readOnlyRepository();
      if (frozen) return (await frozen.all()).map(toProductRow);
      const sql = "SELECT * FROM product";
      const [results] = await dbPool.query(sql);
      return results;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
  static async newProduct({
    product_id,
    product_name,
    brand,
    ingredients,
    img,
    img_small,
    origin,
  }) {
    try {
      const sql =
        "INSERT INTO product (product_id, product_name, brand, ingredients, img, img_small, origin) VALUES (?, ?, ?, ?, ?, ?, ?)";
      const [result] = await dbPool.query(sql, [
        product_id,
        product_name,
        brand,
        ingredients,
        img,
        img_small,
        origin,
      ]);
      (await getRepository()).invalidate();
      return result;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async updateProduct(
    product_id,
    { product_name, brand, ingredients, img, img_small, origin }
  ) {
    try {
      const sql =
        "UPDATE product SET product_id = ?, product_name = ?, brand = ?, ingredients = ?, img = ?, img_small = ?, origin = ? WHERE product_id = ?";
      await dbPool.query(sql, [
        product_id,
        product_name,
        brand,
        ingredients,
        img,
        img_small,
        origin,
        product_id,
      ]);
      (await getRepository()).invalidate();
      return { message: "Product updated successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async deleteProduct(product_id) {
    try {
      await dbPool.query("DELETE FROM product WHERE product_id = ?", [
        product_id,
      ]);
      (await getRepository()).invalidate();
      return { message: "Product deleted successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
}
