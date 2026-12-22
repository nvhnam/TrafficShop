import { useParams } from "react-router-dom";
import { Pie } from "react-chartjs-2";
import useNutritionView from "../useNutritionView";
import NutritionFrame from "../NutritionFrame";
import { CHART_FONT } from "../chartFont";
import "./PieChart.css";

function PieChart({ showPerContainer, nutrients }) {
  const { productId } = useParams();
  const view = useNutritionView({ productId, nutrients, showPerContainer });
  const { rows, t } = view;

  return (
    <NutritionFrame view={view}>
      <div className="pie-style">
        {rows.map((row) => (
          <div key={row.key} className="pie-item">
            <div className="pie-canvas">
              <Pie
                aria-label={row.description}
                data={{
                  labels: [row.name, t("chart.remaining")],
                  datasets: [
                    {
                      label: row.name,
                      data: [
                        Math.min(row.value, 100),
                        Math.max(0, 100 - row.value),
                      ],
                      backgroundColor: [row.color, "transparent"],
                      borderWidth: 1.5,
                      borderColor: row.color,
                    },
                  ],
                }}
                options={{
                  plugins: {
                    legend: { display: false },
                    datalabels: { display: false },
                    tooltip: {
                      displayColors: false,
                      titleFont: { ...CHART_FONT, size: 13 },
                      bodyFont: { ...CHART_FONT, size: 14 },
                      callbacks: {
                        label: (context) =>
                          context.dataIndex === 1
                            ? `${context.parsed.toFixed(1)}%`
                            : row.amount,
                      },
                    },
                  },
                }}
              />
            </div>
            <strong>{row.percent}</strong>
            <span>{row.name}</span>
          </div>
        ))}
      </div>
    </NutritionFrame>
  );
}

export default PieChart;
