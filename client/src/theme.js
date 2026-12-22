import { createTheme } from "@mui/material/styles";

const theme = createTheme({
  palette: {
    primary: { main: "#4b5f00", dark: "#3a4a00", light: "#e9f0c9" },
    error: { main: "#b3261e" },
    text: { primary: "#1c1a16", secondary: "#655d50" },
    background: { default: "#fbf4ea", paper: "#fffaf2" },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily:
      '"Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    button: { textTransform: "none", fontWeight: 600 },
  },
});

export default theme;
