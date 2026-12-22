import { dbPool } from "../dbconfig.js";
import { getRepository } from "../catalogue/index.js";
import { toNutrientRow } from "../catalogue/db-rows.js";

async function readOnlyRepository() {
  const repository = await getRepository();
  return (await repository.info()).readOnly ? repository : null;
}

export default class NutrientsModel {
  static async getAllNutrients() {
    try {
      const frozen = await readOnlyRepository();
      if (frozen) return (await frozen.all()).map(toNutrientRow);
      const sql = "SELECT * FROM nutrient";
      const [results] = await dbPool.query(sql);
      return results;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
  static async newNutrients({
    product_id,
    pack_size,
    serving_size,
    energy,
    calories,
    fat,
    saturates,
    sugars,
    salt,
  }) {
    try {
      const sql =
        "INSERT INTO nutrient (product_id, pack_size, serving_size, energy, calories, fat, saturates, sugars, salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
      await dbPool.query(sql, [
        product_id,
        pack_size,
        serving_size,
        energy,
        calories,
        fat,
        saturates,
        sugars,
        salt,
      ]);
      (await getRepository()).invalidate();
      return { message: "Nutrients added successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getNutrientsByProductId(product_id) {
    try {
      const frozen = await readOnlyRepository();
      if (frozen) {
        const p = await frozen.byId(product_id);
        return p ? [toNutrientRow(p)] : [];
      }
      const [results] = await dbPool.query(
        "SELECT * FROM nutrient WHERE product_id = ?",
        [product_id]
      );
      return results;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async updateNutrients(
    product_id,
    { pack_size, serving_size, energy, calories, fat, saturates, sugars, salt }
  ) {
    try {
      const sql =
        "UPDATE nutrient SET pack_size = ?, serving_size = ?, energy = ?, calories = ?, fat = ?, saturates = ?, sugars = ?, salt = ? WHERE product_id = ?";
      await dbPool.query(sql, [
        pack_size,
        serving_size,
        energy,
        calories,
        fat,
        saturates,
        sugars,
        salt,
        product_id,
      ]);
      (await getRepository()).invalidate();
      return { message: "Nutrients updated successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async deleteNutrients(product_id) {
    try {
      await dbPool.query("DELETE FROM nutrient WHERE product_id = ?", [
        product_id,
      ]);
      (await getRepository()).invalidate();
      return { message: "Nutrients deleted successfully" };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
}
