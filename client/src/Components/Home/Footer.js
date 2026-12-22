import React from "react";
import {
  MDBFooter,
  MDBContainer,
  MDBRow,
  MDBCol,
  MDBIcon,
} from "mdb-react-ui-kit";
import { useLanguage } from "../../i18n/language";

const Footer = () => {
  const { t } = useLanguage();
  return (
    <MDBFooter
      style={{ backgroundColor: "#FDEED8" }}
      className="text-center text-lg-start text-muted"
    >
      <section
        style={{ backgroundColor: "#FDEED8" }}
        className="d-flex justify-content-center justify-content-lg-between p-4 border-bottom"
      >
        <div className="me-5 d-none d-lg-block">
          <span>{t("footer.social")}</span>
        </div>

        <div>
          <a href="/" className="me-4 text-reset">
            <MDBIcon color="secondary" fab icon="facebook-f" />
          </a>
          <a href="/" className="me-4 text-reset">
            <MDBIcon color="secondary" fab icon="twitter" />
          </a>
          <a
            href="https://nguyenviethoangnam.vercel.app/"
            className="me-4 text-reset"
          >
            <MDBIcon color="secondary" fab icon="google" />
          </a>
          <a href="/" className="me-4 text-reset">
            <MDBIcon color="secondary" fab icon="instagram" />
          </a>
          <a href="/" className="me-4 text-reset">
            <MDBIcon color="secondary" fab icon="linkedin" />
          </a>
          <a
            href="https://github.com/nvhnam/TrafficShop/tree/main"
            className="me-4 text-reset"
          >
            <MDBIcon color="secondary" fab icon="github" />
          </a>
        </div>
      </section>

      <section className="" style={{ backgroundColor: "#FDEED8" }}>
        <MDBContainer className="text-center text-md-start mt-5">
          <MDBRow className="mt-3">
            <MDBCol md="3" lg="4" xl="3" className="mx-auto mb-4">
              <h6 className="text-uppercase fw-bold mb-4">
                <MDBIcon color="secondary" icon="gem" className="me-3" />
                TrafficShop
              </h6>
              <p>Lorem ipsum dolor sit amet, consectetur adipisicing elit.</p>
            </MDBCol>

            <MDBCol md="2" lg="2" xl="2" className="mx-auto mb-4">
              <h6 className="text-uppercase fw-bold mb-4">{t("footer.products")}</h6>
              <p>
                <a href="#!" className="text-reset">
                  Angular
                </a>
              </p>
              <p>
                <a href="#!" className="text-reset">
                  React
                </a>
              </p>
              <p>
                <a href="#!" className="text-reset">
                  Vue
                </a>
              </p>
              <p>
                <a href="#!" className="text-reset">
                  Laravel
                </a>
              </p>
            </MDBCol>

            <MDBCol md="3" lg="2" xl="2" className="mx-auto mb-4">
              <h6 className="text-uppercase fw-bold mb-4">{t("footer.links")}</h6>
              <p>
                <a href="#!" className="text-reset">
                  {t("footer.pricing")}
                </a>
              </p>
              <p>
                <a href="#!" className="text-reset">
                  {t("footer.settings")}
                </a>
              </p>
              <p>
                <a
                  href="https://nguyenviethoangnam.vercel.app/"
                  className="text-reset"
                >
                  {t("footer.orders")}
                </a>
              </p>
              <p>
                <a
                  href="https://nguyenviethoangnam.vercel.app/"
                  className="text-reset"
                >
                  {t("footer.help")}
                </a>
              </p>
            </MDBCol>

            <MDBCol md="4" lg="3" xl="3" className="mx-auto mb-md-0 mb-4">
              <h6 className="text-uppercase fw-bold mb-4">{t("footer.contact")}</h6>
              <p>
                <MDBIcon color="secondary" icon="phone" className="me-3" /> + 01
                234 567 88
              </p>
              <p>
                <MDBIcon color="secondary" icon="print" className="me-3" /> + 01
                234 567 89
              </p>
            </MDBCol>
          </MDBRow>
        </MDBContainer>
      </section>

      <div
        className="text-center p-4"
        style={{ backgroundColor: "#B3CC57", color: "black" }}
      >
        © {new Date().getFullYear()} {t("footer.website")}
        <a className="text-reset fw-bold m-1" href="/">
          Traffic-shop.vercel.app
        </a>
      </div>
    </MDBFooter>
  );
};
export default Footer;
