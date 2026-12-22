import { useState, useEffect } from "react";
import { api } from "../../../utils/api";

const split = (input) => {
  if (typeof input !== "string" && typeof input !== "number") {
    return { value: null, unit: null };
  }
  const match = String(input).match(/([\d.]+)([a-zA-Z]+)/);
  if (match) {
    const value = parseFloat(match[1]);
    if (Number.isFinite(value) && value > 0) {
      return { value, unit: match[2].toLowerCase() };
    }
  }
  return { value: null, unit: null };
};

const convert = (value, unit) => {
  if (value == null || !unit) return { value: null, unit: null };
  if (unit === "kg") {
    value *= 1000;
    unit = "grams";
  } else if (unit === "l" || unit === "litre") {
    value *= 1000;
    unit = "ml";
  } else if (unit === "g" || unit === "gr" || unit === "gram") {
    unit = "grams";
  } else if (unit === "oz") {
    value *= 28.3495;
    unit = "grams";
  } else if (unit === "lbs" || unit === "lb") {
    value *= 453.592;
    unit = "grams";
  }
  return { value, unit };
};

const derive = (nutrition_data) => {
  const packSizeData = split(nutrition_data.pack_size);
  const servingSizeData = split(nutrition_data.serving_size);

  const packConverted = convert(packSizeData.value, packSizeData.unit);
  const servingConverted = convert(servingSizeData.value, servingSizeData.unit);

  const packKnown = packConverted.value != null;
  const servingKnown = servingConverted.value != null;
  const fallbackUnit = packConverted.unit || "grams";

  const packSize = packKnown ? packConverted.value : 100;
  const packUnit = packKnown ? packConverted.unit : fallbackUnit;
  const servingSize = servingKnown ? servingConverted.value : 100;
  const servingUnit = servingKnown ? servingConverted.unit : fallbackUnit;

  // khối lượng chất trong 100 g or 100 ml
  const wOneHundredGram = {
    Fat: nutrition_data.fat,
    Saturates: nutrition_data.saturates,
    Sugars: nutrition_data.sugars,
    Salt: nutrition_data.salt,
  };

  // khối lượng chất trong 1 serving
  const wServing = {
    Fat: ((wOneHundredGram.Fat * servingSize) / 100).toFixed(1),
    Saturates: ((wOneHundredGram.Saturates * servingSize) / 100).toFixed(1),
    Sugars: ((wOneHundredGram.Sugars * servingSize) / 100).toFixed(1),
    Salt: ((wOneHundredGram.Salt * servingSize) / 100).toFixed(1),
  };

  // %RI trong 1 serving
  const perServing = {
    Fat: ((wServing.Fat / 70) * 100).toFixed(1),
    Saturates: ((wServing.Saturates / 20) * 100).toFixed(1),
    Sugars: ((wServing.Sugars / 90) * 100).toFixed(1),
    Salt: ((wServing.Salt / 6) * 100).toFixed(1),
  };

  // khối lượng chất trong 1 container
  const wContainer = {
    Fat: ((wOneHundredGram.Fat * packSize) / 100).toFixed(1),
    Saturates: ((wOneHundredGram.Saturates * packSize) / 100).toFixed(1),
    Sugars: ((wOneHundredGram.Sugars * packSize) / 100).toFixed(1),
    Salt: ((wOneHundredGram.Salt * packSize) / 100).toFixed(1),
  };

  // %RI trong 1 container
  const perContainer = {
    Fat: ((wContainer.Fat / 70) * 100).toFixed(1),
    Saturates: ((wContainer.Saturates / 20) * 100).toFixed(1),
    Sugars: ((wContainer.Sugars / 90) * 100).toFixed(1),
    Salt: ((wContainer.Salt / 6) * 100).toFixed(1),
  };

  const energy = {
    Energy: nutrition_data.energy,
    Calories: nutrition_data.calories,
  };

  return {
    wOneHundredGram,
    wServing,
    perServing,
    wContainer,
    perContainer,
    packSize,
    servingSize,
    packUnit,
    servingUnit,
    packKnown,
    servingKnown,
    energy,
  };
};

// A preloaded row is usable only if it carries both size keys (values may be null).
const isUsable = (row) =>
  !!row &&
  typeof row === "object" &&
  "serving_size" in row &&
  "pack_size" in row;

export const NutrientsData = (productId, preloaded) => {
  const [wOneHundredGram, setWOneHundredGram] = useState(null);
  const [wServing, setWServing] = useState(null);
  const [perServing, setPerServing] = useState(null);
  const [wContainer, setWContainer] = useState(null);
  const [perContainer, setPerContainer] = useState(null);
  const [packSize, setPackSize] = useState(null);
  const [servingSize, setServingSize] = useState(null);
  const [packUnit, setPackUnit] = useState(null);
  const [servingUnit, setServingUnit] = useState(null);
  const [packKnown, setPackKnown] = useState(null);
  const [servingKnown, setServingKnown] = useState(null);
  const [energy, setEnergy] = useState(null);

  useEffect(() => {
    let ignore = false;

    const apply = (row) => {
      const d = derive(row);
      if (ignore) return;
      setPackSize(d.packSize);
      setServingSize(d.servingSize);
      setPackUnit(d.packUnit);
      setServingUnit(d.servingUnit);
      setPackKnown(d.packKnown);
      setServingKnown(d.servingKnown);
      setWOneHundredGram(d.wOneHundredGram);
      setWServing(d.wServing);
      setPerServing(d.perServing);
      setWContainer(d.wContainer);
      setPerContainer(d.perContainer);
      setEnergy(d.energy);
    };

    const fetchData = async () => {
      try {
        const response = await api.get(
          `/products-nutrients/${productId}`
        );
        apply(response.data);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };

    if (isUsable(preloaded)) {
      try {
        apply(preloaded);
      } catch (error) {
        console.error("Error deriving preloaded nutrients:", error);
      }
    } else if (productId) {
      fetchData();
    }

    return () => {
      ignore = true;
    };
  }, [productId, preloaded]);

  return {
    wOneHundredGram,
    wServing,
    perServing,
    wContainer,
    perContainer,
    packSize,
    servingSize,
    packUnit,
    servingUnit,
    packKnown,
    servingKnown,
    energy,
  };
};
