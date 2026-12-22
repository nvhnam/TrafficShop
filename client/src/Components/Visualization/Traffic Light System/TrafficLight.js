import { useParams } from "react-router-dom";
import useNutritionView from "../useNutritionView";
import NutritionFrame from "../NutritionFrame";
import "./TrafficLight.css";

const TrafficLight = ({
  showPerContainer,
  productId = null,
  showText = true,
  mainPage = false,
  nutrients = undefined,
}) => {
  const params = useParams();
  const view = useNutritionView({
    productId: productId || params.productId,
    nutrients,
    showPerContainer,
  });

  const lights = (
    <ul className={`traf-lgt ${mainPage ? "traf-lgt--compact" : ""}`}>
      {view.rows.map((row) => (
        <li
          key={row.key}
          style={{ backgroundColor: row.color }}
          title={row.description}
        >
          <span className="traf-lgt-name">{row.name}</span>
          <span className="traf-lgt-amount">{row.amount}</span>
          <span className="traf-lgt-percent">{row.percent}</span>
        </li>
      ))}
    </ul>
  );

  if (showText) return <NutritionFrame view={view}>{lights}</NutritionFrame>;
  if (!view.ready) {
    return <div className="ts-skeleton traf-lgt-loading" aria-hidden="true" />;
  }
  return lights;
};

export default TrafficLight;
