import { useParams } from "react-router-dom";
import "./TrafficLight.css";
import ListGroup from "react-bootstrap/ListGroup";
import { NutrientsData } from "../Nutrients/NutrientsData";
import "./TrafficLight.css";
import getColor from "../Colors/getColor";
import { useLanguage } from "../../../i18n/language";
import { nutrientLabel } from "../Nutrients/nutrientLabels";

const TrafficLight = ({
  showPerContainer,
  productId = null,
  showText = true,
  mainPage = false,
  theWidth = "",
  nutrients = undefined,
}) => {
  if (!productId) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const params = useParams();
    productId = params.productId;
  }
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
  } = NutrientsData(productId, nutrients);

  const { t } = useLanguage();
  const shownLabel = (label) => nutrientLabel(label, t);

  const perDisplay = showPerContainer ? perContainer : perServing;
  const wDisplay = showPerContainer ? wContainer : wServing;
  const textDisplay = showPerContainer ? "container" : "serving";
  const sizeDisplay = showPerContainer ? packSize : servingSize;
  const unitDisplay = showPerContainer ? packUnit : servingUnit;

  return (
    <div
      className="traf-lgt"
      style={{ width: theWidth, backgroundColor: "#FBF4EA" }}
    >
      {perDisplay &&
        wOneHundredGram &&
        textDisplay &&
        energy &&
        wDisplay &&
        unitDisplay && (
          <div>
            {showText && (
              <h3 className="inf" style={{ textAlign: "center" }}>
                {t("tl.each", {
                  what: t(`tl.${textDisplay}`),
                  size: sizeDisplay,
                  unit: unitDisplay === "grams" ? t("tl.grams") : unitDisplay,
                })}
              </h3>
            )}
            {mainPage ? (
              <ListGroup
                horizontal
                className="nutrition-list"
              >
                {Object.entries(perDisplay).map(
                  ([label, percentage], index) => (
                    <ListGroup.Item
                      key={label}
                      className="nutrition-item"
                      style={{
                        backgroundColor: getColor(
                          label,
                          wOneHundredGram[label],
                          wServing[label],
                          servingSize,
                          servingUnit,
                          packUnit
                        ),
                      }}
                    >
                      <h6
                        className="nutrition-name"
                      >
                        {shownLabel(label)}
                      </h6>
                      <h6
                        className="nutrition-amount"
                      >
                        {wDisplay[label]}g
                      </h6>
                      <h6
                        className="nutrition-percentage"
                      >
                        {percentage}%
                      </h6>
                    </ListGroup.Item>
                  )
                )}
              </ListGroup>
            ) : (
              <ListGroup
                horizontal
                // minHeight: a longer name (Vietnamese) wraps and the box grows.
                style={{ minHeight: "10rem", marginLeft: "2rem" }}
              >
                {Object.entries(perDisplay).map(
                  ([label, percentage], index) => (
                    <ListGroup.Item
                      key={label}
                      className="item-color"
                      style={{
                        backgroundColor: getColor(
                          label,
                          wOneHundredGram[label],
                          wServing[label],
                          servingSize,
                          servingUnit,
                          packUnit
                        ),
                      }}
                    >
                      <h3>{shownLabel(label)}</h3>
                      <h2
                        style={{
                          marginTop: "1rem",
                        }}
                      >
                        {wDisplay[label]}g
                      </h2>
                      <hr></hr>
                      <h2>{percentage}%</h2>
                    </ListGroup.Item>
                  )
                )}
              </ListGroup>
            )}
            {showText && (
              <>
                <h3
                  className="inf"
                  style={{ textAlign: "center", fontWeight: "bold" }}
                >
                  {t("tl.ofRI")}
                </h3>
                <h3 className="inf">
                  {t("tl.typical", {
                    unit: unitDisplay === "ml" ? "ml" : "g",
                    kj: energy.Energy,
                    kcal: energy.Calories,
                  })}
                </h3>
              </>
            )}
          </div>
        )}
    </div>
  );
};

export default TrafficLight;
