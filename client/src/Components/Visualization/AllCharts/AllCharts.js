import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import PieChart from "../Pie/PieChart.js";
import PolarChart from "../Polar/PolarChart.js";
import BarChart from "../Bar/BarChart.js";
import TrafficLight from "../Traffic Light System/TrafficLight.js";
import FormControlLabel from "@mui/material/FormControlLabel";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Checkbox from "@mui/material/Checkbox";
import FormGroup from "@mui/material/FormGroup";
import HeaderSub from "../../Home/HeaderSub";
import Footer from "../../Home/Footer";
import LoadingIndicator from "../../Loading/LoadingIndicator";
import { showToast } from "../../Common/Toast";
import { api } from "../../../utils/api";
import { jwtDecode } from "jwt-decode";
import moment from "moment-timezone";
import { useLanguage } from "../../../i18n/language";
import "./AllCharts.css";

const FORMATS = [
  { type: "bar", Chart: BarChart },
  { type: "polar", Chart: PolarChart },
  { type: "pie", Chart: PieChart },
  { type: "table", Chart: TrafficLight },
];

const NONE_SELECTED = { bar: false, polar: false, pie: false, table: false };

export const AllCharts = () => {
  const { productId } = useParams();
  const [showPerContainer, setShowPerContainer] = useState(false);
  const [product, setProduct] = useState(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [selectedCharts, setSelectedCharts] = useState(NONE_SELECTED);
  const navigate = useNavigate();
  const { t } = useLanguage();

  const load = useCallback(() => {
    let ignore = false;
    setFailed(false);
    setProduct(null);
    api
      .get(`/product-nutrients/${productId}`)
      .then((res) => {
        if (ignore) return;
        if (res.data?.product_id) setProduct(res.data);
        else setFailed(true);
      })
      .catch(() => !ignore && setFailed(true));
    return () => {
      ignore = true;
    };
  }, [productId]);

  useEffect(() => load(), [load]);

  const toLogin = (text) => {
    showToast({ text, type: "error" });
    navigate("/login");
  };

  const handleRatingClick = () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return toLogin(t("charts.loginToRate"));
      if (moment().unix() > jwtDecode(token).exp) {
        return toLogin(t("auth.sessionExpired"));
      }
      return setOpen(true);
    } catch (error) {
      console.error("Error:", error);
      return toLogin(t("charts.tokenFailed"));
    }
  };

  const handleCheckboxChange = (event) => {
    const { name, checked } = event.target;
    setSelectedCharts((selected) => ({ ...selected, [name]: checked }));
  };

  const selectedTypes = Object.keys(selectedCharts).filter(
    (type) => selectedCharts[type]
  );

  const handleSendRating = async () => {
    if (!localStorage.getItem("token")) {
      toLogin(t("charts.tokenMissing"));
      return;
    }
    setSending(true);
    try {
      for (const type of selectedTypes) {
        await api.post("/record/rating", {
          typeOfChart: type,
          date: moment().tz("Asia/Ho_Chi_Minh").format("YYYY-MM-DDTHH:mm:ss"),
        });
      }
      showToast({ text: t("charts.ratingSent") });
      setOpen(false);
      setSelectedCharts(NONE_SELECTED);
    } catch (error) {
      console.error("Error:", error);
      if (error.response?.status === 401) {
        toLogin(t("auth.sessionExpired"));
      } else {
        showToast({ text: t("charts.ratingFailed"), type: "error" });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <HeaderSub />
      <main id="main" className="ts-main ts-container ts-formats">
        {failed ? (
          <div className="ts-empty">
            <h1>{t("pd.notFound")}</h1>
            <button type="button" className="ts-btn" onClick={load}>
              {t("common.retry")}
            </button>
          </div>
        ) : !product ? (
          <LoadingIndicator />
        ) : (
          <>
            <Link to={`/product-detail/${productId}`} className="ts-back">
              <i className="fa-solid fa-arrow-left" aria-hidden="true" />
              {product.product_name}
            </Link>
            <div className="ts-formats-head">
              <h1>{t("charts.title")}</h1>
              <label className="ts-switch">
                <input
                  type="checkbox"
                  role="switch"
                  checked={showPerContainer}
                  onChange={(event) => setShowPerContainer(event.target.checked)}
                />
                {t("charts.showPerContainer")}
              </label>
              <button
                type="button"
                className="ts-btn ts-btn--ghost"
                onClick={handleRatingClick}
              >
                <i className="fa-regular fa-star" aria-hidden="true" />
                {t("charts.rate")}
              </button>
            </div>
            <div className="ts-formats-grid">
              {FORMATS.map(({ type, Chart }) => (
                <section key={type} className="ts-card">
                  <h2>{t(`charts.${type}`)}</h2>
                  <Chart nutrients={product} showPerContainer={showPerContainer} />
                </section>
              ))}
            </div>
          </>
        )}
      </main>
      <Footer />

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby="rating-title"
      >
        <DialogTitle id="rating-title">{t("charts.ratingTitle")}</DialogTitle>
        <DialogContent>
          <FormGroup>
            {FORMATS.map(({ type }) => (
              <FormControlLabel
                key={type}
                name={type}
                control={
                  <Checkbox
                    checked={selectedCharts[type]}
                    onChange={handleCheckboxChange}
                  />
                }
                label={t(`charts.${type}`)}
              />
            ))}
          </FormGroup>
          {selectedTypes.length === 0 && (
            <p className="ts-formats-hint">{t("charts.pickOne")}</p>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{t("charts.cancel")}</Button>
          <Button
            variant="contained"
            disableElevation
            disabled={sending || selectedTypes.length === 0}
            onClick={handleSendRating}
          >
            {t("charts.send")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default AllCharts;
