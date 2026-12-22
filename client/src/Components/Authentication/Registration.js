import React, { useState } from "react";
import TextField from "@mui/material/TextField";
import { api } from "../../utils/api";
import { Link } from "react-router-dom";
import { useLanguage } from "../../i18n/language";
import AuthLayout, { AuthMessage } from "./AuthLayout";
import PasswordField from "./PasswordField";

const Registration = () => {
  const [values, setValues] = useState({
    username: "",
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [sending, setSending] = useState(false);
  const { t } = useLanguage();

  const validate = () => {
    const newErrors = {};

    if (!values.username) {
      newErrors.username = t("signup.usernameRequired");
    } else {
      const regex = /[\/\\\[\];|=,+\*\?<>]/;
      if (regex.test(values.username)) {
        newErrors.username = t("signup.usernameChars");
      }
    }

    if (!values.email) {
      newErrors.email = t("login.emailRequired");
    }

    if (!values.password) {
      newErrors.password = t("login.passwordRequired");
    } else if (values.password.length < 6) {
      newErrors.password = t("signup.passwordLength");
    }

    return newErrors;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues({
      ...values,
      [name]: value,
    });

    const newErrors = { ...errors };

    if (name === "username") {
      const usernameRegex = /^[a-zA-Z0-9]+$/;
      newErrors.username = !value
        ? t("signup.usernameRequired")
        : usernameRegex.test(value)
        ? ""
        : errors.username;
    }

    if (name === "email") {
      newErrors.email = value ? "" : t("login.emailRequired");
    }

    if (name === "password") {
      newErrors.password = !value
        ? t("login.passwordRequired")
        : value.length >= 6
        ? ""
        : errors.password;
    }

    setErrors(newErrors);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formErrors = validate();
    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      document.getElementById(Object.keys(formErrors)[0])?.focus();
      return;
    }
    setSending(true);
    setSuccess("");
    setErrors({});
    try {
      const res = await api.post("/auth/register", values);
      if (res.data.status === 200) {
        setSuccess(res.data.message || t("signup.success"));
      } else {
        setErrors({ general: res.data.error || t("signup.exists") });
      }
    } catch (err) {
      console.error("Error:", err);
      setErrors({
        general: t(err.response ? "signup.exists" : "login.network"),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthLayout title={t("signup.title")} lead={t("signup.lead")}>
      <AuthMessage>{errors.general}</AuthMessage>
      <AuthMessage type="success">{success}</AuthMessage>
      <form onSubmit={handleSubmit} noValidate>
        <TextField
          required
          fullWidth
          id="username"
          name="username"
          autoComplete="username"
          label={t("signup.username")}
          value={values.username}
          onChange={handleChange}
          error={!!errors.username}
          helperText={errors.username}
        />
        <TextField
          required
          fullWidth
          id="email"
          type="email"
          name="email"
          autoComplete="email"
          label={t("signup.email")}
          value={values.email}
          onChange={handleChange}
          error={!!errors.email}
          helperText={errors.email}
        />
        <PasswordField
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          error={!!errors.password}
          helperText={errors.password}
        />
        <button type="submit" className="ts-btn ts-btn--lg" disabled={sending}>
          {t("signup.submit")}
        </button>
      </form>
      <p className="ts-auth-switch">
        {t("signup.haveAccount")}{" "}
        <Link to="/login" className="ts-link">
          {t("signup.signIn")}
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Registration;
