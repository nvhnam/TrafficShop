import express from "express";
import { getRepository } from "../catalogue/index.js";

const catalogue = express.Router();

catalogue.get("/catalogue-info", async (req, res) => {
  try {
    const repository = await getRepository();
    res.json(await repository.info());
  } catch (error) {
    console.error("Error", error);
    res.status(500).send("Internal Server Error");
  }
});

export default catalogue;
