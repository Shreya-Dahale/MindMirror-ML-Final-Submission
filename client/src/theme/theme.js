import { createTheme } from "@mui/material/styles";

// MindMirror Comfort Colour Palette & Style Rules (Project Plan Section 7)
export const COMFORT_COLORS = {
  warmBeige: "#F7F3EC",
  cream: "#FFFDF9",
  softSand: "#E5DCCF",
  pastelSage: "#DCE5D8",
  pastelBlue: "#DCE6EC",
  pastelPeach: "#F1DDD3",
  pastelLavender: "#E6E0EC",
  deepSage: "#4F6B57",
  deepSageDark: "#3D5544",
  warmCharcoal: "#3F3A36",
  warmGrey: "#6B625B",
  mutedBrick: "#8A4B3C",
};

const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: COMFORT_COLORS.deepSage,
      dark: COMFORT_COLORS.deepSageDark,
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: COMFORT_COLORS.warmGrey,
      contrastText: "#FFFFFF",
    },
    error: {
      main: COMFORT_COLORS.mutedBrick,
      contrastText: "#FFFFFF",
    },
    background: {
      default: COMFORT_COLORS.warmBeige,
      paper: COMFORT_COLORS.cream,
    },
    text: {
      primary: COMFORT_COLORS.warmCharcoal,
      secondary: COMFORT_COLORS.warmGrey,
    },
    divider: COMFORT_COLORS.softSand,
    mindmirror: COMFORT_COLORS,
  },
  shape: {
    borderRadius: 8,
  },
  typography: {
    fontFamily: '"Source Sans 3", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: {
      fontFamily: '"Lora", Georgia, serif',
      fontWeight: 600,
      fontSize: "1.875rem",
      color: COMFORT_COLORS.warmCharcoal,
      lineHeight: 1.25,
    },
    h2: {
      fontFamily: '"Lora", Georgia, serif',
      fontWeight: 600,
      fontSize: "1.375rem",
      color: COMFORT_COLORS.warmCharcoal,
      lineHeight: 1.3,
    },
    h3: {
      fontWeight: 600,
      fontSize: "1.0625rem",
      color: COMFORT_COLORS.deepSage,
      lineHeight: 1.35,
    },
    body1: {
      fontSize: "1rem",
      lineHeight: 1.6,
      color: COMFORT_COLORS.warmCharcoal,
    },
    body2: {
      fontSize: "0.9375rem",
      lineHeight: 1.5,
      color: COMFORT_COLORS.warmGrey,
    },
    button: {
      textTransform: "none",
      fontWeight: 600,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: COMFORT_COLORS.warmBeige,
          color: COMFORT_COLORS.warmCharcoal,
        },
        "a:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible": {
          outline: `3px solid ${COMFORT_COLORS.deepSage}`,
          outlineOffset: "2px",
        },
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: COMFORT_COLORS.cream,
          border: `1px solid ${COMFORT_COLORS.softSand}`,
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: COMFORT_COLORS.cream,
          border: `1px solid ${COMFORT_COLORS.softSand}`,
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 8,
          minHeight: 42,
          paddingInline: 18,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: COMFORT_COLORS.cream,
          // Project Plan 7.1: Soft sand is too light for input outlines; use warm grey border
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: COMFORT_COLORS.warmGrey,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: COMFORT_COLORS.warmCharcoal,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: COMFORT_COLORS.deepSage,
            borderWidth: 2,
          },
        },
      },
    },
    MuiAppBar: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundColor: COMFORT_COLORS.cream,
          color: COMFORT_COLORS.warmCharcoal,
          borderBottom: `1px solid ${COMFORT_COLORS.softSand}`,
        },
      },
    },
  },
});

export default theme;
