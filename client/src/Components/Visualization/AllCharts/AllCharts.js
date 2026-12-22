import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Row, Col } from "react-bootstrap";
import PieChart from "../Pie/PieChart.js";
import PolarChart from "../Polar/PolarChart.js";
import StackedBarChart from "../Bar/BarChart.js";
import TrafficLight from "../Traffic Light System/TrafficLight.js";
import Slide from "@mui/material/Slide";
import FormControlLabel from "@mui/material/FormControlLabel";
import { alpha, styled } from "@mui/material/styles";
import { pink } from "@mui/material/colors";
import Switch from "@mui/material/Switch";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Checkbox from "@mui/material/Checkbox";
import SendIcon from "@mui/icons-material/Send";
import FormGroup from "@mui/material/FormGroup";
import { api } from "../../../utils/api";
import { jwtDecode } from "jwt-decode";
import moment from "moment-timezone";
import { useLanguage } from "../../../i18n/language";

const Transition = React.forwardRef(function Transition(props, ref) {
  return <Slide direction="up" ref={ref} {...props} />;
});
const PinkSwitch = styled(Switch)(({ theme }) => ({
  "& .MuiSwitch-switchBase.Mui-checked": {
    color: pink[600],
    "&:hover": {
      backgroundColor: alpha(pink[600], theme.palette.action.hoverOpacity),
    },
  },
  "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
    backgroundColor: pink[600],
  },
}));

const label = { inputProps: { "aria-label": "Color switch demo" } };

export const AllCharts = () => {
  const { productId } = useParams();
  const [showPerContainer, setShowPerContainer] = useState(false);
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);
  const [selectedCharts, setSelectedCharts] = useState({
    bar: false,
    polar: false,
    pie: false,
    table: false,
  });

  const handleSwitchChange = (event) => {
    setShowPerContainer(event.target.checked);
  };

  const handleRatingClick = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert(t("charts.loginToRate"));
        navigate("/login");
        return;
      }

      const decodedToken = jwtDecode(token);
      const currentTime = moment().unix();
      const expirationTime = decodedToken.exp;

      if (currentTime > expirationTime) {
        alert(t("auth.sessionExpired"));
        navigate("/login");
        return;
      }

      setOpen(true);
    } catch (error) {
      console.error("Error:", error);
      alert(t("charts.tokenFailed"));
      navigate("/login");
    }
  };

  const handleClose = () => {
    setOpen(false);
  };
  const handleCheckboxChange = (event) => {
    setSelectedCharts({
      ...selectedCharts,
      [event.target.name]: event.target.checked,
    });
    console.log(selectedCharts);
  };
  const handleSendRating = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        alert(t("charts.tokenMissing"));
        navigate("/login");
        return;
      }

      const selectedTypes = Object.keys(selectedCharts).filter(
        (type) => selectedCharts[type]
      );

      for (const type of selectedTypes) {
        await api.post(
          "/record/rating",
          {
            typeOfChart: type,
            date: moment().tz("Asia/Ho_Chi_Minh").format("YYYY-MM-DDTHH:mm:ss"),
          }
        );
      }

      alert(t("charts.ratingSent"));
      handleClose();
    } catch (error) {
      console.error("Error:", error);
      if (error.response?.status === 401) {
        alert(t("auth.sessionExpired"));
        navigate("/login");
        return;
      }
      alert(t("charts.ratingFailed"));
    }
  };

  return (
    <div style={{ marginLeft: "5rem", marginTop: "1rem" }}>
      <Row>
        <Col>
          <StackedBarChart
            productId={productId}
            showPerContainer={showPerContainer}
          />
        </Col>
        <Col>
          <PolarChart
            productId={productId}
            showPerContainer={showPerContainer}
          />
        </Col>
      </Row>
      <Row className="mt-4">
        <Col>
          <PieChart productId={productId} showPerContainer={showPerContainer} />
        </Col>
        <Col>
          <TrafficLight
            productId={productId}
            showPerContainer={showPerContainer}
          />
        </Col>
      </Row>
      <Row className="mt-3">
        <Col>
          <FormControlLabel
            control={
              <PinkSwitch
                {...label}
                checked={showPerContainer}
                onChange={handleSwitchChange}
              />
            }
            label={t("charts.showPerContainer")}
          />
        </Col>
      </Row>
      <Button color="warning" onClick={handleRatingClick}>
        {t("charts.rating")}
      </Button>
      <React.Fragment>
        {" "}
        <Dialog
          open={open}
          TransitionComponent={Transition}
          keepMounted
          onClose={handleClose}
          aria-describedby="alert-dialog-slide-description"
        >
          <DialogTitle>
            {t("charts.ratingTitle")}
          </DialogTitle>
          <DialogContent>
            <FormGroup>
              <FormControlLabel
                control={<Checkbox onChange={handleCheckboxChange} />}
                label={t("charts.bar")}
                name="bar"
              />
              <FormControlLabel
                control={<Checkbox onChange={handleCheckboxChange} />}
                label={t("charts.polar")}
                name="polar"
              />
              <FormControlLabel
                control={<Checkbox onChange={handleCheckboxChange} />}
                label={t("charts.pie")}
                name="pie"
              />
              <FormControlLabel
                control={<Checkbox onChange={handleCheckboxChange} />}
                label={t("charts.table")}
                name="table"
              />
            </FormGroup>
            <Button
              variant="outlined"
              endIcon={<SendIcon />}
              onClick={handleSendRating}
            >
              {t("charts.send")}
            </Button>
          </DialogContent>
        </Dialog>
      </React.Fragment>
    </div>
  );
};

export default AllCharts;
