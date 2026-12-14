import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Grid2 as Grid,
  LinearProgress,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import { LineChart } from "@mui/x-charts/LineChart";
import { PieChart } from "@mui/x-charts/PieChart";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import BedtimeOutlinedIcon from "@mui/icons-material/BedtimeOutlined";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import ParkOutlinedIcon from "@mui/icons-material/ParkOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import SentimentSatisfiedAltOutlinedIcon from "@mui/icons-material/SentimentSatisfiedAltOutlined";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import TrainOutlinedIcon from "@mui/icons-material/TrainOutlined";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import { useAuth } from "../context/AuthContext";
import { getInsights, listJournals, seedFictionalDemo } from "../services/api";
import { COMFORT_COLORS, UI } from "../theme/theme";

const THEME_ICONS = {
  studies: <SchoolOutlinedIcon fontSize="small" />,
  work: <WorkOutlineIcon fontSize="small" />,
  sleep: <BedtimeOutlinedIcon fontSize="small" />,
  health: <FavoriteBorderIcon fontSize="small" />,
  family: <HomeOutlinedIcon fontSize="small" />,
  friends: <GroupOutlinedIcon fontSize="small" />,
  travel: <TrainOutlinedIcon fontSize="small" />,
  nature: <ParkOutlinedIcon fontSize="small" />,
  hobbies: <PaletteOutlinedIcon fontSize="small" />,
  other: <LabelOutlinedIcon fontSize="small" />,
};

function addDaysIso(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function formatShortDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatActivityTime(localDate, createdAt) {
  const today = getTodayIso();
  const time = new Date(createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (localDate === today) return `Today, ${time}`;
  return `${formatShortDate(localDate)}, ${time}`;
}

export default function Dashboard() {
  const chart = useTheme().palette.chart;
  const { profile } = useAuth();
  const [rangeDays, setRangeDays] = useState(7);
  const [data, setData] = useState(null);
  const [recentJournals, setRecentJournals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState("");
  const [expandedWhy, setExpandedWhy] = useState({});

  const loadDashboard = useCallback(async (days) => {
    setLoading(true);
    setError("");
    try {
      const to = getTodayIso();
      const from = addDaysIso(to, -(days - 1));
      const [insightsRes, journalsRes] = await Promise.all([
        getInsights({ from, to }),
        listJournals(),
      ]);
      setData(insightsRes);
      setRecentJournals((journalsRes.journals || []).slice(0, 2));
    } catch (err) {
      setError(err.response?.data?.error || "Could not load dashboard insights.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(rangeDays);
  }, [loadDashboard, rangeDays]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    setError("");
    try {
      await seedFictionalDemo();
      await loadDashboard(rangeDays);
    } catch (err) {
      setError(err.response?.data?.error || "Could not load sample history.");
    } finally {
      setSeeding(false);
    }
  };

  const metrics = data?.dailyMetrics || [];
  const summary = data?.summary || {};
  const suggestions = data?.suggestions || [];
  const latestAssessment = data?.latestAssessment;

  // Average tone split across last 7 days of valid metrics
  const toneAverages = useMemo(() => {
    const today = getTodayIso();
    const from7 = addDaysIso(today, -6);
    const valid = metrics.filter(
      (m) => m.localDate >= from7 && (m.validAnalysisCount || 0) > 0 && m.toneSplit
    );
    if (valid.length === 0) {
      return null;
    }
    const avgKey = (k) =>
      Math.round(
        (valid.reduce((s, m) => s + Number(m.toneSplit[k] || 0), 0) / valid.length) * 10
      ) / 10;

    return [
      { id: "positive", label: "Positive", value: avgKey("positive"), color: chart.chartLine },
      { id: "negative", label: "Negative", value: avgKey("negative"), color: "#F2A7C3" },
      { id: "neutral", label: "Neutral", value: avgKey("neutral"), color: "#A9C6F0" },
      { id: "unclear", label: "Unclear", value: avgKey("unclear"), color: "#CDB8EC" },
    ];
  }, [metrics, chart]);

  const dominantTone = useMemo(() => {
    if (!toneAverages) return null;
    return [...toneAverages].sort((a, b) => b.value - a.value)[0];
  }, [toneAverages]);

  const combinedThemes = useMemo(() => {
    const difficult = (summary.recurringThemes?.possibleDifficultMomentThemes || []).map((t) => ({
      ...t,
      kind: "difficult",
    }));
    const positive = (summary.recurringThemes?.positiveMomentThemes || []).map((t) => ({
      ...t,
      kind: "positive",
    }));
    const overall = (summary.recurringThemes?.overall || []).map((t) => ({
      ...t,
      kind: "overall",
    }));

    const seen = new Set();
    const merged = [];
    for (const item of [...difficult, ...positive, ...overall]) {
      if (!seen.has(item.theme)) {
        seen.add(item.theme);
        merged.push(item);
      }
    }
    return merged.slice(0, 6);
  }, [summary]);

  if (loading) {
    return (
      <Stack alignItems="center" sx={{ py: 6 }}>
        <CircularProgress aria-label="Loading dashboard" />
      </Stack>
    );
  }

  const xDates = metrics.map((m) => formatShortDate(m.localDate));
  const happinessSeries = metrics.map((m) => m.happinessIndex ?? null);
  const tensionSeries = metrics.map((m) => m.tensionSignal ?? null);
  const displayName = profile?.displayName?.trim() || "there";

  return (
    <Stack spacing={3}>
      {/* Greeting Hero Row */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ md: "center" }}
        gap={2}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box
            aria-hidden="true"
            sx={{ width: 42, height: 42, display: { xs: "none", sm: "flex" }, alignItems: "center", justifyContent: "center" }}
          >
            <svg width="36" height="36" viewBox="0 0 38 38" fill="none">
              <path
                d="M19 34V12M19 18C14 18 9 14 8 8C14 8 18 12 19 18ZM19 24C24 24 29 20 30 14C24 14 20 18 19 24ZM19 12C19 7 22 4 26 3C26 8 23 11 19 12Z"
                stroke={UI.chartLine}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={UI.chartFill}
              />
            </svg>
          </Box>
          <Box>
            <Typography variant="h1" sx={{ mb: 0.4 }}>
              {getTimeGreeting()}, {displayName}
            </Typography>
            <Typography variant="body2">
              Take a moment to check in with yourself and explore your well-being.
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
          {metrics.length === 0 && (
            <Button variant="outlined" onClick={handleSeedDemo} disabled={seeding}>
              {seeding ? "Loading sample..." : "Load fictional sample history"}
            </Button>
          )}
          <Button
            component={RouterLink}
            to="/journal"
            variant="contained"
            size="large"
            startIcon={<EditOutlinedIcon aria-hidden="true" />}
          >
            Write Today&apos;s Journal
          </Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {/* Row 1: 3 Experimental KPI Cards + Desk Illustration accent */}
      <Grid container spacing={2} alignItems="stretch">
        <Grid size={{ xs: 12, sm: 6, lg: 3.3 }}>
          <Paper
            sx={{
              p: 2.5,
              height: "100%",
              borderRadius: 2,
              backgroundColor: UI.statViolet,
            }}
          >
            <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    backgroundColor: COMFORT_COLORS.pastelSage,
                    color: COMFORT_COLORS.deepSage,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <SentimentSatisfiedAltOutlinedIcon />
                </Box>
                <Box>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Typography variant="body2" sx={{ fontWeight: 600, color: COMFORT_COLORS.warmCharcoal }}>
                      Happiness Index
                    </Typography>
                    <Tooltip title="Experimental: 50 + (positive% − negative%) ÷ 2 across answered prompts.">
                      <InfoOutlinedIcon sx={{ fontSize: 15, color: COMFORT_COLORS.warmGrey }} />
                    </Tooltip>
                  </Stack>
                  <Typography variant="h2" sx={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
                    {summary.averageHappinessLast7 !== null && summary.averageHappinessLast7 !== undefined
                      ? `${Math.round(summary.averageHappinessLast7)} `
                      : "No data"}
                    {summary.averageHappinessLast7 !== null && summary.averageHappinessLast7 !== undefined && (
                      <Typography component="span" variant="body2" color="text.secondary">
                        / 100
                      </Typography>
                    )}
                  </Typography>
                </Box>
              </Stack>

              {summary.trend?.eligible && typeof summary.trend.delta === "number" && (
                <Box sx={{ textAlign: "right" }}>
                  <Chip
                    size="small"
                    label={`${summary.trend.delta > 0 ? "+" : ""}${Math.round(summary.trend.delta)}`}
                    sx={{
                      backgroundColor: COMFORT_COLORS.pastelSage,
                      color: COMFORT_COLORS.deepSage,
                      fontWeight: 700,
                    }}
                  />
                  <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.25 }}>
                    vs. last 7 days
                  </Typography>
                </Box>
              )}
            </Stack>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3.3 }}>
          <Paper
            sx={{
              p: 2.5,
              height: "100%",
              borderRadius: 2,
              backgroundColor: UI.statPink,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                aria-hidden="true"
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  backgroundColor: COMFORT_COLORS.pastelPeach,
                  color: COMFORT_COLORS.mutedBrick,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <BoltOutlinedIcon />
              </Box>
              <Box>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Typography variant="body2" sx={{ fontWeight: 600, color: COMFORT_COLORS.warmCharcoal }}>
                    Tension Signal
                  </Typography>
                  <Tooltip title="Experimental: Tense language in Prompt 1 only; not measured stress.">
                    <InfoOutlinedIcon sx={{ fontSize: 15, color: COMFORT_COLORS.warmGrey }} />
                  </Tooltip>
                </Stack>
                <Typography variant="h2" sx={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
                  {summary.averageTensionLast7 !== null && summary.averageTensionLast7 !== undefined
                    ? `${Math.round(summary.averageTensionLast7)} `
                    : "No data"}
                  {summary.averageTensionLast7 !== null && summary.averageTensionLast7 !== undefined && (
                    <Typography component="span" variant="body2" color="text.secondary">
                      / 100
                    </Typography>
                  )}
                </Typography>
              </Box>
            </Stack>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3.4 }}>
          <Paper
            sx={{
              p: 2.5,
              height: "100%",
              borderRadius: 2,
              backgroundColor: UI.statBlue,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                aria-hidden="true"
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  backgroundColor: COMFORT_COLORS.pastelBlue,
                  color: COMFORT_COLORS.warmCharcoal,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <CalendarTodayOutlinedIcon fontSize="small" />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Typography variant="body2" sx={{ fontWeight: 600, color: COMFORT_COLORS.warmCharcoal }}>
                    Journaling Consistency
                  </Typography>
                  <Tooltip title="Days with at least one journal in the last 7 days ÷ 7 × 100. Habit metric, not mental health.">
                    <InfoOutlinedIcon sx={{ fontSize: 15, color: COMFORT_COLORS.warmGrey }} />
                  </Tooltip>
                </Stack>
                <Typography variant="h2" sx={{ fontSize: "1.45rem", lineHeight: 1.2, mb: 0.75 }}>
                  {summary.activeJournalDaysLast7 ?? 0}{" "}
                  <Typography component="span" variant="body2" color="text.secondary">
                    / 7 days
                  </Typography>
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center">
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, summary.consistency ?? 0)}
                    sx={{
                      flex: 1,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: COMFORT_COLORS.softSand,
                      "& .MuiLinearProgress-bar": {
                        backgroundColor: UI.chartLine,
                        borderRadius: 4,
                      },
                    }}
                  />
                  <Typography variant="caption" sx={{ fontWeight: 700 }}>
                    {Math.round(summary.consistency ?? 0)}%
                  </Typography>
                </Stack>
              </Box>
            </Stack>
          </Paper>
        </Grid>

        {/* Minimalist calm book & plant badge matching reference */}
        <Grid size={{ xs: 12, sm: 6, lg: 2 }} sx={{ display: { xs: "none", lg: "block" } }}>
          <Paper
            sx={{
              p: 2,
              height: "100%",
              borderRadius: 2,
              backgroundColor: COMFORT_COLORS.warmBeige,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="108" height="78" viewBox="0 0 110 80" fill="none" aria-hidden="true">
              <rect x="12" y="54" width="86" height="14" rx="4" fill={COMFORT_COLORS.pastelSage} stroke="#B9ABEA" />
              <rect x="16" y="42" width="76" height="12" rx="3" fill={COMFORT_COLORS.cream} stroke={COMFORT_COLORS.softSand} />
              <path d="M26 42V28H42V42" fill={COMFORT_COLORS.pastelLavender} />
              <path d="M34 28C34 20 28 15 22 14C22 21 27 26 34 28Z" fill={UI.chartLine} />
              <path d="M34 24C34 16 40 11 46 10C46 17 41 22 34 24Z" fill="#B9ABEA" />
              <rect x="64" y="24" width="22" height="18" rx="4" fill={COMFORT_COLORS.pastelPeach} stroke="#D98AAB" />
              <path d="M86 28H90C92 28 93 30 93 32C93 34 92 36 90 36H86" stroke="#D98AAB" strokeWidth="2" />
            </svg>
          </Paper>
        </Grid>
      </Grid>

      {/* Row 2 & 3 Main Grid: Left (8 cols) + Right (4 cols) */}
      <Grid container spacing={2.5} alignItems="stretch">
        {/* Left 8 columns: Trend Chart + Bottom 3 Cards */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2.5}>
            {/* Mood Trend Card */}
            <Paper sx={{ p: 3, borderRadius: 2 }}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                flexWrap="wrap"
                gap={1.5}
                sx={{ mb: 1.5 }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <ShowChartIcon sx={{ color: COMFORT_COLORS.deepSage }} aria-hidden="true" />
                  <Typography variant="h2" sx={{ fontSize: "1.2rem" }}>
                    Mood Trend — Happiness Index
                  </Typography>
                  <Tooltip title="Week-on-week trend comparison requires at least 3 journal days in each week.">
                    <InfoOutlinedIcon sx={{ fontSize: 16, color: COMFORT_COLORS.warmGrey }} />
                  </Tooltip>
                </Stack>

                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={rangeDays}
                  onChange={(_, val) => val && setRangeDays(val)}
                  aria-label="Chart range"
                >
                  <ToggleButton
                    value={7}
                    sx={{
                      px: 2,
                      "&.Mui-selected": {
                        backgroundColor: COMFORT_COLORS.deepSage,
                        color: UI.onPrimary,
                        "&:hover": { backgroundColor: COMFORT_COLORS.deepSageDark },
                      },
                    }}
                  >
                    7 Days
                  </ToggleButton>
                  <ToggleButton
                    value={30}
                    sx={{
                      px: 2,
                      "&.Mui-selected": {
                        backgroundColor: COMFORT_COLORS.deepSage,
                        color: UI.onPrimary,
                        "&:hover": { backgroundColor: COMFORT_COLORS.deepSageDark },
                      },
                    }}
                  >
                    30 Days
                  </ToggleButton>
                </ToggleButtonGroup>
              </Stack>

              {metrics.length === 0 ? (
                <Alert severity="info" variant="outlined">
                  No journal metrics in this range yet. Write a journal or load the fictional sample
                  history to preview trends.
                </Alert>
              ) : (
                <Box
                  sx={{
                    width: "100%",
                    height: 245,
                    "& .MuiAreaElement-root": { fillOpacity: 0.16 },
                  }}
                >
                  <LineChart
                    xAxis={[{ scaleType: "point", data: xDates }]}
                    yAxis={[{ min: 0, max: 100 }]}
                    series={[
                      {
                        data: happinessSeries,
                        label: "Happiness Index",
                        color: chart.deepSage,
                        area: true,
                        connectNulls: true,
                      },
                      {
                        data: tensionSeries,
                        label: "Tension Signal",
                        color: chart.inkBlue,
                        connectNulls: true,
                      },
                    ]}
                    height={235}
                    margin={{ top: 20, right: 20, bottom: 28, left: 36 }}
                  />
                </Box>
              )}
            </Paper>

            {/* Bottom 3 Cards: Emotional Tone, Recurring Themes, Reflection Suggestions */}
            <Grid container spacing={2} alignItems="stretch">
              {/* 1. Emotional Tone (Last 7 Days) */}
              <Grid size={{ xs: 12, md: 4.3 }}>
                <Paper sx={{ p: 2.5, height: "100%", borderRadius: 2 }}>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <FavoriteBorderIcon fontSize="small" sx={{ color: COMFORT_COLORS.deepSage }} />
                      <Typography variant="h3" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                        Emotional Tone
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        (7d)
                      </Typography>
                    </Stack>

                    {!toneAverages ? (
                      <Typography variant="body2">
                        Save a journal to see your 7-day emotional tone breakdown.
                      </Typography>
                    ) : (
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Box sx={{ position: "relative", width: 120, height: 120, flexShrink: 0 }}>
                          <PieChart
                            series={[
                              {
                                data: toneAverages,
                                innerRadius: 34,
                                outerRadius: 56,
                                paddingAngle: 2,
                                cornerRadius: 2,
                              },
                            ]}
                            width={120}
                            height={120}
                            slotProps={{ legend: { hidden: true } }}
                            margin={{ top: 2, bottom: 2, left: 2, right: 2 }}
                          />
                          {dominantTone && (
                            <Box
                              sx={{
                                position: "absolute",
                                inset: 0,
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                pointerEvents: "none",
                              }}
                            >
                              <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1 }}>
                                {Math.round(dominantTone.value)}%
                              </Typography>
                              <Typography variant="caption" sx={{ fontSize: "0.65rem" }}>
                                {dominantTone.label}
                              </Typography>
                            </Box>
                          )}
                        </Box>

                        <Stack spacing={0.5} sx={{ flex: 1 }}>
                          {toneAverages.map((item) => (
                            <Stack
                              key={item.id}
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                            >
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <Box
                                  sx={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: "50%",
                                    backgroundColor: item.color,
                                  }}
                                />
                                <Typography variant="caption" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                                  {item.label}
                                </Typography>
                              </Stack>
                              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                {Math.round(item.value)}%
                              </Typography>
                            </Stack>
                          ))}
                        </Stack>
                      </Stack>
                    )}
                  </Stack>
                </Paper>
              </Grid>

              {/* 2. Recurring Themes */}
              <Grid size={{ xs: 12, md: 3.5 }}>
                <Paper sx={{ p: 2.5, height: "100%", borderRadius: 2 }}>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <LocalOfferOutlinedIcon fontSize="small" sx={{ color: COMFORT_COLORS.deepSage }} />
                      <Typography variant="h3" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                        Recurring Themes
                      </Typography>
                    </Stack>

                    {combinedThemes.length === 0 ? (
                      <Typography variant="body2">
                        Themes appearing on 3+ days in 14 will show here.
                      </Typography>
                    ) : (
                      <Stack direction="row" flexWrap="wrap" gap={1}>
                        {combinedThemes.map((t) => (
                          <Tooltip
                            key={t.theme}
                            title={
                              t.kind === "difficult"
                                ? `Possible difficult-moment theme (${t.dayCount} days in Prompt 2)`
                                : t.kind === "positive"
                                ? `Positive-moment theme (${t.dayCount} days in Prompt 3)`
                                : `${t.dayCount} days in 14`
                            }
                          >
                            <Chip
                              size="small"
                              icon={THEME_ICONS[t.theme] || THEME_ICONS.other}
                              label={t.theme}
                              sx={{
                                textTransform: "capitalize",
                                fontWeight: 600,
                                backgroundColor:
                                  t.kind === "difficult"
                                    ? COMFORT_COLORS.pastelPeach
                                    : t.kind === "positive"
                                    ? COMFORT_COLORS.pastelSage
                                    : COMFORT_COLORS.pastelBlue,
                              }}
                            />
                          </Tooltip>
                        ))}
                      </Stack>
                    )}
                    <Typography variant="caption" color="text.secondary">
                      Associations only, not proof of cause.
                    </Typography>
                  </Stack>
                </Paper>
              </Grid>

              {/* 3. Reflection Suggestions */}
              <Grid size={{ xs: 12, md: 4.2 }}>
                <Paper sx={{ p: 2.5, height: "100%", borderRadius: 2 }}>
                  <Stack spacing={1.25}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <LightbulbOutlinedIcon fontSize="small" sx={{ color: COMFORT_COLORS.deepSage }} />
                      <Typography variant="h3" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                        Reflection Suggestions
                      </Typography>
                    </Stack>

                    {suggestions.map((s) => {
                      const open = Boolean(expandedWhy[s.ruleId]);
                      return (
                        <Box
                          key={s.ruleId}
                          onClick={() =>
                            setExpandedWhy((prev) => ({ ...prev, [s.ruleId]: !prev[s.ruleId] }))
                          }
                          role="button"
                          tabIndex={0}
                          aria-expanded={open}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setExpandedWhy((prev) => ({ ...prev, [s.ruleId]: !prev[s.ruleId] }));
                            }
                          }}
                          sx={{
                            p: 1.25,
                            borderRadius: 1.5,
                            cursor: "pointer",
                            backgroundColor:
                              s.ruleId === "CRISIS_SUPPORT"
                                ? COMFORT_COLORS.pastelPeach
                                : UI.softViolet,
                            border: `1px solid ${COMFORT_COLORS.softSand}`,
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                            <Typography variant="caption" sx={{ color: COMFORT_COLORS.warmCharcoal, fontWeight: 500 }}>
                              {s.message}
                            </Typography>
                            <ChevronRightIcon
                              fontSize="small"
                              sx={{
                                color: COMFORT_COLORS.warmGrey,
                                transform: open ? "rotate(90deg)" : "none",
                                transition: "transform 150ms",
                                flexShrink: 0,
                              }}
                            />
                          </Stack>
                          <Collapse in={open}>
                            <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.75 }}>
                              Why: {s.reason}
                            </Typography>
                          </Collapse>
                        </Box>
                      );
                    })}
                  </Stack>
                </Paper>
              </Grid>
            </Grid>
          </Stack>
        </Grid>

        {/* Right 4 columns: Recent Activity + A Quick Note */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5} sx={{ height: "100%" }}>
            {/* Recent Activity */}
            <Paper sx={{ p: 2.5, borderRadius: 2, flex: 1 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <CalendarTodayOutlinedIcon fontSize="small" sx={{ color: COMFORT_COLORS.deepSage }} />
                  <Typography variant="h2" sx={{ fontSize: "1.2rem" }}>
                    Recent Activity
                  </Typography>
                </Stack>

                {recentJournals.length === 0 && !latestAssessment ? (
                  <Typography variant="body2">
                    No activity yet. Start a journal or try the optional personality profile.
                  </Typography>
                ) : (
                  <Stack spacing={1.25}>
                    {recentJournals.map((entry) => (
                      <Stack
                        key={entry._id}
                        component={RouterLink}
                        to="/history"
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{
                          p: 1.5,
                          borderRadius: 1.5,
                          textDecoration: "none",
                          backgroundColor: COMFORT_COLORS.warmBeige,
                          border: `1px solid ${COMFORT_COLORS.softSand}`,
                          "&:hover": { backgroundColor: UI.hoverViolet },
                        }}
                      >
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <Box
                            aria-hidden="true"
                            sx={{
                              width: 36,
                              height: 36,
                              borderRadius: "50%",
                              backgroundColor: COMFORT_COLORS.pastelSage,
                              color: COMFORT_COLORS.deepSage,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <MenuBookOutlinedIcon fontSize="small" />
                          </Box>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: COMFORT_COLORS.warmCharcoal }}>
                              Journal Entry
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatActivityTime(entry.localDate, entry.createdAt)}
                            </Typography>
                          </Box>
                        </Stack>
                        <ChevronRightIcon fontSize="small" sx={{ color: COMFORT_COLORS.warmGrey }} />
                      </Stack>
                    ))}

                    {/* Personality & Behaviour Profile entry */}
                    <Stack
                      component={RouterLink}
                      to="/assessment"
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      sx={{
                        p: 1.5,
                        borderRadius: 1.5,
                        textDecoration: "none",
                        backgroundColor: COMFORT_COLORS.warmBeige,
                        border: `1px solid ${COMFORT_COLORS.softSand}`,
                        "&:hover": { backgroundColor: UI.hoverViolet },
                      }}
                    >
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Box
                          aria-hidden="true"
                          sx={{
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            backgroundColor: COMFORT_COLORS.pastelLavender,
                            color: UI.inkViolet,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <AssignmentTurnedInOutlinedIcon fontSize="small" />
                        </Box>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: COMFORT_COLORS.warmCharcoal }}>
                            Personality Profile
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {latestAssessment
                              ? `${latestAssessment.profile?.name || "Profile"} • ${new Date(
                                  latestAssessment.completedAt
                                ).toLocaleDateString()}`
                              : "Optional personality & behaviour snapshot"}
                          </Typography>
                        </Box>
                      </Stack>
                      <ChevronRightIcon fontSize="small" sx={{ color: COMFORT_COLORS.warmGrey }} />
                    </Stack>
                  </Stack>
                )}
              </Stack>
            </Paper>

            {/* A Quick Note Card */}
            <Paper
              sx={{
                p: 2.5,
                borderRadius: 2,
                backgroundColor: COMFORT_COLORS.pastelSage,
              }}
            >
              <Stack spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <InfoOutlinedIcon fontSize="small" sx={{ color: COMFORT_COLORS.deepSage }} />
                  <Typography variant="h2" sx={{ fontSize: "1.15rem" }}>
                    A Quick Note
                  </Typography>
                </Stack>
                <Typography variant="body2" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                  The Happiness Index, Tension Signal, and Consistency are experimental,
                  journal-based indicators for self-awareness, not clinical measures. Your
                  personality profile is kept separate.
                </Typography>
              </Stack>
            </Paper>
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}
