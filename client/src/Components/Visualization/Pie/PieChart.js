import { useParams } from "react-router-dom";
import { Pie } from "react-chartjs-2";
import "./PieChart.css";
import { NutrientsData } from "../Nutrients/NutrientsData.js";
import getColor from "../Colors/getColor.js";
import { useLanguage } from "../../../i18n/language";
import { nutrientLabel } from "../Nutrients/nutrientLabels.js";

function PieChart({ showPerContainer }) {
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
    <div className="" style={{ width: "36rem", backgroundColor: "#FBF4EA" }}>
      {perDisplay && wOneHundredGram && wDisplay && unitDisplay && (
        <>
          <h3 className="inf" style={{ textAlign: "center" }}>
            {t("tl.each", {
              what: t(`tl.${textDisplay}`),
              size: sizeDisplay,
              unit: unitDisplay === "grams" ? t("tl.grams") : unitDisplay,
            })}
          </h3>
          <div className="pie-style">
            {Object.entries(perDisplay).map(([label, data], index) => (
              <div
                key={index}
                style={{ width: "8rem", marginLeft: "1rem" }}
                className="pie-item"
              >
                <Pie
                  data={{
                    labels: [nutrientLabel(label, t), t("chart.remaining")],
                    datasets: [
                      {
                        label: nutrientLabel(label, t),
                        data: [data, (100 - data).toFixed(1)],
                        backgroundColor: [
                          getColor(
                            label,
                            wOneHundredGram[label],
                            wServing[label],
                            servingSize,
                            servingUnit,
                            packUnit
                          ),
                          "rgba(245, 39, 145, 0)",
                        ],
                        borderWidth: 1,
                        borderColor: getColor(
                          label,
                          wOneHundredGram[label],
                          wServing[label],
                          servingSize,
                          servingUnit,
                          packUnit
                        ),
                      },
                    ],
                  }}
                  options={{
                    plugins: {
                      legend: {
                        display: false,
                        labels: {
                          font: {
                            size: 20,
                          },
                          color: "black",
                        },
                      },
                      tooltip: {
                        bodyFont: {
                          size: 20,
                        },
                        padding: 5,
                        boxWidth: 20,
                        boxHeight: 20,
                        callbacks: {
                          label: function (context) {
                            // Slice 1 is the part of the reference intake left over.
                            if (context.dataIndex === 1) {
                              return `${(100 - context.dataset.data[0]).toFixed(
                                1
                              )}%`;
                            } else {
                              const wValue = wDisplay[label];
                              return `${wValue}g`;
                            }
                          },
                        },
                      },
                      datalabels: {
                        display: true,
                        formatter: function (value) {
                          return `${value}%`;
                        },
                        font: {
                          size: 20,
                        },
                        color: "black",
                      },
                    },
                  }}
                />
                <h3
                  style={{
                    textAlign: "center",
                    fontSize: "20px",
                    color: "black",
                  }}
                >
                  {nutrientLabel(label, t)}
                </h3>
              </div>
            ))}
          </div>
          <h3
            className="inf"
            style={{ textAlign: "center", fontWeight: "bold" }}
          >
            {t("tl.ofRI")}
          </h3>
          <h3 className="inf" style={{ marginLeft: "1rem" }}>
            {t("tl.typical", {
              unit: unitDisplay === "ml" ? "ml" : "g",
              kj: energy?.Energy,
              kcal: energy?.Calories,
            })}
          </h3>
        </>
      )}
    </div>
  );
}

export default PieChart;
