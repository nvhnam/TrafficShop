import { dbPool } from "../dbconfig.js";
import { getRepository } from "../catalogue/index.js";
import { toCategoryRow } from "../catalogue/db-rows.js";

async function readOnlyRepository() {
  const repository = await getRepository();
  return (await repository.info()).readOnly ? repository : null;
}

export default class CategoryModel {
  static async newCategory({ product_id, level_0 }) {
    try {
      const sql = "INSERT INTO category (product_id, level_0) VALUES (?, ?)";
      await dbPool.query(sql, [product_id, level_0]);
      (await getRepository()).invalidate();
      return { message: "Category added successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getAllCategory() {
    try {
      const frozen = await readOnlyRepository();
      if (frozen) return (await frozen.all()).map(toCategoryRow);
      const sql = "SELECT * FROM category";
      const [results] = await dbPool.query(sql);
      return results;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getCategoryByProductId(product_id) {
    try {
      const frozen = await readOnlyRepository();
      if (frozen) {
        const p = await frozen.byId(product_id);
        return p ? [toCategoryRow(p)] : [];
      }
      const [results] = await dbPool.query(
        "SELECT * FROM category WHERE product_id = ?",
        [product_id]
      );
      return results;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async updateCategory(product_id, { level_0 }) {
    try {
      const sql = "UPDATE category SET level_0 = ? WHERE product_id = ?";
      await dbPool.query(sql, [level_0, product_id]);
      (await getRepository()).invalidate();
      return { message: "Category updated successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async deleteCategory(product_id) {
    try {
      await dbPool.query("DELETE FROM category WHERE product_id = ?", [
        product_id,
      ]);
      (await getRepository()).invalidate();
      return { message: "Category deleted successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
}
