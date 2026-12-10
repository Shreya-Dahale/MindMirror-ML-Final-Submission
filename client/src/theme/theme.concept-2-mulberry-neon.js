import { createTheme } from "@mui/material/styles";

// MindMirror concept "Mulberry Neon". KEY NAMES in COMFORT_COLORS are kept from the old palette so
// every page keeps working; only the values changed.
export const COMFORT_COLORS = {
  warmBeige: "#1B0E27",
  cream: "#2A173D",
  softSand: "#4A2B66",
  pastelSage: "#3B2260",
  pastelBlue: "#22305F",
  pastelPeach: "#5A2147",
  pastelLavender: "#402765",
  deepSage: "#C58BFF",
  deepSageDark: "#AD6CF5",
  warmCharcoal: "#FBEFFF",
  warmGrey: "#CDB3E0",
  mutedBrick: "#FF7AA8",
};

export const ACCENTS = {
  aurora: "radial-gradient(760px 560px at 4% 2%, #FF3D8B66 0%, transparent 62%), radial-gradient(800px 600px at 98% 8%, #8B3DFF66 0%, transparent 62%), radial-gradient(700px 520px at 60% 104%, #3D6BFF55 0%, transparent 62%), linear-gradient(160deg, #1D0F2A 0%, #140A22 100%)",
  glass: "rgba(44, 24, 66, 0.68)",
  cardBorder: "1px solid rgba(255,255,255,0.10)",
  shadowSoft: "0 12px 40px rgba(0, 0, 0, 0.40)",
  cta: { bg: "#FFE08A", text: "#1B0E27", hover: "#FFD35C", border: "none" },
};

export const UI = {
  onPrimary: "#1B0E27",
  chartFill: "#4A2B7A",
  chartLine: "#D3A6FF",
  statViolet: "#2E1A4A",
  statPink: "#45193A",
  statBlue: "#1B2B55",
  calendarBg: "#24132F",
  softViolet: "#2E1A4A",
  hoverViolet: "#3B2260",
  hoverViolet2: "#4A2B7A",
  hoverPink: "#5A2147",
  inkViolet: "#E3C7FF",
  inkBlue: "#9CC3F5",
};

// Fine film grain over the whole app (trend: tactile, anti-flat). Pure CSS, no image files.
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: COMFORT_COLORS.deepSage, dark: COMFORT_COLORS.deepSageDark, contrastText: UI.onPrimary },
    secondary: { main: COMFORT_COLORS.warmGrey, contrastText: UI.onPrimary },
    error: { main: COMFORT_COLORS.mutedBrick, contrastText: UI.onPrimary },
    info: { main: "#8DB8FF", dark: "#6FA0F0", light: "#22305F", contrastText: UI.onPrimary },
    success: { main: "#6FD3B8", dark: "#4FB89B", light: "#17463B", contrastText: UI.onPrimary },
    warning: { main: "#F2C46D", dark: "#D9A84A", light: "#4A3510", contrastText: UI.onPrimary },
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
          opacity: 0.07,
          mixBlendMode: "screen",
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
        outlined: { backgroundColor: "rgba(255,255,255,0.04)" },
      },
    },
    MuiAlert: { styleOverrides: { root: { boxShadow: "none", backdropFilter: "none" } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: "rgba(255,255,255,0.06)",
          borderRadius: 14,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: "#8A62AD" },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: COMFORT_COLORS.warmCharcoal },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: COMFORT_COLORS.deepSage, borderWidth: 2 },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: "rgba(27, 14, 39, 0.72)",
          backdropFilter: "blur(16px)",
          color: COMFORT_COLORS.warmCharcoal,
          borderBottom: ACCENTS.cardBorder,
        },
      },
    },
  },
});

export default theme;
