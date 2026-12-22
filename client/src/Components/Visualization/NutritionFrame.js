import "./NutritionFrame.css";

const NutritionFrame = ({ view, children }) => {
  if (!view.ready) {
    return (
      <div
        className="ts-skeleton ts-frame-loading"
        role="status"
        aria-label={view.t("common.loading")}
      />
    );
  }
  return (
    <figure className="ts-frame">
      <figcaption>{view.heading}</figcaption>
      {children}
      <p className="ts-frame-ri">{view.t("tl.ofRI")}</p>
      <p className="ts-frame-typical">{view.typical}</p>
    </figure>
  );
};

export default NutritionFrame;
