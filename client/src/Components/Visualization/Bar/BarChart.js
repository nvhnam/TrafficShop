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
import useNutritionView from "../useNutritionView";
import NutritionFrame from "../NutritionFrame";
import { CHART_FONT } from "../chartFont";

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
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "red";
    ctx.stroke();
    ctx.restore();
  },
};

ChartJS.register(drawHorizontalLine);

const axisMax = (values) =>
  Math.max(120, Math.ceil((Math.max(...values) * 1.15) / 20) * 20);

function BarChart({ showPerContainer, nutrients }) {
  const { productId } = useParams();
  const view = useNutritionView({ productId, nutrients, showPerContainer });
  const { rows, t } = view;

  return (
    <NutritionFrame view={view}>
      <div className="ts-chart ts-chart--bar">
        <Bar
          aria-label={rows.map((row) => row.description).join("; ")}
          data={{
            labels: rows.map((row) => row.name),
            datasets: [
              {
                data: rows.map((row) => row.value),
                backgroundColor: rows.map((row) => row.color),
                borderRadius: 6,
                maxBarThickness: 84,
              },
            ],
          }}
          options={{
            maintainAspectRatio: false,
            plugins: {
              datalabels: {
                formatter: (value, context) => rows[context.dataIndex]?.percent,
                font: { ...CHART_FONT, size: 15, weight: 600 },
                color: "#1c1a16",
                anchor: "end",
                align: "end",
                offset: 0,
              },
              tooltip: {
                bodyFont: { ...CHART_FONT, size: 15 },
                titleFont: { ...CHART_FONT, size: 14 },
                callbacks: {
                  label: (context) => rows[context.dataIndex]?.amount,
                },
              },
              legend: { display: false },
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: {
                  font: (context) => ({
                    ...CHART_FONT,
                    size: context.chart.width < 400 ? 11 : 14,
                  }),
                  color: "#1c1a16",
                  maxRotation: 0,
                  autoSkip: false,
                },
              },
              y: {
                beginAtZero: true,
                max: axisMax(rows.map((row) => row.value)),
                grid: { color: "#e6d3b3" },
                ticks: {
                  font: { ...CHART_FONT, size: 13 },
                  color: "#3f3a32",
                },
                title: {
                  display: true,
                  text: t("chart.riAxis"),
                  font: { ...CHART_FONT, size: 13 },
                  color: "#3f3a32",
                },
              },
            },
          }}
        />
      </div>
    </NutritionFrame>
  );
}

export default BarChart;
