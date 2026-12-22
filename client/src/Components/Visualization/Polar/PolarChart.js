import { useParams } from "react-router-dom";
import { PolarArea } from "react-chartjs-2";
import {
  Chart as ChartJS,
  RadialLinearScale,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import ChartDataLabels from "chartjs-plugin-datalabels";
import useNutritionView from "../useNutritionView";
import NutritionFrame from "../NutritionFrame";
import { CHART_FONT } from "../chartFont";

ChartJS.register(
  RadialLinearScale,
  ArcElement,
  Tooltip,
  Legend,
  ChartDataLabels
);

function PolarChart({ showPerContainer, nutrients }) {
  const { productId } = useParams();
  const view = useNutritionView({ productId, nutrients, showPerContainer });
  const { rows } = view;

  return (
    <NutritionFrame view={view}>
      <div className="ts-chart ts-chart--polar">
        <PolarArea
          aria-label={rows.map((row) => row.description).join("; ")}
          data={{
            labels: rows.map((row) => row.name),
            datasets: [
              {
                data: rows.map((row) => row.value),
                backgroundColor: rows.map((row) => row.color),
                borderWidth: 1.5,
                borderColor: "#fdeed8",
              },
            ],
          }}
          options={{
            maintainAspectRatio: false,
            layout: { padding: { top: 24, bottom: 24, left: 40, right: 40 } },
            plugins: {
              legend: { display: false },
              tooltip: {
                titleFont: { ...CHART_FONT, size: 13 },
                bodyFont: { ...CHART_FONT, size: 14 },
                callbacks: {
                  label: (context) => rows[context.dataIndex]?.amount,
                },
              },
              datalabels: {
                anchor: "end",
                align: "end",
                offset: 2,
                clip: false,
                color: "#1c1a16",
                textAlign: "center",
                font: { ...CHART_FONT, size: 13, weight: 600, lineHeight: 1.2 },
                formatter: (value, context) => {
                  const row = rows[context.dataIndex];
                  return row ? `${row.name}\n${row.percent}` : "";
                },
              },
            },
            scales: {
              r: {
                min: 0,
                grid: { color: "#dcc7a2" },
                ticks: {
                  maxTicksLimit: 5,
                  backdropColor: "rgba(253, 238, 216, 0.85)",
                  font: { ...CHART_FONT, size: 11 },
                  color: "#3f3a32",
                  z: 1,
                },
              },
            },
          }}
        />
      </div>
    </NutritionFrame>
  );
}

export default PolarChart;
