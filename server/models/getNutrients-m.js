import { getRepository } from "../catalogue/index.js";
import { toNutrientRow } from "../catalogue/db-rows.js";

export default class Nutrients {
  static async getAllNutrients() {
    try {
      const repository = await getRepository();
      const products = await repository.all();
      return products.map(toNutrientRow);
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
}
