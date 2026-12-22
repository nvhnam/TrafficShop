import { getRepository } from "../catalogue/index.js";
import { toListItem, toProductRow, toNutrientRow, toProductNutrientRow } from "../catalogue/db-rows.js";

export default class Product {
  constructor(product_id) {
    this.product_id = product_id;
  }

  static async getProductDetail(id) {
    try {
      const repository = await getRepository();
      const product = await repository.byId(id);
      if (!product) throw new Error("Product item not found");
      return toProductRow(product);
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getProduct() {
    try {
      const repository = await getRepository();
      const products = await repository.all();
      return products.map((p) => ({
        product_id: p.id,
        product_name: p.name,
        img: p.img,
        price: toProductRow(p).price,
      }));
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getProductNutrients(id) {
    try {
      const repository = await getRepository();
      const product = await repository.byId(id);
      return product ? toProductNutrientRow(product) : undefined;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getProductsNutrients(id) {
    try {
      const repository = await getRepository();
      const product = await repository.byId(id);
      return product ? toNutrientRow(product) : undefined;
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getCategory() {
    try {
      const repository = await getRepository();
      const groups = await repository.groups();
      return groups.map((level_0) => ({ level_0 }));
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getProductsByFoodGroup(level0) {
    try {
      const repository = await getRepository();
      const { items } = await repository.list({ level0 });
      return items.map(toListItem);
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }

  static async getFilteredProductNutrients(
    fat,
    saturates,
    sugars,
    salt,
    category,
    currentPage,
    limit
  ) {
    try {
      const repository = await getRepository();
      const { items, total } = await repository.list({
        fat,
        saturates,
        sugars,
        salt,
        category,
        currentPage,
        limit,
      });
      const limitNum = parseInt(limit, 10);
      const totalPages = limitNum ? Math.ceil(total / limitNum) : 1;
      return { results: items.map(toListItem), totalPages };
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
}
