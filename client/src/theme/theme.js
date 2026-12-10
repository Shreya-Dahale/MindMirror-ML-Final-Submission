import { createTheme } from "@mui/material/styles";

// MindMirror concept "Aura Bloom". KEY NAMES in COMFORT_COLORS are kept from the old palette so
// every page keeps working; only the values changed.
export const COMFORT_COLORS = {
  warmBeige: "#F8EEEA",
  cream: "#FFFBF8",
  softSand: "#E9D3CC",
  pastelSage: "#EADDFE",
  pastelBlue: "#DCE6FB",
  pastelPeach: "#FFD9D2",
  pastelLavender: "#EFE0FA",
  deepSage: "#6A2BD9",
  deepSageDark: "#5320B0",
  warmCharcoal: "#2A1233",
  warmGrey: "#6B5473",
  mutedBrick: "#C21E56",
};

export const ACCENTS = {
  aurora: "radial-gradient(700px 520px at 6% 4%, #FF9EBBcc 0%, transparent 62%), radial-gradient(760px 560px at 96% 8%, #B79BFFcc 0%, transparent 62%), radial-gradient(640px 480px at 70% 100%, #FFE08Acc 0%, transparent 62%), linear-gradient(160deg, #FBF1EE 0%, #F6ECF4 100%)",
  glass: "rgba(255, 251, 248, 0.78)",
  cardBorder: "1px solid rgba(255,255,255,0.9)",
  shadowSoft: "0 10px 36px rgba(106, 43, 217, 0.12)",
  cta: { bg: "#FFD65A", text: "#2A1233", hover: "#FFC82B", border: "1.5px solid #2A1233" },
};

export const UI = {
  onPrimary: "#FFFFFF",
  chartFill: "#E3D3FF",
  chartLine: "#7C3AED",
  statViolet: "#F1E7FF",
  statPink: "#FFE4E0",
  statBlue: "#E4ECFD",
  calendarBg: "#FFF7F3",
  softViolet: "#F6EDFF",
  hoverViolet: "#EADDFE",
  hoverViolet2: "#DCC9FB",
  hoverPink: "#FFD0C8",
  inkViolet: "#4C1D95",
  inkBlue: "#2F4F9D",
};

// Fine film grain over the whole app (trend: tactile, anti-flat). Pure CSS, no image files.
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: COMFORT_COLORS.deepSage, dark: COMFORT_COLORS.deepSageDark, contrastText: UI.onPrimary },
    secondary: { main: COMFORT_COLORS.warmGrey, contrastText: UI.onPrimary },
    error: { main: COMFORT_COLORS.mutedBrick, contrastText: UI.onPrimary },
    info: { main: "#2F4F9D", dark: "#233B78", light: "#A9C6F0", contrastText: UI.onPrimary },
    success: { main: "#1F7A62", dark: "#165B49", light: "#BFE3DA", contrastText: UI.onPrimary },
    warning: { main: "#9A6412", dark: "#7A4E0D", light: "#F3DDB5", contrastText: UI.onPrimary },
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
          opacity: 0.05,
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
          borderRadius: 26,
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
          borderRadius: 26,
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
        outlined: { backgroundColor: "rgba(255,255,255,0.55)" },
      },
    },
    MuiAlert: { styleOverrides: { root: { boxShadow: "none", backdropFilter: "none" } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: "rgba(255,255,255,0.85)",
          borderRadius: 14,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: "#9C8AA6" },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: COMFORT_COLORS.warmCharcoal },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: COMFORT_COLORS.deepSage, borderWidth: 2 },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: "rgba(255, 251, 248, 0.7)",
          backdropFilter: "blur(16px)",
          color: COMFORT_COLORS.warmCharcoal,
          borderBottom: ACCENTS.cardBorder,
        },
      },
    },
  },
});

export default theme;
