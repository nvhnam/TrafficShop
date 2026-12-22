import HeaderSub from "../Home/HeaderSub";
import Footer from "../Home/Footer";
import "./AuthLayout.css";

const AuthLayout = ({ title, lead, children }) => (
  <>
    <HeaderSub />
    <main id="main" className="ts-main ts-auth">
      <div className="ts-card">
        <h1>{title}</h1>
        <p>{lead}</p>
        {children}
      </div>
    </main>
    <Footer />
  </>
);

export const AuthMessage = ({ type = "error", children }) =>
  children ? (
    <p
      className={`ts-auth-message ts-auth-message--${type}`}
      role={type === "error" ? "alert" : "status"}
    >
      <i
        className={`fa-solid ${
          type === "error" ? "fa-circle-exclamation" : "fa-circle-check"
        }`}
        aria-hidden="true"
      />
      <span>{children}</span>
    </p>
  ) : null;

export default AuthLayout;
