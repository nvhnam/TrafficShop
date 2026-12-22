import { config as dotenvConfig } from "dotenv";
import { dbPool } from "../dbconfig.js";

// Configure dotenv
dotenvConfig();

export default class Record {
  static async createRecord(userId, typeOfChart, date) {
    try {
      const sql = `
        INSERT INTO record (user_id, typeOfChart, date)
        VALUES (?, ?, ?)
      `;
      const [result] = await dbPool.query(sql, [userId, typeOfChart, date]);

      return result.insertId; // Trả về ID của bản ghi mới được thêm vào
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  }
}
