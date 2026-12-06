import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import dayjs from "dayjs";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid2 as Grid,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import { getCalendar, listJournals } from "../services/api";
import EmotionBreakdown from "../components/EmotionBreakdown";
import { COMFORT_COLORS } from "../theme/theme";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function Calendar() {
  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [visibleMonth, setVisibleMonth] = useState(dayjs().startOf("month"));
  const [days, setDays] = useState([]);
  const [dayJournals, setDayJournals] = useState([]);
  const [loadingDay, setLoadingDay] = useState(false);
  const [error, setError] = useState("");

  const [viewJournalTarget, setViewJournalTarget] = useState(null);
  const [viewQuizTarget, setViewQuizTarget] = useState(null);

  const visibleMonthStr = visibleMonth.format("YYYY-MM");
  const selectedIso = selectedDate.format("YYYY-MM-DD");
  const todayIso = dayjs().format("YYYY-MM-DD");

  const loadMonth = useCallback(async (monthStr) => {
    setError("");
    try {
      const res = await getCalendar(monthStr);
      setDays(res.days || []);
    } catch (err) {
      setError(err.response?.data?.error || "Could not load calendar activity.");
    }
  }, []);

  const loadDateJournals = useCallback(async (dateIso) => {
    setLoadingDay(true);
    try {
      const res = await listJournals({ date: dateIso });
      setDayJournals(res.journals || []);
    } catch {
      setDayJournals([]);
    } finally {
      setLoadingDay(false);
    }
  }, []);

  useEffect(() => {
    loadMonth(visibleMonthStr);
  }, [loadMonth, visibleMonthStr]);

  useEffect(() => {
    loadDateJournals(selectedIso);
  }, [loadDateJournals, selectedIso]);

  const dayMap = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const selectedInfo = dayMap.get(selectedIso);

  const calendarCells = useMemo(() => {
    const startOfMonth = visibleMonth.startOf("month");
    const daysInMonth = visibleMonth.daysInMonth();
    const leadingBlanks = startOfMonth.day();
    const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;

    const cells = [];
    for (let i = 0; i < totalCells; i += 1) {
      const dayNumber = i - leadingBlanks + 1;
      if (dayNumber < 1 || dayNumber > daysInMonth) {
        cells.push(null);
      } else {
        cells.push(visibleMonth.date(dayNumber));
      }
    }
    return cells;
  }, [visibleMonth]);

  const activeJournalDaysCount = useMemo(
    () => days.filter((d) => (d.journalCount || 0) > 0).length,
    [days]
  );

  const handleJumpToday = () => {
    const now = dayjs();
    setSelectedDate(now);
    setVisibleMonth(now.startOf("month"));
  };

  const journalCount = dayJournals.length || selectedInfo?.journalCount || 0;
  const quizCount = selectedInfo?.quizCount || 0;

  return (
    <Stack spacing={3}>
      {/* Top header + legend */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ md: "center" }}
        gap={2}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box
            aria-hidden="true"
            sx={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <svg width="38" height="38" viewBox="0 0 38 38" fill="none">
              <path
                d="M19 34V12M19 18C14 18 9 14 8 8C14 8 18 12 19 18ZM19 24C24 24 29 20 30 14C24 14 20 18 19 24ZM19 12C19 7 22 4 26 3C26 8 23 11 19 12Z"
                stroke="#7B9076"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="#DCE5D8"
              />
            </svg>
          </Box>
          <Box>
            <Typography variant="h1">Calendar</Typography>
            <Typography variant="body2">
              Track your journaling activity and explore your entries by date.
            </Typography>
          </Box>
        </Stack>

        {/* Legend pill with shape + color cues (Project Plan 7.2) */}
        <Paper sx={{ px: 2, py: 1, borderRadius: 2 }}>
          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Box
                aria-hidden="true"
                sx={{
                  width: 11,
                  height: 11,
                  borderRadius: "50%",
                  backgroundColor: COMFORT_COLORS.deepSage,
                }}
              />
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                Journal Entry (dot + count)
              </Typography>
            </Stack>

            <Stack direction="row" spacing={0.75} alignItems="center">
              <Box
                aria-hidden="true"
                sx={{
                  width: 10,
                  height: 10,
                  transform: "rotate(45deg)",
                  backgroundColor: COMFORT_COLORS.pastelLavender,
                  border: "1.5px solid #7E6B9B",
                }}
              />
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                WHO-5 Assessment
              </Typography>
            </Stack>
          </Stack>
        </Paper>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {/* Two-column calendar grid + date detail card */}
      <Grid container spacing={3} alignItems="flex-start">
        {/* Left: Monthly grid */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <Paper sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
            {/* Month Toolbar */}
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              gap={1.5}
              sx={{ mb: 2 }}
            >
              <Stack direction="row" alignItems="center" spacing={1}>
                <IconButton
                  size="small"
                  aria-label="Previous month"
                  onClick={() => setVisibleMonth((m) => m.subtract(1, "month"))}
                  sx={{
                    backgroundColor: COMFORT_COLORS.warmBeige,
                    border: `1px solid ${COMFORT_COLORS.softSand}`,
                    borderRadius: 1,
                  }}
                >
                  <ChevronLeftIcon fontSize="small" />
                </IconButton>

                <Typography variant="h2" sx={{ minWidth: 165, textAlign: "center", fontSize: "1.25rem" }}>
                  {visibleMonth.format("MMMM YYYY")}
                </Typography>

                <IconButton
                  size="small"
                  aria-label="Next month"
                  onClick={() => setVisibleMonth((m) => m.add(1, "month"))}
                  sx={{
                    backgroundColor: COMFORT_COLORS.warmBeige,
                    border: `1px solid ${COMFORT_COLORS.softSand}`,
                    borderRadius: 1,
                  }}
                >
                  <ChevronRightIcon fontSize="small" />
                </IconButton>
              </Stack>

              <Button
                size="small"
                variant="outlined"
                startIcon={<CalendarTodayOutlinedIcon fontSize="small" />}
                onClick={handleJumpToday}
                sx={{
                  backgroundColor: COMFORT_COLORS.pastelSage,
                  borderColor: COMFORT_COLORS.softSand,
                  color: COMFORT_COLORS.warmCharcoal,
                }}
              >
                Today
              </Button>
            </Stack>

            {/* Weekday headers */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                backgroundColor: COMFORT_COLORS.warmBeige,
                border: `1px solid ${COMFORT_COLORS.softSand}`,
                borderBottom: "none",
                borderTopLeftRadius: 8,
                borderTopRightRadius: 8,
              }}
            >
              {WEEKDAYS.map((wd) => (
                <Box
                  key={wd}
                  sx={{
                    py: 1,
                    textAlign: "center",
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    color: COMFORT_COLORS.warmGrey,
                  }}
                >
                  {wd}
                </Box>
              ))}
            </Box>

            {/* 7-column day cells */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                borderLeft: `1px solid ${COMFORT_COLORS.softSand}`,
                borderTop: `1px solid ${COMFORT_COLORS.softSand}`,
                borderBottomLeftRadius: 8,
                borderBottomRightRadius: 8,
                overflow: "hidden",
              }}
            >
              {calendarCells.map((cellDate, idx) => {
                if (!cellDate) {
                  return (
                    <Box
                      key={`blank-${idx}`}
                      sx={{
                        minHeight: { xs: 60, sm: 76 },
                        borderRight: `1px solid ${COMFORT_COLORS.softSand}`,
                        borderBottom: `1px solid ${COMFORT_COLORS.softSand}`,
                        backgroundColor: "#FAF7F2",
                      }}
                    />
                  );
                }

                const iso = cellDate.format("YYYY-MM-DD");
                const info = dayMap.get(iso);
                const jCount = info?.journalCount || 0;
                const qCount = info?.quizCount || 0;
                const isSelected = iso === selectedIso;
                const isToday = iso === todayIso;

                return (
                  <Box
                    key={iso}
                    component="button"
                    type="button"
                    onClick={() => setSelectedDate(cellDate)}
                    aria-pressed={isSelected}
                    aria-label={`${cellDate.format("MMMM D, YYYY")}${
                      jCount ? `, ${jCount} journal ${jCount === 1 ? "entry" : "entries"}` : ""
                    }${qCount ? `, ${qCount} WHO-5 quiz` : ""}`}
                    sx={{
                      minHeight: { xs: 60, sm: 76 },
                      p: 0.75,
                      border: "none",
                      borderRight: `1px solid ${COMFORT_COLORS.softSand}`,
                      borderBottom: `1px solid ${COMFORT_COLORS.softSand}`,
                      backgroundColor: isSelected
                        ? "#F3F6F1"
                        : COMFORT_COLORS.cream,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 0.75,
                      cursor: "pointer",
                      "&:hover": {
                        backgroundColor: COMFORT_COLORS.warmBeige,
                      },
                    }}
                  >
                    <Box
                      sx={{
                        width: 30,
                        height: 30,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: isSelected || isToday || jCount > 0 ? 700 : 500,
                        fontSize: "0.92rem",
                        backgroundColor: isSelected
                          ? COMFORT_COLORS.deepSage
                          : isToday
                          ? COMFORT_COLORS.pastelSage
                          : "transparent",
                        color: isSelected ? "#FFFFFF" : COMFORT_COLORS.warmCharcoal,
                      }}
                    >
                      {cellDate.date()}
                    </Box>

                    {/* Non-color + color markers */}
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minHeight: 14 }}>
                      {jCount > 0 && (
                        <Stack direction="row" alignItems="center" spacing={0.25}>
                          <Box
                            aria-hidden="true"
                            sx={{
                              width: 7,
                              height: 7,
                              borderRadius: "50%",
                              backgroundColor: COMFORT_COLORS.deepSage,
                            }}
                          />
                          {jCount > 1 && (
                            <Typography
                              variant="caption"
                              sx={{ fontSize: "0.68rem", fontWeight: 700, color: COMFORT_COLORS.deepSage, lineHeight: 1 }}
                            >
                              {jCount}
                            </Typography>
                          )}
                        </Stack>
                      )}
                      {qCount > 0 && (
                        <Box
                          aria-hidden="true"
                          sx={{
                            width: 7,
                            height: 7,
                            transform: "rotate(45deg)",
                            backgroundColor: COMFORT_COLORS.pastelLavender,
                            border: "1.5px solid #7E6B9B",
                          }}
                        />
                      )}
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          </Paper>
        </Grid>

        {/* Right: Selected date detail panel */}
        <Grid size={{ xs: 12, lg: 5 }}>
          <Paper sx={{ overflow: "hidden", borderRadius: 2 }}>
            <Box
              sx={{
                p: 2.5,
                backgroundColor: COMFORT_COLORS.pastelSage,
                borderBottom: `1px solid ${COMFORT_COLORS.softSand}`,
              }}
            >
              <Typography variant="h2" sx={{ fontSize: "1.35rem", mb: 0.5 }}>
                {selectedDate.format("MMMM D, YYYY")}
              </Typography>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <CalendarTodayOutlinedIcon sx={{ fontSize: 16, color: COMFORT_COLORS.deepSage }} />
                <Typography variant="body2" sx={{ color: COMFORT_COLORS.warmCharcoal, fontWeight: 500 }}>
                  {journalCount === 0 && quizCount === 0
                    ? "No entries recorded on this date"
                    : `${journalCount} Journal ${
                        journalCount === 1 ? "Entry" : "Entries"
                      } • ${quizCount} ${quizCount === 1 ? "Assessment" : "Assessments"}`}
                </Typography>
              </Stack>
            </Box>

            <Stack spacing={1.5} sx={{ p: 2.5 }}>
              {loadingDay ? (
                <Stack alignItems="center" sx={{ py: 3 }}>
                  <CircularProgress size={24} aria-label="Loading date records" />
                </Stack>
              ) : journalCount === 0 && quizCount === 0 ? (
                <Box sx={{ py: 1 }}>
                  <Typography variant="body2" sx={{ mb: 2 }}>
                    Nothing recorded for {selectedDate.format("MMM D")}.
                  </Typography>
                  <Button component={RouterLink} to="/journal" variant="contained" size="small">
                    Write today&apos;s journal
                  </Button>
                </Box>
              ) : (
                <>
                  {dayJournals.map((entry) => {
                    const timeStr = new Date(entry.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                    const preview =
                      entry.dayText || entry.upsetText || entry.excitingText || "Saved journal";

                    return (
                      <Stack
                        key={entry._id}
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        spacing={1.5}
                        sx={{
                          p: 1.5,
                          borderRadius: 1.5,
                          backgroundColor: COMFORT_COLORS.warmBeige,
                          border: `1px solid ${COMFORT_COLORS.softSand}`,
                        }}
                      >
                        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
                          <Box
                            aria-hidden="true"
                            sx={{
                              width: 38,
                              height: 38,
                              minWidth: 38,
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
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: COMFORT_COLORS.warmCharcoal }}>
                              Journal Entry – {timeStr}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap display="block">
                              {preview}
                            </Typography>
                          </Box>
                        </Stack>

                        <Button
                          size="small"
                          onClick={() => setViewJournalTarget(entry)}
                          sx={{
                            backgroundColor: COMFORT_COLORS.pastelSage,
                            color: COMFORT_COLORS.warmCharcoal,
                            fontWeight: 600,
                            flexShrink: 0,
                          }}
                        >
                          View
                        </Button>
                      </Stack>
                    );
                  })}

                  {(selectedInfo?.quizzes || []).map((q) => {
                    const timeStr = new Date(q.completedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    });

                    return (
                      <Stack
                        key={q._id}
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        spacing={1.5}
                        sx={{
                          p: 1.5,
                          borderRadius: 1.5,
                          backgroundColor: COMFORT_COLORS.warmBeige,
                          border: `1px solid ${COMFORT_COLORS.softSand}`,
                        }}
                      >
                        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
                          <Box
                            aria-hidden="true"
                            sx={{
                              width: 38,
                              height: 38,
                              minWidth: 38,
                              borderRadius: "50%",
                              backgroundColor: COMFORT_COLORS.pastelLavender,
                              color: "#5E4F7A",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <AssignmentTurnedInOutlinedIcon fontSize="small" />
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: COMFORT_COLORS.warmCharcoal }}>
                              WHO-5 Assessment – {timeStr}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block">
                              Score: {q.percentageScore}% ({q.rawScore}/25)
                            </Typography>
                          </Box>
                        </Stack>

                        <Button
                          size="small"
                          onClick={() => setViewQuizTarget(q)}
                          sx={{
                            backgroundColor: COMFORT_COLORS.pastelLavender,
                            color: COMFORT_COLORS.warmCharcoal,
                            fontWeight: 600,
                            flexShrink: 0,
                          }}
                        >
                          View
                        </Button>
                      </Stack>
                    );
                  })}
                </>
              )}

              {/* Bottom Quick Insight Box */}
              <Box
                sx={{
                  mt: 1,
                  p: 2,
                  borderRadius: 1.5,
                  backgroundColor: COMFORT_COLORS.pastelSage,
                  border: `1px solid ${COMFORT_COLORS.softSand}`,
                }}
              >
                <Stack direction="row" spacing={1.25} alignItems="flex-start">
                  <LightbulbOutlinedIcon sx={{ color: COMFORT_COLORS.deepSage, mt: 0.2 }} fontSize="small" />
                  <Box>
                    <Typography variant="h3" sx={{ color: COMFORT_COLORS.warmCharcoal, fontSize: "0.95rem" }}>
                      Quick Insight
                    </Typography>
                    <Typography variant="body2" sx={{ color: COMFORT_COLORS.warmCharcoal }}>
                      {activeJournalDaysCount === 0
                        ? `No journals logged in ${visibleMonth.format("MMMM YYYY")} yet.`
                        : `You've journaled on ${activeJournalDaysCount} ${
                            activeJournalDaysCount === 1 ? "day" : "days"
                          } in ${visibleMonth.format("MMMM YYYY")}.`}
                    </Typography>
                  </Box>
                </Stack>
              </Box>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      {/* View Journal Detail Dialog */}
      <Dialog
        open={Boolean(viewJournalTarget)}
        onClose={() => setViewJournalTarget(null)}
        maxWidth="md"
        fullWidth
        aria-labelledby="cal-journal-title"
      >
        <DialogTitle id="cal-journal-title">
          Journal Entry — {selectedDate.format("MMMM D, YYYY")}
        </DialogTitle>
        <DialogContent dividers>
          {viewJournalTarget && (
            <Stack spacing={2}>
              {viewJournalTarget.dayText && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    1. What did you do today?
                  </Typography>
                  <Typography variant="body1">{viewJournalTarget.dayText}</Typography>
                </Box>
              )}
              {viewJournalTarget.upsetText && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    2. What upset you?
                  </Typography>
                  <Typography variant="body1">{viewJournalTarget.upsetText}</Typography>
                </Box>
              )}
              {viewJournalTarget.excitingText && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    3. What did you find exciting?
                  </Typography>
                  <Typography variant="body1">{viewJournalTarget.excitingText}</Typography>
                </Box>
              )}
              <Divider />
              {viewJournalTarget.analysis ? (
                <EmotionBreakdown
                  status={viewJournalTarget.analysis.status}
                  toneSplit={viewJournalTarget.analysis.toneSplit}
                  detectedEmotions={viewJournalTarget.analysis.detectedEmotions}
                  emotionPercentages={viewJournalTarget.analysis.emotionPercentages}
                />
              ) : (
                <Typography variant="body2">Analysis is not available for this entry.</Typography>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button component={RouterLink} to="/history">
            Open in History
          </Button>
          <Button onClick={() => setViewJournalTarget(null)} variant="contained" autoFocus>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* View WHO-5 Quiz Detail Dialog */}
      <Dialog
        open={Boolean(viewQuizTarget)}
        onClose={() => setViewQuizTarget(null)}
        maxWidth="sm"
        fullWidth
        aria-labelledby="cal-quiz-title"
      >
        <DialogTitle id="cal-quiz-title">WHO-5 Well-Being Assessment</DialogTitle>
        <DialogContent dividers>
          {viewQuizTarget && (
            <Stack spacing={1.5}>
              <Typography variant="h2">
                Score: {viewQuizTarget.percentageScore} / 100
              </Typography>
              <Typography variant="body2">
                Raw score: {viewQuizTarget.rawScore} / 25 • Completed{" "}
                {new Date(viewQuizTarget.completedAt).toLocaleString()}
              </Typography>
              {viewQuizTarget.percentageScore < 50 && (
                <Alert severity="warning">
                  A score below 50 is a suggested threshold for checking in with a mental health
                  professional for further assessment. This is not a diagnosis.
                </Alert>
              )}
              <Typography variant="caption" color="text.secondary">
                World Health Organization. The World Health Organization-Five Well-Being Index
                (WHO-5). Geneva: World Health Organization; 2024. License: CC-BY-NC-SA 3.0 IGO.
              </Typography>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewQuizTarget(null)} variant="contained" autoFocus>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
