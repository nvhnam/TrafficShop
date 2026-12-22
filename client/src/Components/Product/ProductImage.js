import { useEffect, useState } from "react";
import { useLanguage } from "../../i18n/language";

const ProductImage = ({ src, alt = "", lazy = true }) => {
  const [failed, setFailed] = useState(false);
  const { t } = useLanguage();

  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <span className="ts-no-image">
        <i className="fa-regular fa-image" aria-hidden="true" />
        {t("list.noImage")}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
};

export default ProductImage;
