import { createTheme } from "@mui/material/styles";

// MindMirror concept "Aura Bloom", with a dark counterpart. Pages read COMFORT_COLORS / UI as
// CSS variables so they follow the active mode; MUI's palette gets the raw values.
const LIGHT = {
  colors: {
    warmBeige: "#F8EEEA", cream: "#FFFBF8", softSand: "#E9D3CC", pastelSage: "#EADDFE",
    pastelBlue: "#DCE6FB", pastelPeach: "#FFD9D2", pastelLavender: "#EFE0FA", deepSage: "#6A2BD9",
    deepSageDark: "#5320B0", warmCharcoal: "#2A1233", warmGrey: "#6B5473", mutedBrick: "#C21E56",
  },
  ui: {
    onPrimary: "#FFFFFF", chartFill: "#E3D3FF", chartLine: "#7C3AED", statViolet: "#F1E7FF",
    statPink: "#FFE4E0", statBlue: "#E4ECFD", calendarBg: "#FFF7F3", softViolet: "#F6EDFF",
    hoverViolet: "#EADDFE", hoverViolet2: "#DCC9FB", hoverPink: "#FFD0C8", inkViolet: "#4C1D95",
    inkBlue: "#2F4F9D",
  },
};

// Dark keeps the plum cast of the brand, with flat surfaces that step up in lightness.
const DARK = {
  colors: {
    warmBeige: "#19161D", cream: "#221E27", softSand: "#38313F", pastelSage: "#342C45",
    pastelBlue: "#29303F", pastelPeach: "#422C32", pastelLavender: "#31293C", deepSage: "#BBA4E8",
    deepSageDark: "#CDBBF0", warmCharcoal: "#E9E4EC", warmGrey: "#A99FAF", mutedBrick: "#E8909F",
  },
  ui: {
    onPrimary: "#211830", chartFill: "#3A3050", chartLine: "#A28BD6", statViolet: "#2D2739",
    statPink: "#38282E", statBlue: "#262C39", calendarBg: "#1D1A22", softViolet: "#292431",
    hoverViolet: "#3D3450", hoverViolet2: "#473C5C", hoverPink: "#52343C", inkViolet: "#CDBBF0",
    inkBlue: "#AFC0E8",
  },
};

const toVars = (tokens) => Object.fromEntries(Object.keys(tokens).map((k) => [k, `var(--mm-${k})`]));
const toRootVars = ({ colors, ui }) =>
  Object.fromEntries(Object.entries({ ...colors, ...ui }).map(([k, v]) => [`--mm-${k}`, v]));

export const COMFORT_COLORS = toVars(LIGHT.colors);
export const UI = toVars(LIGHT.ui);

function getAccents(dark) {
  return dark
    ? {
        background: "none",
        glass: "#221E27",
        cardBorder: "1px solid #322C39",
        shadowSoft: "none",
        cta: { bg: "#E5C36B", text: "#231B10", hover: "#EFD285", border: "1.5px solid #E5C36B" },
      }
    : {
        background: "radial-gradient(700px 520px at 6% 4%, #FF9EBBcc 0%, transparent 62%), radial-gradient(760px 560px at 96% 8%, #B79BFFcc 0%, transparent 62%), radial-gradient(640px 480px at 70% 100%, #FFE08Acc 0%, transparent 62%), linear-gradient(160deg, #FBF1EE 0%, #F6ECF4 100%)",
        glass: "rgba(255, 251, 248, 0.78)",
        cardBorder: "1px solid rgba(255,255,255,0.9)",
        shadowSoft: "0 10px 36px rgba(106, 43, 217, 0.12)",
        cta: { bg: "#FFD65A", text: "#2A1233", hover: "#FFC82B", border: "1.5px solid #2A1233" },
      };
}

// Fine film grain over the whole app (trend: tactile, anti-flat). Pure CSS, no image files.
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";

export function getTheme(mode) {
  const dark = mode === "dark";
  const tokens = dark ? DARK : LIGHT;
  const c = tokens.colors;
  const ACCENTS = getAccents(dark);
  const surfaceBlur = dark ? "none" : "blur(14px)";
  const tone = (light, darkTone) => (dark ? darkTone : light);

  return createTheme({
  palette: {
    mode,
    primary: { main: c.deepSage, dark: c.deepSageDark, contrastText: tokens.ui.onPrimary },
    secondary: { main: c.warmGrey, contrastText: tokens.ui.onPrimary },
    error: { main: c.mutedBrick, contrastText: tokens.ui.onPrimary },
    info: tone({ main: "#2F4F9D", dark: "#233B78", light: "#A9C6F0", contrastText: "#FFFFFF" }, { main: "#9DB4EA", contrastText: "#151B2B" }),
    success: tone({ main: "#1F7A62", dark: "#165B49", light: "#BFE3DA", contrastText: "#FFFFFF" }, { main: "#86C9B4", contrastText: "#10231D" }),
    warning: tone({ main: "#9A6412", dark: "#7A4E0D", light: "#F3DDB5", contrastText: "#FFFFFF" }, { main: "#D9B26A", contrastText: "#241A08" }),
    background: { default: c.warmBeige, paper: c.cream },
    text: { primary: c.warmCharcoal, secondary: c.warmGrey },
    divider: c.softSand,
    mindmirror: COMFORT_COLORS,
      // Real color values for x-charts, which cannot parse CSS variables.
      chart: { ...tokens.colors, ...tokens.ui },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"Source Sans 3", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: { fontFamily: '"Lora", Georgia, serif', fontWeight: 600, fontSize: "1.875rem", color: c.warmCharcoal, lineHeight: 1.25 },
    h2: { fontFamily: '"Lora", Georgia, serif', fontWeight: 600, fontSize: "1.375rem", color: c.warmCharcoal, lineHeight: 1.3 },
    h3: { fontWeight: 600, fontSize: "1.0625rem", color: c.deepSage, lineHeight: 1.35 },
    body1: { fontSize: "1rem", lineHeight: 1.6, color: c.warmCharcoal },
    body2: { fontSize: "0.9375rem", lineHeight: 1.5, color: c.warmGrey },
    button: { textTransform: "none", fontWeight: 700 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ":root": { ...toRootVars(tokens), colorScheme: mode },
        body: {
          backgroundColor: c.warmBeige,
          backgroundImage: ACCENTS.background,
          backgroundAttachment: "fixed",
          color: c.warmCharcoal,
        },
        "body::after": {
          display: dark ? "none" : "block",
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
          outline: `3px solid ${c.deepSage}`,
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
          backdropFilter: surfaceBlur,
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
          backdropFilter: surfaceBlur,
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
        outlined: { backgroundColor: tone("rgba(255,255,255,0.55)", "transparent") },
      },
    },
    MuiAlert: { styleOverrides: { root: { boxShadow: "none", backdropFilter: "none" } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: tone("rgba(255,255,255,0.85)", "#1D1A22"),
          borderRadius: 14,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: tone("#9C8AA6", "#5A5063") },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: c.warmCharcoal },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: c.deepSage, borderWidth: 2 },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: tone("rgba(255, 251, 248, 0.7)", "#19161D"),
          backdropFilter: tone("blur(16px)", "none"),
          color: c.warmCharcoal,
          borderBottom: ACCENTS.cardBorder,
        },
      },
    },
  },
});
}
