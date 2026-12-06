import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Grid2 as Grid,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckIcon from "@mui/icons-material/Check";
import { listQuizzes, submitQuiz } from "../services/api";
import { COMFORT_COLORS } from "../theme/theme";

const WHO5_STEPS = [
  {
    title: "Cheerful & good spirits",
    subtitle: "How often you felt cheerful",
    statement: "I have felt cheerful and in good spirits",
  },
  {
    title: "Calm & relaxed",
    subtitle: "How often you felt calm",
    statement: "I have felt calm and relaxed",
  },
  {
    title: "Active & vigorous",
    subtitle: "Energy and activity level",
    statement: "I have felt active and vigorous",
  },
  {
    title: "Fresh & rested",
    subtitle: "Waking up feeling rested",
    statement: "I woke up feeling fresh and rested",
  },
  {
    title: "Daily life interests",
    subtitle: "Things that interest you",
    statement: "My daily life has been filled with things that interest me",
  },
];

const WHO5_OPTIONS = [
  { label: "All of the time", value: 5, badgeBg: COMFORT_COLORS.pastelSage },
  { label: "Most of the time", value: 4, badgeBg: COMFORT_COLORS.pastelSage },
  { label: "More than half of the time", value: 3, badgeBg: COMFORT_COLORS.pastelBlue },
  { label: "Less than half of the time", value: 2, badgeBg: COMFORT_COLORS.pastelBlue },
  { label: "Some of the time", value: 1, badgeBg: COMFORT_COLORS.pastelPeach },
  { label: "At no time", value: 0, badgeBg: COMFORT_COLORS.pastelPeach },
];

export default function Quiz() {
  const [activeStep, setActiveStep] = useState(0);
  const [answers, setAnswers] = useState([null, null, null, null, null]);
  const [history, setHistory] = useState([]);
  const [latestResult, setLatestResult] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await listQuizzes();
      setHistory(res.quizzes || []);
    } catch {
      // Ignore initial load error
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const currentStep = WHO5_STEPS[activeStep];
  const answeredCount = answers.filter((a) => a !== null).length;

  const handleSelect = (val) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[activeStep] = Number(val);
      return next;
    });
    setError("");
  };

  const handleNext = () => {
    if (answers[activeStep] === null) {
      setError("Please select an option for this statement before continuing.");
      return;
    }
    setError("");
    if (activeStep < WHO5_STEPS.length - 1) {
      setActiveStep((s) => s + 1);
    }
  };

  const handleBack = () => {
    setError("");
    if (activeStep > 0) {
      setActiveStep((s) => s - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const firstMissing = answers.findIndex((a) => a === null);
    if (firstMissing !== -1) {
      setActiveStep(firstMissing);
      setError("Please answer all five statements before calculating your WHO-5 score.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await submitQuiz(answers);
      setLatestResult(res);
      setAnswers([null, null, null, null, null]);
      setActiveStep(0);
      await loadHistory();
    } catch (err) {
      setError(err.response?.data?.error || "Could not submit quiz right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack spacing={3}>
      {latestResult && (
        <Paper
          sx={{
            p: 3,
            backgroundColor: COMFORT_COLORS.pastelLavender,
            borderColor: "#B7AEC6",
          }}
        >
          <Stack spacing={1.5}>
            <Typography variant="h2">
              Your WHO-5 score: {latestResult.quizResult.percentageScore} / 100
            </Typography>
            <Typography variant="body2" sx={{ color: "text.primary" }}>
              Raw score: {latestResult.quizResult.rawScore} / 25 (raw × 4 ={" "}
              {latestResult.quizResult.percentageScore})
            </Typography>
            <Alert severity={latestResult.interpretation.belowCutoff ? "warning" : "info"}>
              {latestResult.interpretation.guidance}
            </Alert>
          </Stack>
        </Paper>
      )}

      {/* Two-column stepper quiz card */}
      <Paper sx={{ overflow: "hidden", borderRadius: 2 }}>
        <Grid container>
          {/* Left sidebar stepper */}
          <Grid
            size={{ xs: 12, md: 4 }}
            sx={{
              p: { xs: 2.5, sm: 3.5 },
              backgroundColor: COMFORT_COLORS.cream,
              borderRight: { md: `1px solid ${COMFORT_COLORS.softSand}` },
              borderBottom: { xs: `1px solid ${COMFORT_COLORS.softSand}`, md: "none" },
            }}
          >
            <Stack spacing={2.5}>
              <Box>
                <Chip
                  size="small"
                  label="Optional • WHO-5 (Last 2 weeks)"
                  sx={{
                    mb: 1.25,
                    backgroundColor: COMFORT_COLORS.pastelLavender,
                    fontWeight: 600,
                  }}
                />
                <Typography variant="h1" sx={{ fontSize: "1.625rem", mb: 0.75 }}>
                  Check your well-being
                </Typography>
                <Typography variant="body2">
                  Follow the 5 statements below. Results are calculated and shown separately from
                  daily mood journaling.
                </Typography>
              </Box>

              <Box component="nav" aria-label="WHO-5 steps" sx={{ position: "relative" }}>
                <Stack spacing={2}>
                  {WHO5_STEPS.map((step, idx) => {
                    const isAnswered = answers[idx] !== null;
                    const isActive = idx === activeStep;
                    const selectedOpt = isAnswered
                      ? WHO5_OPTIONS.find((o) => o.value === answers[idx])
                      : null;

                    return (
                      <Box
                        key={step.title}
                        sx={{ position: "relative", display: "flex", alignItems: "flex-start", gap: 1.5 }}
                      >
                        {/* Vertical connecting line between markers */}
                        {idx < WHO5_STEPS.length - 1 && (
                          <Box
                            aria-hidden="true"
                            sx={{
                              position: "absolute",
                              left: 11,
                              top: 26,
                              bottom: -18,
                              width: "2px",
                              backgroundColor: isAnswered
                                ? COMFORT_COLORS.deepSage
                                : COMFORT_COLORS.softSand,
                            }}
                          />
                        )}

                        <Box
                          component="button"
                          type="button"
                          onClick={() => {
                            setActiveStep(idx);
                            setError("");
                          }}
                          aria-current={isActive ? "step" : undefined}
                          sx={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 1.5,
                            width: "100%",
                            textAlign: "left",
                            background: "transparent",
                            border: "none",
                            p: 0.5,
                            m: -0.5,
                            borderRadius: 1,
                            cursor: "pointer",
                            "&:hover": {
                              backgroundColor: COMFORT_COLORS.warmBeige,
                            },
                          }}
                        >
                          {/* Step circle indicator */}
                          <Box
                            aria-hidden="true"
                            sx={{
                              width: 24,
                              height: 24,
                              minWidth: 24,
                              borderRadius: "50%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              mt: 0.15,
                              backgroundColor: isAnswered
                                ? COMFORT_COLORS.deepSage
                                : isActive
                                ? COMFORT_COLORS.pastelSage
                                : COMFORT_COLORS.cream,
                              border: `2px solid ${
                                isAnswered || isActive
                                  ? COMFORT_COLORS.deepSage
                                  : COMFORT_COLORS.softSand
                              }`,
                              color: isAnswered ? "#FFFFFF" : COMFORT_COLORS.deepSage,
                              zIndex: 1,
                            }}
                          >
                            {isAnswered ? (
                              <CheckIcon sx={{ fontSize: 15 }} />
                            ) : isActive ? (
                              <Box
                                sx={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: "50%",
                                  backgroundColor: COMFORT_COLORS.deepSage,
                                }}
                              />
                            ) : null}
                          </Box>

                          <Box sx={{ minWidth: 0 }}>
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: isActive || isAnswered ? 700 : 500,
                                color: isActive
                                  ? COMFORT_COLORS.warmCharcoal
                                  : isAnswered
                                  ? COMFORT_COLORS.deepSage
                                  : COMFORT_COLORS.warmGrey,
                              }}
                            >
                              {step.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block">
                              {selectedOpt ? `${selectedOpt.label} (${selectedOpt.value})` : step.subtitle}
                            </Typography>
                          </Box>
                        </Box>
                      </Box>
                    );
                  })}
                </Stack>
              </Box>
            </Stack>
          </Grid>

          {/* Right question & 3x2 option cards */}
          <Grid
            size={{ xs: 12, md: 8 }}
            sx={{
              p: { xs: 2.5, sm: 4 },
              backgroundColor: COMFORT_COLORS.warmBeige,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <form onSubmit={handleSubmit} style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <Stack spacing={3}>
                <Box>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} sx={{ mb: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      Over the last two weeks, choose what is closest to how you have felt:
                    </Typography>
                    <Box
                      aria-hidden="true"
                      sx={{
                        width: 34,
                        height: 34,
                        minWidth: 34,
                        borderRadius: "50%",
                        backgroundColor: COMFORT_COLORS.softSand,
                        color: COMFORT_COLORS.warmCharcoal,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 700,
                        fontSize: "0.85rem",
                      }}
                    >
                      {String(activeStep + 1).padStart(2, "0")}
                    </Box>
                  </Stack>

                  <Typography variant="h2" sx={{ fontSize: { xs: "1.25rem", sm: "1.5rem" } }}>
                    {currentStep.statement}
                  </Typography>
                </Box>

                {error && (
                  <Alert severity="error" role="alert">
                    {error}
                  </Alert>
                )}

                <Box component="fieldset" sx={{ border: "none", p: 0, m: 0 }}>
                  <legend
                    style={{
                      position: "absolute",
                      width: 1,
                      height: 1,
                      overflow: "hidden",
                      clipPath: "inset(50%)",
                    }}
                  >
                    {currentStep.statement}
                  </legend>

                  <Grid container spacing={1.75}>
                    {WHO5_OPTIONS.map((opt) => {
                      const selected = answers[activeStep] === opt.value;
                      const inputId = `who5-step-${activeStep}-opt-${opt.value}`;

                      return (
                        <Grid key={opt.value} size={{ xs: 12, sm: 6, md: 4 }}>
                          <Box
                            component="label"
                            htmlFor={inputId}
                            sx={{
                              position: "relative",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              textAlign: "center",
                              minHeight: 124,
                              p: 2,
                              borderRadius: 1.5,
                              cursor: "pointer",
                              backgroundColor: COMFORT_COLORS.cream,
                              border: selected
                                ? `2px solid ${COMFORT_COLORS.deepSage}`
                                : `1px solid ${COMFORT_COLORS.softSand}`,
                              transition: "border-color 120ms ease, background-color 120ms ease",
                              "&:hover": {
                                borderColor: COMFORT_COLORS.deepSage,
                              },
                              "&:has(input:focus-visible)": {
                                outline: `3px solid ${COMFORT_COLORS.deepSage}`,
                                outlineOffset: "2px",
                              },
                            }}
                          >
                            <input
                              id={inputId}
                              type="radio"
                              name={`who5-q-${activeStep}`}
                              value={opt.value}
                              checked={selected}
                              onChange={() => handleSelect(opt.value)}
                              style={{
                                position: "absolute",
                                width: 1,
                                height: 1,
                                overflow: "hidden",
                                clipPath: "inset(50%)",
                              }}
                            />

                            {selected && (
                              <Box
                                aria-hidden="true"
                                sx={{
                                  position: "absolute",
                                  top: -8,
                                  right: -8,
                                  width: 24,
                                  height: 24,
                                  borderRadius: "50%",
                                  backgroundColor: COMFORT_COLORS.deepSage,
                                  color: "#FFFFFF",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  border: `2px solid ${COMFORT_COLORS.warmBeige}`,
                                }}
                              >
                                <CheckIcon sx={{ fontSize: 14 }} />
                              </Box>
                            )}

                            <Box
                              aria-hidden="true"
                              sx={{
                                width: 34,
                                height: 34,
                                borderRadius: 1,
                                backgroundColor: opt.badgeBg,
                                color: COMFORT_COLORS.warmCharcoal,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                fontSize: "0.95rem",
                                mb: 1.25,
                              }}
                            >
                              {opt.value}
                            </Box>

                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 700,
                                color: COMFORT_COLORS.warmCharcoal,
                                lineHeight: 1.3,
                              }}
                            >
                              {opt.label}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.25 }}>
                              {opt.value} {opt.value === 1 ? "point" : "points"}
                            </Typography>
                          </Box>
                        </Grid>
                      );
                    })}
                  </Grid>
                </Box>
              </Stack>

              {/* Bottom navigation row */}
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                flexWrap="wrap"
                gap={2}
                sx={{ mt: 4, pt: 2.5, borderTop: `1px solid ${COMFORT_COLORS.softSand}` }}
              >
                <Typography variant="caption" color="text.secondary">
                  {answeredCount} of {WHO5_STEPS.length} answered • Retake is most useful after ~14
                  days
                </Typography>

                <Stack direction="row" spacing={1.5}>
                  <Button
                    type="button"
                    variant="text"
                    startIcon={<ArrowBackIcon aria-hidden="true" />}
                    disabled={activeStep === 0}
                    onClick={handleBack}
                  >
                    Back
                  </Button>

                  {activeStep < WHO5_STEPS.length - 1 ? (
                    <Button
                      type="button"
                      variant="contained"
                      endIcon={<ArrowForwardIcon aria-hidden="true" />}
                      onClick={handleNext}
                    >
                      Next
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      variant="contained"
                      endIcon={<CheckIcon aria-hidden="true" />}
                      disabled={submitting}
                    >
                      {submitting ? "Scoring..." : "Calculate WHO-5 score"}
                    </Button>
                  )}
                </Stack>
              </Stack>
            </form>
          </Grid>
        </Grid>
      </Paper>

      {/* Quiz History & Mandatory Attribution */}
      <Paper sx={{ p: 3 }}>
        <Stack spacing={1.5}>
          <Typography variant="h3">Quiz history (psychometric well-being only)</Typography>
          {history.length === 0 ? (
            <Typography variant="body2">No WHO-5 quizzes completed yet.</Typography>
          ) : (
            history.map((item) => (
              <Stack
                key={item._id}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                flexWrap="wrap"
                gap={1}
                sx={{
                  p: 1.5,
                  borderRadius: 1,
                  backgroundColor: COMFORT_COLORS.warmBeige,
                  border: `1px solid ${COMFORT_COLORS.softSand}`,
                }}
              >
                <Typography variant="body2" sx={{ color: "text.primary" }}>
                  {new Date(item.completedAt).toLocaleString()}
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Chip
                    size="small"
                    label={`Score: ${item.percentageScore} / 100 (raw ${item.rawScore}/25)`}
                    sx={{ backgroundColor: COMFORT_COLORS.pastelLavender }}
                  />
                  {item.percentageScore < 50 && (
                    <Chip size="small" color="warning" variant="outlined" label="Below 50 cut-off" />
                  )}
                </Stack>
              </Stack>
            ))
          )}
          <Divider sx={{ my: 1 }} />
          {/* Mandatory WHO-5 Attribution (Project Plan 3.3) */}
          <Typography variant="caption" color="text.secondary">
            World Health Organization. The World Health Organization-Five Well-Being Index (WHO-5).
            Geneva: World Health Organization; 2024. License: CC-BY-NC-SA 3.0 IGO.
          </Typography>
        </Stack>
      </Paper>
    </Stack>
  );
}
