import { useState } from "react";
import { Link } from "react-router-dom";
import PieChart from "../Visualization/Pie/PieChart.js";
import PolarChart from "../Visualization/Polar/PolarChart.js";
import BarChart from "../Visualization/Bar/BarChart.js";
import TrafficLight from "../Visualization/Traffic Light System/TrafficLight.js";
import { useLanguage } from "../../i18n/language";
import "./ChartButton.css";

const FORMATS = [
  { type: "table", icon: "fa-traffic-light", Chart: TrafficLight },
  { type: "bar", icon: "fa-chart-simple", Chart: BarChart },
  { type: "pie", icon: "fa-chart-pie", Chart: PieChart },
  { type: "polar", icon: "fa-bullseye", Chart: PolarChart },
];

const ChartButton = ({ product }) => {
  const [chartType, setChartType] = useState("table");
  const [showPerContainer, setShowPerContainer] = useState(false);
  const { t } = useLanguage();
  const { Chart } = FORMATS.find(({ type }) => type === chartType);

  return (
    <div>
      <div
        className="ts-format-picker"
        role="group"
        aria-label={t("chart.format")}
      >
        {FORMATS.map(({ type, icon }) => (
          <button
            key={type}
            type="button"
            aria-pressed={type === chartType}
            onClick={() => setChartType(type)}
          >
            <i className={`fa-solid ${icon}`} aria-hidden="true" />
            {t(`charts.${type}`)}
          </button>
        ))}
      </div>
      <div className="ts-format-view">
        <Chart nutrients={product} showPerContainer={showPerContainer} />
      </div>
      <div className="ts-format-foot">
        <label className="ts-switch">
          <input
            type="checkbox"
            role="switch"
            checked={showPerContainer}
            onChange={(event) => setShowPerContainer(event.target.checked)}
          />
          {t("chart.perContainer")}
        </label>
        <Link to={`/dv/${product.product_id}`} className="ts-link">
          {t("chart.compare")}
        </Link>
      </div>
    </div>
  );
};

export default ChartButton;
