import React from "react";
import { useParams } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { NutrientsData } from "../Nutrients/NutrientsData.js";
import getColor from "../Colors/getColor.js";
import { useLanguage } from "../../../i18n/language";
import { nutrientLabel } from "../Nutrients/nutrientLabels.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const drawHorizontalLine = {
  id: "draw-horizontal-line",
  afterDraw: (chart) => {
    const ctx = chart.ctx;
    const yAxis = chart.scales["y"];

    if (!yAxis) return;

    const yValue = 100;
    const xStart = chart.chartArea.left;
    const xEnd = chart.chartArea.right;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xStart, yAxis.getPixelForValue(yValue));
    ctx.lineTo(xEnd, yAxis.getPixelForValue(yValue));
    ctx.lineWidth = 1;
    ctx.strokeStyle = "red";
    ctx.stroke();
    ctx.restore();
  },
};

ChartJS.register(drawHorizontalLine);

function BarChart({ showPerContainer }) {
  const { productId } = useParams();
  const {
    wOneHundredGram,
    wServing,
    perServing,
    wContainer,
    perContainer,
    packSize,
    servingSize,
    packUnit,
    servingUnit,
    energy,
  } = NutrientsData(productId);
  const { t } = useLanguage();
  if (!energy) {
    console.error("Energy data is null");
    return <div>{t("chart.noEnergy")}</div>;
  }
  const perDisplay = showPerContainer ? perContainer : perServing;
  const wDisplay = showPerContainer ? wContainer : wServing;
  const textDisplay = showPerContainer ? "container" : "serving";
  const sizeDisplay = showPerContainer ? packSize : servingSize;
  const unitDisplay = showPerContainer ? packUnit : servingUnit;

  return (
    <div style={{ width: "36rem", backgroundColor: "#FBF4EA" }}>
      <h3 className="inf" style={{ textAlign: "center" }}>
        {t("tl.each", {
          what: t(`tl.${textDisplay}`),
          size: sizeDisplay,
          unit: unitDisplay === "grams" ? t("tl.grams") : unitDisplay,
        })}
      </h3>
      {perDisplay &&
      wOneHundredGram &&
      wDisplay &&
      sizeDisplay &&
      unitDisplay ? (
        <Bar
          data={{
            labels: Object.keys(perDisplay).map((key) => nutrientLabel(key, t)),

            datasets: [
              {
                data: Object.values(perDisplay),
                backgroundColor: Object.keys(wOneHundredGram).map((label) =>
                  getColor(
                    label,
                    wOneHundredGram[label],
                    wServing[label],
                    servingSize,
                    servingUnit,
                    packUnit
                  )
                ),
              },
            ],
          }}
          options={{
            plugins: {
              datalabels: {
                formatter: function (value) {
                  return `${value}%`;
                },
                font: {
                  size: 20,
                },
                color: "black",
                anchor: "end",
                align: "end",
              },
              tooltip: {
                bodyFont: {
                  size: 20,
                },
                callbacks: {
                  label: function (context) {
                    const columnName = Object.keys(perDisplay)[context.dataIndex];
                    const wValue = wDisplay[columnName];

                    return `${wValue}g`;
                  },
                },
              },
              legend: {
                display: false,
              },
            },
            scales: {
              x: {
                stacked: true,
                ticks: {
                  font: {
                    size: 20,
                  },
                  color: "black",
                },
              },
              y: {
                stacked: true,
                max: 120,
                ticks: {
                  font: {
                    size: 20,
                  },
                  color: "black",
                },
                position: "top",
                title: {
                  display: true,
                  text: t("chart.riAxis"),
                  font: {
                    size: 16,
                    color: "black",
                  },
                },
              },
            },
          }}
        />
      ) : (
        <span>{t("chart.noData")}</span>
      )}
      <h3 className="inf" style={{ textAlign: "center", fontWeight: "bold" }}>
        {t("tl.ofRI")}
      </h3>
      <h3 className="inf" style={{ marginLeft: "1rem" }}>
        {t("tl.typical", {
          unit: unitDisplay === "ml" ? "ml" : "g",
          kj: energy.Energy,
          kcal: energy.Calories,
        })}
      </h3>
    </div>
  );
}

export default BarChart;
