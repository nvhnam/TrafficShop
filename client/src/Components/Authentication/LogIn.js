import React, { useState } from "react";
import TextField from "@mui/material/TextField";
import { api, API_URL } from "../../utils/api";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { notifyAuthChanged } from "../../utils/auth";
import { useLanguage } from "../../i18n/language";
import AuthLayout, { AuthMessage } from "./AuthLayout";
import PasswordField from "./PasswordField";

const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const Login = () => {
  const [values, setValues] = useState({
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [loginError, setLoginError] = useState("");
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();
  const query = new URLSearchParams(location.search);
  const arrivalError = {
    invalid_token: t("login.verifyFailed"),
    google_link: t("login.googleLink"),
  }[query.get("error")];
  const verified = query.get("success") === "valid_token";

  const validate = () => {
    const newErrors = {};
    if (!values.email) newErrors.email = t("login.emailRequired");
    if (!values.password) newErrors.password = t("login.passwordRequired");
    return newErrors;
  };


  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues({
      ...values,
      [name]: value,
    });

    const newErrors = { ...errors };
    if (name === "email") {
      newErrors.email = value ? "" : t("login.emailRequired");
    }
    if (name === "password") {
      newErrors.password = value ? "" : t("login.passwordRequired");
    }
    setErrors(newErrors);
  };

  const errorText = (err) => {
    if (!err.response) return t("login.network");
    const { status, data } = err.response;
    if (status === 401) {
      return `${data?.error || t("login.invalid")}\n${t("login.googleHint")}`;
    }
    if (status === 403) return data?.error || t("login.notAllowed");
    return t("login.failed");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formErrors = validate();
    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      document.getElementById(formErrors.email ? "email" : "password")?.focus();
      return;
    }
    setSending(true);
    setLoginError("");
    try {
      const res = await api.post("/auth/login", values);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      localStorage.setItem("token", res.data.token);
      notifyAuthChanged();
      navigate("/product-list");
    } catch (err) {
      console.error("Error:", err);
      setLoginError(errorText(err));
      setSending(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = `${API_URL}/auth/google`;
  };

  return (
    <AuthLayout title={t("login.title")} lead={t("login.lead")}>
      <AuthMessage>{loginError || arrivalError}</AuthMessage>
      {verified && !loginError && (
        <AuthMessage type="success">{t("login.verifyOk")}</AuthMessage>
      )}
      <button
        type="button"
        className="ts-btn ts-btn--ghost"
        onClick={handleGoogleLogin}
      >
        <GoogleMark />
        {t("login.google")}
      </button>
      <div className="ts-auth-or">{t("login.or")}</div>
      <form onSubmit={handleSubmit} noValidate>
        <TextField
          required
          fullWidth
          id="email"
          type="email"
          label={t("login.email")}
          name="email"
          autoComplete="email"
          value={values.email}
          onChange={handleChange}
          error={!!errors.email}
          helperText={errors.email}
        />
        <PasswordField
          autoComplete="current-password"
          value={values.password}
          onChange={handleChange}
          error={!!errors.password}
          helperText={errors.password}
        />
        <button type="submit" className="ts-btn ts-btn--lg" disabled={sending}>
          {t("login.submit")}
        </button>
      </form>
      <p className="ts-auth-switch">
        <Link to="/signup" className="ts-link">
          {t("login.noAccount")}
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
