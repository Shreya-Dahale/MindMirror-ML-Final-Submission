import { createTheme } from "@mui/material/styles";

// MindMirror concept "Sorbet Pop". KEY NAMES in COMFORT_COLORS are kept from the old palette so
// every page keeps working; only the values changed.
export const COMFORT_COLORS = {
  warmBeige: "#D9C4F7",
  cream: "#FFF8FC",
  softSand: "#C9AEE8",
  pastelSage: "#EBD9FF",
  pastelBlue: "#D6E6FF",
  pastelPeach: "#FFD3E3",
  pastelLavender: "#E4D2FA",
  deepSage: "#C4166F",
  deepSageDark: "#A00F59",
  warmCharcoal: "#2A1233",
  warmGrey: "#5E4670",
  mutedBrick: "#B3123F",
};

export const ACCENTS = {
  aurora: "radial-gradient(600px 420px at 0% 0%, #FFB3D6aa 0%, transparent 60%), radial-gradient(600px 460px at 100% 100%, #9EC5FFaa 0%, transparent 60%), linear-gradient(160deg, #DCC8F8 0%, #D4C0F5 100%)",
  glass: "#FFF8FC",
  cardBorder: "2px solid #2A1233",
  shadowSoft: "5px 5px 0 #2A1233",
  cta: { bg: "#C4166F", text: "#FFFFFF", hover: "#A00F59", border: "2px solid #2A1233" },
};

export const UI = {
  onPrimary: "#FFFFFF",
  chartFill: "#F3C6DD",
  chartLine: "#C4166F",
  statViolet: "#F0E2FF",
  statPink: "#FFE0EC",
  statBlue: "#E0ECFF",
  calendarBg: "#FFF3F9",
  softViolet: "#F6EAFF",
  hoverViolet: "#EBD9FF",
  hoverViolet2: "#DCC4FA",
  hoverPink: "#FFC4DA",
  inkViolet: "#5B1A8C",
  inkBlue: "#2A4FA5",
};

// Fine film grain over the whole app (trend: tactile, anti-flat). Pure CSS, no image files.
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: COMFORT_COLORS.deepSage, dark: COMFORT_COLORS.deepSageDark, contrastText: UI.onPrimary },
    secondary: { main: COMFORT_COLORS.warmGrey, contrastText: UI.onPrimary },
    error: { main: COMFORT_COLORS.mutedBrick, contrastText: UI.onPrimary },
    info: { main: "#2A4FA5", dark: "#1D3A80", light: "#A9C6F0", contrastText: UI.onPrimary },
    success: { main: "#1F7A62", dark: "#165B49", light: "#BFE3DA", contrastText: UI.onPrimary },
    warning: { main: "#8A5A0E", dark: "#6B4509", light: "#F3DDB5", contrastText: UI.onPrimary },
    background: { default: COMFORT_COLORS.warmBeige, paper: COMFORT_COLORS.cream },
    text: { primary: COMFORT_COLORS.warmCharcoal, secondary: COMFORT_COLORS.warmGrey },
    divider: COMFORT_COLORS.softSand,
    mindmirror: COMFORT_COLORS,
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"Source Sans 3", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: { fontFamily: '"Lora", Georgia, serif', fontWeight: 600, fontSize: "1.875rem", color: COMFORT_COLORS.warmCharcoal, lineHeight: 1.25 },
    h2: { fontFamily: '"Lora", Georgia, serif', fontWeight: 600, fontSize: "1.375rem", color: COMFORT_COLORS.warmCharcoal, lineHeight: 1.3 },
    h3: { fontWeight: 600, fontSize: "1.0625rem", color: COMFORT_COLORS.deepSage, lineHeight: 1.35 },
    body1: { fontSize: "1rem", lineHeight: 1.6, color: COMFORT_COLORS.warmCharcoal },
    body2: { fontSize: "0.9375rem", lineHeight: 1.5, color: COMFORT_COLORS.warmGrey },
    button: { textTransform: "none", fontWeight: 700 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: COMFORT_COLORS.warmBeige,
          backgroundImage: ACCENTS.aurora,
          backgroundAttachment: "fixed",
          color: COMFORT_COLORS.warmCharcoal,
        },
        "body::after": {
          content: '""',
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 2000,
          backgroundImage: GRAIN,
          opacity: 0.04,
          mixBlendMode: "multiply",
        },
        "a:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible": {
          outline: `3px solid ${COMFORT_COLORS.deepSage}`,
          outlineOffset: "2px",
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: ACCENTS.glass,
          backdropFilter: "blur(14px)",
          border: ACCENTS.cardBorder,
          boxShadow: ACCENTS.shadowSoft,
          borderRadius: 18,
        },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: ACCENTS.glass,
          backdropFilter: "blur(14px)",
          border: ACCENTS.cardBorder,
          boxShadow: ACCENTS.shadowSoft,
          borderRadius: 18,
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, minHeight: 44, paddingInline: 22 },
        containedPrimary: {
          backgroundColor: ACCENTS.cta.bg,
          color: ACCENTS.cta.text,
          border: ACCENTS.cta.border,
          "&:hover": { backgroundColor: ACCENTS.cta.hover },
          "&.Mui-disabled": { backgroundColor: "rgba(120,100,140,0.18)", color: "rgba(120,100,140,0.8)", border: "none" },
        },
        outlined: { backgroundColor: "#FFFFFF" },
      },
    },
    MuiAlert: { styleOverrides: { root: { boxShadow: "none", backdropFilter: "none" } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: "#FFFFFF",
          borderRadius: 14,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: "#2A1233" },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: COMFORT_COLORS.warmCharcoal },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: COMFORT_COLORS.deepSage, borderWidth: 2 },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: "#FFF8FC",
          backdropFilter: "blur(16px)",
          color: COMFORT_COLORS.warmCharcoal,
          borderBottom: ACCENTS.cardBorder,
        },
      },
    },
  },
});

export default theme;
