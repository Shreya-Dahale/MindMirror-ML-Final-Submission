import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { CssBaseline, IconButton, ThemeProvider, Tooltip, useMediaQuery } from "@mui/material";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import { getTheme } from "./theme";

const STORAGE_KEY = "mindmirror_color_mode";
const ColorModeContext = createContext({ mode: "light", toggle: () => {} });

function readSavedMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

export function ColorModeProvider({ children }) {
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)", { noSsr: true });
  const [choice, setChoice] = useState(readSavedMode);
  const mode = choice || (systemDark ? "dark" : "light");
  const theme = useMemo(() => getTheme(mode), [mode]);

  useEffect(() => {
    if (!choice) return;
    try {
      localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      // Storage blocked: the choice lasts until the page is closed.
    }
  }, [choice]);

  const value = useMemo(
    () => ({ mode, toggle: () => setChoice(mode === "dark" ? "light" : "dark") }),
    [mode]
  );

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export function ColorModeToggle() {
  const { mode, toggle } = useContext(ColorModeContext);
  const label = mode === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Tooltip title={label}>
      <IconButton aria-label={label} onClick={toggle}>
        {mode === "dark" ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
      </IconButton>
    </Tooltip>
  );
}
