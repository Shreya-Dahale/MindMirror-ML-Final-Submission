import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Grid2 as Grid,
  Paper,
  Stack,
  TextField,
  Typography,
  useTheme,
} from "@mui/material";
import { PieChart } from "@mui/x-charts/PieChart";
import AddIcon from "@mui/icons-material/Add";
import BedtimeOutlinedIcon from "@mui/icons-material/BedtimeOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import CheckIcon from "@mui/icons-material/Check";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import ParkOutlinedIcon from "@mui/icons-material/ParkOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import TrainOutlinedIcon from "@mui/icons-material/TrainOutlined";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import { createJournal, getInsights, listJournals, retryJournalAnalysis } from "../services/api";
import CrisisNotice from "../components/CrisisNotice";
import { COMFORT_COLORS, UI } from "../theme/theme";

const SESSION_DRAFT_KEY = "mindmirror_session_draft";
const MAX_PROMPT_CHARS = 5000;

const DONUT_PALETTE = [
  "chartLine", // resolved per color mode
  "#F2A7C3", // warm peach
  "#A9C6F0", // soft slate blue
  "#CDB8EC", // lavender
  "#E3DAF2", // warm sand
];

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

function getTodayLocalIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatHeaderDateTime() {
  const now = new Date();
  const datePart = now.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timePart = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} • ${timePart}`;
}

function PromptCard({ number, title, optional, placeholder, value, onChange, inputRef, id }) {
  return (
    <Paper sx={{ p: 2.5, borderRadius: 2 }}>
      <Stack spacing={1.25}>
        <Stack direction="row" alignItems="center" spacing={1.25}>
          <Box
            aria-hidden="true"
            sx={{
              width: 26,
              height: 26,
              minWidth: 26,
              borderRadius: "50%",
              backgroundColor: COMFORT_COLORS.pastelSage,
              color: COMFORT_COLORS.deepSage,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              fontSize: "0.85rem",
            }}
          >
            {number}
          </Box>
          <Typography
            component="label"
            htmlFor={id}
            variant="h3"
            sx={{ color: COMFORT_COLORS.warmCharcoal, fontWeight: 700 }}
          >
            {title}{" "}
            {optional && (
              <Typography component="span" variant="body2" sx={{ fontStyle: "italic", fontWeight: 400 }}>
                (Optional)
              </Typography>
            )}
          </Typography>
        </Stack>

        <TextField
          id={id}
          inputRef={inputRef}
          placeholder={placeholder}
          multiline
          minRows={3}
          fullWidth
          value={value}
          onChange={onChange}
          inputProps={{ maxLength: MAX_PROMPT_CHARS }}
        />

        <Typography variant="caption" color="text.secondary" textAlign="right">
          {value.length} / {MAX_PROMPT_CHARS}
        </Typography>
      </Stack>
    </Paper>
  );
}

export default function Journal() {
  const chart = useTheme().palette.chart;
  const [dayText, setDayText] = useState("");
  const [upsetText, setUpsetText] = useState("");
  const [excitingText, setExcitingText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [retryingId, setRetryingId] = useState(null);
  const [error, setError] = useState("");
  const [latestResult, setLatestResult] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [todayEntries, setTodayEntries] = useState([]);
  const [whyOpen, setWhyOpen] = useState({});
  const [showAllEmotions, setShowAllEmotions] = useState(false);

  const dayInputRef = useRef(null);
  const todayIso = getTodayLocalIso();
  const [headerTimestamp] = useState(() => formatHeaderDateTime());

  const loadTodayAndSuggestions = async () => {
    try {
      const [journalsRes, insightsRes] = await Promise.all([
        listJournals({ date: todayIso }),
        getInsights({ from: todayIso, to: todayIso }),
      ]);
      setTodayEntries(journalsRes.journals || []);
      setSuggestions(insightsRes.suggestions || []);
    } catch {
      // Ignore initial load errors
    }
  };

  useEffect(() => {
    try {
      const savedDraft = sessionStorage.getItem(SESSION_DRAFT_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        setDayText(parsed.dayText || "");
        setUpsetText(parsed.upsetText || "");
        setExcitingText(parsed.excitingText || "");
      }
    } catch {
      // Ignore draft parse errors
    }
    loadTodayAndSuggestions();
  }, [todayIso]);

  useEffect(() => {
    try {
      if (dayText || upsetText || excitingText) {
        sessionStorage.setItem(
          SESSION_DRAFT_KEY,
          JSON.stringify({ dayText, upsetText, excitingText })
        );
      } else {
        sessionStorage.removeItem(SESSION_DRAFT_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [dayText, upsetText, excitingText]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!dayText.trim() && !upsetText.trim() && !excitingText.trim()) {
      setError("Please write a response in at least one prompt before saving.");
      return;
    }

    setSubmitting(true);
    setError("");
    setShowAllEmotions(false);
    try {
      const res = await createJournal({
        localDate: todayIso,
        dayText,
        upsetText,
        excitingText,
      });
      setLatestResult(res);
      setDayText("");
      setUpsetText("");
      setExcitingText("");
      sessionStorage.removeItem(SESSION_DRAFT_KEY);
      await loadTodayAndSuggestions();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Could not save your journal right now. Your text is still in the editor."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = async (journalId) => {
    setRetryingId(journalId);
    try {
      const res = await retryJournalAnalysis(journalId);
      setLatestResult(res);
      await loadTodayAndSuggestions();
    } catch (err) {
      setError(
        err.response?.data?.error || "Retry failed. Please check if the ML service is running."
      );
    } finally {
      setRetryingId(null);
    }
  };

  const handleStartAnother = () => {
    setLatestResult(null);
    setError("");
    setShowAllEmotions(false);
    setTimeout(() => dayInputRef.current?.focus(), 50);
  };

  const activeAnalysis = latestResult?.analysis || null;
  const detectedEmotions = activeAnalysis?.detectedEmotions || [];
  const topDonutEmotions = detectedEmotions.slice(0, 4);
  const remainingPct = Math.max(
    0,
    Math.round(
      (100 - topDonutEmotions.reduce((sum, item) => sum + Number(item.percentage || 0), 0)) * 10
    ) / 10
  );

  const donutData = topDonutEmotions.map((item, idx) => ({
    id: item.label,
    value: Number(item.percentage),
    label: item.label.charAt(0).toUpperCase() + item.label.slice(1),
    color: idx % DONUT_PALETTE.length === 0 ? chart.chartLine : DONUT_PALETTE[idx % DONUT_PALETTE.length],
  }));
  if (remainingPct > 0.5 && detectedEmotions.length > 4) {
    donutData.push({
      id: "other-emotions",
      value: remainingPct,
      label: "Other detected",
      color: DONUT_PALETTE[4],
    });
  }

  const allEmotionEntries = activeAnalysis?.emotionPercentages
    ? Object.entries(activeAnalysis.emotionPercentages)
    : [];

  return (
    <Stack spacing={3}>
      {/* Header row matching reference */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ sm: "center" }}
        gap={2}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box
            aria-hidden="true"
            sx={{
              width: 44,
              height: 44,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="38" height="38" viewBox="0 0 38 38" fill="none">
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
            <Typography variant="h1">My Journal</Typography>
            <Typography variant="body2">Take a moment to reflect on your day.</Typography>
          </Box>
        </Stack>

        <Chip
          icon={<CalendarTodayOutlinedIcon fontSize="small" />}
          label={headerTimestamp}
          sx={{
            backgroundColor: COMFORT_COLORS.cream,
            border: `1px solid ${COMFORT_COLORS.softSand}`,
            px: 1,
            height: 38,
            fontWeight: 600,
            color: COMFORT_COLORS.warmCharcoal,
          }}
        />
      </Stack>

      {latestResult?.safetyCheck?.crisisKeywordsDetected && <CrisisNotice />}

      {/* Two-column main workspace */}
      <Grid container spacing={3} alignItems="flex-start">
        {/* Left: 3 guided prompts */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <form onSubmit={handleSubmit}>
            <Stack spacing={2}>
              {error && (
                <Alert severity="error" role="alert">
                  {error}
                </Alert>
              )}

              <PromptCard
                id="journal-day-text"
                number={1}
                title="What did you do today?"
                placeholder="Describe the moments of your day..."
                value={dayText}
                inputRef={dayInputRef}
                onChange={(e) => {
                  setDayText(e.target.value);
                  setError("");
                }}
              />

              <PromptCard
                id="journal-upset-text"
                number={2}
                title="What upset you?"
                optional
                placeholder="You can skip this if nothing applies..."
                value={upsetText}
                onChange={(e) => {
                  setUpsetText(e.target.value);
                  setError("");
                }}
              />

              <PromptCard
                id="journal-exciting-text"
                number={3}
                title="What did you find exciting?"
                optional
                placeholder="What was something you enjoyed?..."
                value={excitingText}
                onChange={(e) => {
                  setExcitingText(e.target.value);
                  setError("");
                }}
              />

              <Typography variant="caption" color="text.secondary">
                All answered prompts affect your emotion breakdown and Happiness Index; Tension
                Signal uses Prompt 1 only. Drafts stay only in this browser tab until saved.
              </Typography>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ sm: "center" }}
                gap={1.5}
                sx={{ pt: 0.5 }}
              >
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <LockOutlinedIcon fontSize="small" sx={{ color: COMFORT_COLORS.warmGrey }} />
                  <Typography variant="caption" color="text.secondary">
                    Your entries are private and only visible to you.
                  </Typography>
                </Stack>

                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  startIcon={<SaveOutlinedIcon aria-hidden="true" />}
                  disabled={submitting}
                  sx={{ minWidth: 165 }}
                >
                  {submitting ? "Saving..." : "Save Journal"}
                </Button>
              </Stack>
            </Stack>
          </form>
        </Grid>

        {/* Right: Journal Saved & Live Breakdown Panel */}
        <Grid size={{ xs: 12, lg: 5 }}>
          <Paper sx={{ overflow: "hidden", borderRadius: 2 }}>
            {/* Top status header */}
            <Box
              sx={{
                p: 2.5,
                backgroundColor: latestResult
                  ? COMFORT_COLORS.pastelSage
                  : COMFORT_COLORS.warmBeige,
                borderBottom: `1px solid ${COMFORT_COLORS.softSand}`,
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 42,
                    height: 42,
                    minWidth: 42,
                    borderRadius: "50%",
                    backgroundColor: latestResult
                      ? COMFORT_COLORS.deepSage
                      : COMFORT_COLORS.softSand,
                    color: latestResult ? UI.onPrimary : COMFORT_COLORS.warmCharcoal,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CheckIcon />
                </Box>
                <Box>
                  <Typography variant="h2" sx={{ fontSize: "1.25rem" }}>
                    {latestResult ? "Journal Saved!" : "Ready when you are"}
                  </Typography>
                  <Typography variant="body2">
                    {latestResult
                      ? "Here's what we found:"
                      : "Save today's entry to see your experimental breakdown, themes, and suggestions."}
                  </Typography>
                </Box>
              </Stack>
            </Box>

            <Stack spacing={2.5} sx={{ p: 2.5 }}>
              {!latestResult ? (
                <Typography variant="body2" color="text.secondary">
                  One journal a day is enough, and you can add another entry anytime today.
                </Typography>
              ) : latestResult.journal?.analysisStatus === "failed" ? (
                <Alert
                  severity="warning"
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      startIcon={<RefreshIcon />}
                      disabled={retryingId === latestResult.journal._id}
                      onClick={() => handleRetry(latestResult.journal._id)}
                    >
                      {retryingId === latestResult.journal._id ? "Retrying..." : "Retry"}
                    </Button>
                  }
                >
                  Your journal is safely saved, but the ML analysis service could not be reached.
                </Alert>
              ) : (
                <>
                  {/* Experimental index pills */}
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    <Chip
                      size="small"
                      label={`Happiness Index: ${
                        activeAnalysis?.happinessIndex !== null &&
                        activeAnalysis?.happinessIndex !== undefined
                          ? `${activeAnalysis.happinessIndex} / 100`
                          : "No clear result"
                      }`}
                      sx={{ backgroundColor: COMFORT_COLORS.pastelSage, fontWeight: 600 }}
                    />
                    <Chip
                      size="small"
                      label={`Tension: ${
                        activeAnalysis?.tensionSignal !== null &&
                        activeAnalysis?.tensionSignal !== undefined
                          ? `${activeAnalysis.tensionSignal} / 100`
                          : "No data"
                      }`}
                      sx={{ backgroundColor: COMFORT_COLORS.pastelBlue, fontWeight: 600 }}
                    />
                  </Stack>

                  {/* Emotion Breakdown with Donut + Legend */}
                  <Box>
                    <Typography variant="h3" sx={{ color: COMFORT_COLORS.warmCharcoal, mb: 1 }}>
                      Emotion Breakdown
                    </Typography>

                    {activeAnalysis?.status === "no_clear_result" ? (
                      <Typography variant="body2">
                        No clear result — none of the emotion scores crossed their detection cut-off.
                      </Typography>
                    ) : activeAnalysis?.status === "no_data" ? (
                      <Typography variant="body2">No data to analyse.</Typography>
                    ) : (
                      <Stack spacing={1.5}>
                        <Stack direction={{ xs: "column", sm: "row" }} alignItems="center" spacing={1}>
                          <Box sx={{ width: 155, height: 155, flexShrink: 0 }}>
                            <PieChart
                              series={[
                                {
                                  data: donutData,
                                  innerRadius: 36,
                                  outerRadius: 68,
                                  paddingAngle: 2,
                                  cornerRadius: 3,
                                },
                              ]}
                              width={155}
                              height={155}
                              slotProps={{ legend: { hidden: true } }}
                              margin={{ top: 4, bottom: 4, left: 4, right: 4 }}
                            />
                          </Box>

                          <Stack spacing={0.75} sx={{ flex: 1, width: "100%" }}>
                            {donutData.map((slice) => (
                              <Stack
                                key={slice.id}
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                              >
                                <Stack direction="row" alignItems="center" spacing={1}>
                                  <Box
                                    sx={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: "50%",
                                      backgroundColor: slice.color,
                                      flexShrink: 0,
                                    }}
                                  />
                                  <Typography variant="body2" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                                    {slice.label}
                                  </Typography>
                                </Stack>
                                <Typography variant="body2" sx={{ fontWeight: 700, color: COMFORT_COLORS.warmCharcoal }}>
                                  {slice.value.toFixed(1)}%
                                </Typography>
                              </Stack>
                            ))}
                          </Stack>
                        </Stack>

                        {/* Tone split summary & Show All 28 emotions */}
                        <Typography variant="caption" color="text.secondary">
                          Tone split: Positive {activeAnalysis?.toneSplit?.positive ?? 0}% • Negative{" "}
                          {activeAnalysis?.toneSplit?.negative ?? 0}% • Neutral{" "}
                          {activeAnalysis?.toneSplit?.neutral ?? 0}% • Unclear{" "}
                          {activeAnalysis?.toneSplit?.unclear ?? 0}% (experimental)
                        </Typography>

                        {allEmotionEntries.length > 0 && (
                          <Box>
                            <Button
                              size="small"
                              variant="text"
                              aria-expanded={showAllEmotions}
                              endIcon={showAllEmotions ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                              onClick={() => setShowAllEmotions((v) => !v)}
                              sx={{ px: 0 }}
                            >
                              {showAllEmotions ? "Hide full 28-emotion list" : "Show all emotions"}
                            </Button>
                            <Collapse in={showAllEmotions}>
                              <Stack direction="row" flexWrap="wrap" gap={0.6} sx={{ mt: 1 }}>
                                {allEmotionEntries.map(([lbl, pct]) => (
                                  <Chip
                                    key={lbl}
                                    size="small"
                                    variant="outlined"
                                    label={`${lbl}: ${Number(pct).toFixed(1)}%`}
                                    sx={{ textTransform: "capitalize" }}
                                  />
                                ))}
                              </Stack>
                            </Collapse>
                          </Box>
                        )}
                      </Stack>
                    )}
                  </Box>

                  {/* Themes */}
                  <Box>
                    <Typography variant="h3" sx={{ color: COMFORT_COLORS.warmCharcoal, mb: 1 }}>
                      Themes
                    </Typography>
                    {activeAnalysis?.themes?.all?.length > 0 ? (
                      <Stack direction="row" flexWrap="wrap" gap={1}>
                        {activeAnalysis.themes.all.map((theme) => (
                          <Chip
                            key={theme}
                            icon={THEME_ICONS[theme] || THEME_ICONS.other}
                            label={theme}
                            sx={{
                              textTransform: "capitalize",
                              backgroundColor: COMFORT_COLORS.warmBeige,
                              border: `1px solid ${COMFORT_COLORS.softSand}`,
                              fontWeight: 600,
                            }}
                          />
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2">No specific themes tagged.</Typography>
                    )}
                  </Box>

                  <Divider />

                  {/* Reflection Suggestions */}
                  <Box>
                    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 1 }}>
                      <LightbulbOutlinedIcon fontSize="small" sx={{ color: COMFORT_COLORS.deepSage }} />
                      <Typography variant="h3" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                        Reflection Suggestions
                      </Typography>
                    </Stack>

                    <Stack spacing={1}>
                      {suggestions.map((s) => {
                        const open = Boolean(whyOpen[s.ruleId]);
                        return (
                          <Box
                            key={s.ruleId}
                            sx={{
                              p: 1.5,
                              borderRadius: 1.5,
                              backgroundColor: COMFORT_COLORS.warmBeige,
                              border: `1px solid ${COMFORT_COLORS.softSand}`,
                            }}
                          >
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="flex-start"
                              gap={1}
                            >
                              <Typography variant="body2" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                                {s.message}
                              </Typography>
                              <Button
                                size="small"
                                variant="text"
                                aria-expanded={open}
                                endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                                onClick={() =>
                                  setWhyOpen((prev) => ({ ...prev, [s.ruleId]: !prev[s.ruleId] }))
                                }
                                sx={{ minWidth: "auto", px: 0.75, flexShrink: 0 }}
                              >
                                Why?
                              </Button>
                            </Stack>
                            <Collapse in={open}>
                              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.75 }}>
                                {s.reason}
                              </Typography>
                            </Collapse>
                          </Box>
                        );
                      })}
                    </Stack>
                  </Box>
                </>
              )}

              <Button
                type="button"
                variant="outlined"
                fullWidth
                startIcon={<AddIcon aria-hidden="true" />}
                onClick={handleStartAnother}
              >
                Add Another Journal
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      {/* Today's saved entries */}
      {todayEntries.length > 0 && (
        <Paper sx={{ p: 3 }}>
          <Stack spacing={1.5}>
            <Typography variant="h3">
              Saved today ({todayEntries.length} {todayEntries.length === 1 ? "entry" : "entries"})
            </Typography>
            {todayEntries.map((entry, idx) => (
              <Box
                key={entry._id}
                sx={{
                  p: 1.5,
                  borderRadius: 1,
                  backgroundColor: COMFORT_COLORS.warmBeige,
                  border: `1px solid ${COMFORT_COLORS.softSand}`,
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: "text.primary" }}>
                    Entry #{todayEntries.length - idx} —{" "}
                    {new Date(entry.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip
                      size="small"
                      label={
                        entry.analysisStatus === "completed"
                          ? `Happiness: ${entry.analysis?.happinessIndex ?? "N/A"}`
                          : entry.analysisStatus === "failed"
                          ? "Analysis pending retry"
                          : "Pending"
                      }
                      sx={{ backgroundColor: COMFORT_COLORS.cream }}
                    />
                    {entry.analysisStatus === "failed" && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        disabled={retryingId === entry._id}
                        onClick={() => handleRetry(entry._id)}
                      >
                        Retry
                      </Button>
                    )}
                  </Stack>
                </Stack>
                {entry.dayText && (
                  <Typography variant="body2" sx={{ mt: 0.75 }} noWrap>
                    {entry.dayText}
                  </Typography>
                )}
              </Box>
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
