import { useState } from "react";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import { useLanguage } from "../../i18n/language";

const PasswordField = (props) => {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();
  return (
    <TextField
      required
      fullWidth
      id="password"
      name="password"
      label={t("login.password")}
      type={visible ? "text" : "password"}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton
              edge="end"
              sx={{ width: 44, height: 44 }}
              onClick={() => setVisible((v) => !v)}
              aria-label={t(visible ? "login.hide" : "login.show")}
            >
              <i
                className={`fa-regular ${visible ? "fa-eye-slash" : "fa-eye"}`}
                style={{ width: 22, fontSize: 17 }}
                aria-hidden="true"
              />
            </IconButton>
          </InputAdornment>
        ),
      }}
      {...props}
    />
  );
};

export default PasswordField;
