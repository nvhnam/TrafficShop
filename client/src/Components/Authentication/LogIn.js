import React, { useState, useEffect, useRef } from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
import Link from "@mui/material/Link";
import Grid from "@mui/material/Grid";
import Box from "@mui/material/Box";
import InputAdornment from "@mui/material/InputAdornment";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import { createTheme } from "@mui/material/styles";
import { api, API_URL } from "../../utils/api";
import { useLocation, useNavigate } from "react-router-dom";
import { notifyAuthChanged } from "../../utils/auth";
import GoogleButton from "react-google-button";
import { useLanguage } from "../../i18n/language";

const Login = () => {
  const [values, setValues] = useState({
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [loginError, setLoginError] = useState("");
  const navigate = useNavigate();
  const [success, setSuccess] = useState(false);
  const location = useLocation();
  const { lang, t } = useLanguage();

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

  const [currentUser, setCurrentUser] = useState(
    JSON.parse(localStorage.getItem("user") || null)
  );

  const hasAlerted = useRef(false);

  useEffect(() => {
    if (hasAlerted.current) return;

    const queryParameter = new URLSearchParams(location.search);

    if (queryParameter.get("error") === "invalid_token") {
      window.alert(t("login.verifyFailed"));
    } else if (queryParameter.get("error") === "google_link") {
      window.alert(t("login.googleLink"));
    } else if (queryParameter.get("success") === "valid_token") {
      window.alert(t("login.verifyOk"));
    }

    hasAlerted.current = true;
  }, [location, t]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("user", JSON.stringify(currentUser));
    } else {
      localStorage.removeItem("user");
    }
    notifyAuthChanged();
  }, [currentUser]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const formErrors = validate();
    if (Object.keys(formErrors).length === 0) {
      api
        .post(
          "/auth/login",
          JSON.stringify(values),
          {
            headers: {
              "Content-Type": "application/json",
            },
          }
        )
        .then((res) => {
          // axios rejects non-2xx, so only success reaches here.
          setCurrentUser(res.data.user);
          const token = res.data.token;
          setSuccess(true);
          setLoginError("");
          localStorage.setItem("token", token);
          notifyAuthChanged();
          setTimeout(() => navigate("/"), 100);
        })
        .catch((err) => {
          console.error("Error:", err);
          const status = err.response?.status;
          if (!err.response) {
            setLoginError(t("login.network"));
            window.alert(t("login.network"));
          } else if (status === 401) {
            window.alert(
              `${err.response.data?.error || t("login.invalid")}\n${t("login.googleHint")}`
            );
          } else if (status === 403) {
            window.alert(err.response.data?.error || t("login.notAllowed"));
          } else {
            setLoginError(t("login.failed"));
            window.alert(t("login.failed"));
          }
          setSuccess(false);
        });
    } else {
      setErrors(formErrors);
      window.alert(t("login.fillAll"));
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = `${API_URL}/auth/google`;
  };

  const defaultTheme = createTheme();

  function Copyright(props) {
    return (
      <Typography
        variant="body2"
        color="text.secondary"
        align="center"
        {...props}
      >
        {`${t("login.copyright")} `}
        <Link color="inherit" href="/">
          TrafficShop
        </Link>{" "}
        {new Date().getFullYear()}
        {"."}
      </Typography>
    );
  }

  return (
    <Container component="main" maxWidth="xs">
      <CssBaseline />
      <Box
        sx={{
          marginTop: 8,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <Avatar sx={{ m: 1, bgcolor: "primary.main" }}>
          <LockOutlinedIcon />
        </Avatar>
        <Typography component="h1" variant="h5">
          {t("login.title")}
        </Typography>
        <div className="mt-5 mb-2 w-100 d-flex justify-content-center align-items-center">
          <GoogleButton
            label={t("login.google")}
            onClick={handleGoogleLogin}
            // The Vietnamese label needs more than the default 240px.
            style={{ width: lang === "vi" ? "272px" : "240px" }}
          />
        </div>
        <div className="w-75 d-flex align-items-center my-3">
          <hr
            className="flex-grow-1 w-50 align-items-center d-flex border-2 border-dark"
            style={{ height: "1px", padding: "2px" }}
          />
          <span className="mx-2 text-muted fw-bold">{t("login.or")}</span>
          <hr
            className="flex-grow-1 w-50 border-2 border-dark"
            style={{ height: "1px", padding: "2px" }}
          />
        </div>

        <Box component="form" onSubmit={handleSubmit}>
          <TextField
            margin="normal"
            required
            fullWidth
            id="email"
            label={t("login.email")}
            name="email"
            autoComplete="email"
            autoFocus
            value={values.email}
            onChange={handleChange}
            error={!!errors.email}
            helperText={errors.email}
          />

          <TextField
            margin="normal"
            required
            fullWidth
            name="password"
            label={t("login.password")}
            type="password"
            id="password"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            error={!!errors.password}
            helperText={errors.password}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2 }}
          >
            {t("login.submit")}
          </Button>
          <Grid container>
            <Grid item>
              <Link href="/signup" variant="body2">
                {t("login.noAccount")}
              </Link>
            </Grid>
          </Grid>
        </Box>
      </Box>
      <Copyright sx={{ mt: 8, mb: 4 }} />
    </Container>
  );
};

export default Login;
