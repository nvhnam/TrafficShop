import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useLanguage } from "../../i18n/language";

const LoadingIndicator = () => {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      style={{ display: "grid", placeItems: "center", minHeight: "50vh" }}
    >
      <CircularProgress aria-label={t("common.loading")} />
    </div>
  );
};

export default LoadingIndicator;
