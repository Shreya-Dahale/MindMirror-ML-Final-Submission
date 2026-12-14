import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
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
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import BedtimeOutlinedIcon from "@mui/icons-material/BedtimeOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import ParkOutlinedIcon from "@mui/icons-material/ParkOutlined";
import CloseIcon from "@mui/icons-material/Close";
import RefreshIcon from "@mui/icons-material/Refresh";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import SearchIcon from "@mui/icons-material/Search";
import TrainOutlinedIcon from "@mui/icons-material/TrainOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import {
  deleteJournal,
  listJournals,
  retryJournalAnalysis,
  updateJournal,
} from "../services/api";
import EmotionBreakdown from "../components/EmotionBreakdown";
import { COMFORT_COLORS, UI } from "../theme/theme";

const PAGE_SIZE = 5;

const GROUP_CHIP_BG = {
  positive: COMFORT_COLORS.pastelSage,
  negative: COMFORT_COLORS.pastelPeach,
  neutral: COMFORT_COLORS.pastelBlue,
  unclear: COMFORT_COLORS.pastelLavender,
};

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

function formatDisplayDate(localDate) {
  if (!localDate) return "";
  const [y, m, d] = localDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDisplayTime(iso) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDateDaysAgoIso(daysAgo) {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

const PROMPTS = [
  ["dayText", "What did you do today?"],
  ["upsetText", "What upset you?"],
  ["excitingText", "What did you find exciting?"],
];

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function highlight(text, query) {
  if (!query) return text;
  return String(text)
    .split(new RegExp(`(${escapeRegExp(query)})`, "gi"))
    .map((part, i) =>
      i % 2 ? (
        <Box component="mark" key={i} sx={{ bgcolor: "#F3D57A", color: "#231B10", borderRadius: "2px" }}>
          {part}
        </Box>
      ) : (
        part
      )
    );
}

// Show the part of the entry that matched, even when it is deep in the second or third answer.
function findSnippet(entry, query) {
  const q = query.toLowerCase();
  for (const [key, prompt] of PROMPTS) {
    const text = entry[key] || "";
    const at = text.toLowerCase().indexOf(q);
    if (at >= 0) {
      // Begin the excerpt on a whole word.
      const start = at > 40 ? text.lastIndexOf(" ", at - 30) + 1 : 0;
      return { prompt, text: `${start > 0 ? "… " : ""}${text.slice(start)}` };
    }
  }
  return null;
}

export default function History() {
  const [journals, setJournals] = useState([]);
  const [dailySummaries, setDailySummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState(null);

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") || "");
  const searchRef = useRef(null);
  const location = useLocation();
  const [dateFilter, setDateFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [viewTarget, setViewTarget] = useState(null);
  const [dailySummaryTarget, setDailySummaryTarget] = useState(null);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ dayText: "", upsetText: "", excitingText: "" });
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listJournals();
      setJournals(res.journals || []);
      setDailySummaries(res.dailySummaries || []);
    } catch (err) {
      setError(err.response?.data?.error || "Could not load journal history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!loading && location.state?.focusSearch) searchRef.current?.focus();
  }, [loading, location.state?.focusSearch]);

  // Keep the query in the address so a refresh or the back button doesn't lose it.
  useEffect(() => {
    const q = searchQuery.trim();
    if (q === (searchParams.get("q") || "")) return;
    setSearchParams(q ? { q } : {}, { replace: true, state: location.state });
  }, [searchQuery, searchParams, setSearchParams, location.state]);

  const summaryByDate = useMemo(
    () => new Map(dailySummaries.map((s) => [s.localDate, s])),
    [dailySummaries]
  );

  const uniqueDates = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const j of journals) {
      if (!seen.has(j.localDate)) {
        seen.add(j.localDate);
        out.push(j.localDate);
      }
    }
    return out;
  }, [journals]);

  const filteredJournals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cutoff7 = getDateDaysAgoIso(6);
    const cutoff30 = getDateDaysAgoIso(29);

    return journals.filter((entry) => {
      if (dateFilter === "last7" && entry.localDate < cutoff7) return false;
      if (dateFilter === "last30" && entry.localDate < cutoff30) return false;
      if (
        dateFilter !== "all" &&
        dateFilter !== "last7" &&
        dateFilter !== "last30" &&
        entry.localDate !== dateFilter
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        entry.dayText,
        entry.upsetText,
        entry.excitingText,
        ...(entry.analysis?.themes?.all || []),
        ...(entry.analysis?.detectedEmotions?.map((e) => e.label) || []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [journals, searchQuery, dateFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredJournals.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageEntries = filteredJournals.slice(startIndex, startIndex + PAGE_SIZE);

  const openEdit = (entry) => {
    setEditTarget(entry);
    setEditForm({
      dayText: entry.dayText || "",
      upsetText: entry.upsetText || "",
      excitingText: entry.excitingText || "",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await updateJournal(editTarget._id, {
        localDate: editTarget.localDate,
        ...editForm,
      });
      setEditTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || "Could not update journal.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteJournal(deleteTarget._id);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || "Could not delete journal.");
    } finally {
      setDeleting(false);
    }
  };

  const handleRetry = async (id) => {
    setRetryingId(id);
    try {
      await retryJournalAnalysis(id);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || "Analysis retry failed.");
    } finally {
      setRetryingId(null);
    }
  };

  if (loading) {
    return (
      <Stack alignItems="center" sx={{ py: 6 }}>
        <CircularProgress aria-label="Loading journal history" />
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      {/* Header row with search & date filter */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ md: "center" }}
        gap={2}
      >
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ flex: 1 }}>
          <Box
            aria-hidden="true"
            sx={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}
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
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" alignItems="center" spacing={2}>
              <Typography variant="h1">Journal History</Typography>
              <Divider sx={{ flex: 1, display: { xs: "none", lg: "block" } }} />
            </Stack>
            <Typography variant="body2">
              Browse, revisit and manage your past journal entries.
            </Typography>
          </Box>
        </Stack>

        <Stack
          component="search"
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ sm: "center" }}
        >
          <Select
            size="small"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            startAdornment={
              <InputAdornment position="start">
                <CalendarTodayOutlinedIcon fontSize="small" />
              </InputAdornment>
            }
            sx={{
              minWidth: 165,
              backgroundColor: COMFORT_COLORS.pastelSage,
              "& .MuiOutlinedInput-notchedOutline": {
                borderColor: COMFORT_COLORS.softSand,
              },
            }}
          >
            <MenuItem value="all">All Dates</MenuItem>
            <MenuItem value="last7">Last 7 days</MenuItem>
            <MenuItem value="last30">Last 30 days</MenuItem>
            {uniqueDates.map((d) => (
              <MenuItem key={d} value={d}>
                {formatDisplayDate(d)}
              </MenuItem>
            ))}
          </Select>
        </Stack>
      </Stack>

      <Box component="search">
        <TextField
          fullWidth
          inputRef={searchRef}
          placeholder="Search words, themes or feelings"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setSearchQuery("")}
          inputProps={{ "aria-label": "Search your journals" }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon color="action" />
              </InputAdornment>
            ),
            endAdornment: searchQuery && (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery("");
                    searchRef.current?.focus();
                  }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          }}
        />
        {searchQuery.trim() && (
          <Typography variant="body2" role="status" sx={{ mt: 0.75 }}>
            {filteredJournals.length} {filteredJournals.length === 1 ? "entry matches" : "entries match"}
          </Typography>
        )}
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      {journals.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h2" sx={{ mb: 1 }}>
            No entries yet
          </Typography>
          <Typography variant="body2">
            Write your first guided journal to see your emotion breakdown and history here.
          </Typography>
        </Paper>
      ) : filteredJournals.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h2" sx={{ mb: 1 }}>
            No matching entries
          </Typography>
          <Typography variant="body2">
            Try a shorter word, or choose &ldquo;All Dates&rdquo;.
          </Typography>
        </Paper>
      ) : (
        <>
          <Stack spacing={1.75}>
            {pageEntries.map((entry) => {
              const query = searchQuery.trim();
              const match = query ? findSnippet(entry, query) : null;
              const previewText =
                match?.text ||
                entry.dayText || entry.upsetText || entry.excitingText || "No text provided.";
              const topEmotions = (entry.analysis?.detectedEmotions || []).slice(0, 3);
              const themes = entry.analysis?.themes?.all || [];
              const daySummary = summaryByDate.get(entry.localDate);
              const dateLabel = formatDisplayDate(entry.localDate);
              const timeLabel = formatDisplayTime(entry.createdAt);

              return (
                <Paper
                  key={entry._id}
                  sx={{
                    p: { xs: 2, sm: 2.5 },
                    borderRadius: 2,
                  }}
                >
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        md: "135px minmax(220px, 1.8fr) minmax(170px, 1.1fr) 130px auto",
                      },
                      gap: { xs: 2, md: 2.5 },
                      alignItems: "center",
                    }}
                  >
                    {/* 1. Date & Time */}
                    <Box>
                      <Typography variant="body1" sx={{ fontWeight: 700 }}>
                        {dateLabel}
                      </Typography>
                      <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 0.25 }}>
                        <AccessTimeIcon sx={{ fontSize: 15, color: COMFORT_COLORS.warmGrey }} />
                        <Typography variant="caption" color="text.secondary">
                          {timeLabel}
                        </Typography>
                      </Stack>
                      {daySummary && daySummary.journalCount > 1 && (
                        <Button
                          size="small"
                          variant="text"
                          onClick={() =>
                            setDailySummaryTarget({
                              localDate: entry.localDate,
                              summary: daySummary,
                            })
                          }
                          sx={{ px: 0, minHeight: "auto", fontSize: "0.75rem", mt: 0.5 }}
                        >
                          Daily avg ({daySummary.journalCount} entries)
                        </Button>
                      )}
                    </Box>

                    {/* 2. Text Preview + View Full Entry */}
                    <Box
                      sx={{
                        borderLeft: { md: `1px solid ${COMFORT_COLORS.softSand}` },
                        pl: { md: 2.5 },
                      }}
                    >
                      {match && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          Found in “{match.prompt}”
                        </Typography>
                      )}
                      <Typography
                        variant="body2"
                        sx={{
                          color: COMFORT_COLORS.warmCharcoal,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                          mb: 1,
                        }}
                      >
                        {highlight(previewText, query)}
                      </Typography>
                      <Button
                        size="small"
                        endIcon={<ArrowForwardIcon fontSize="small" />}
                        onClick={() => setViewTarget(entry)}
                        sx={{
                          backgroundColor: COMFORT_COLORS.pastelSage,
                          color: COMFORT_COLORS.warmCharcoal,
                          fontWeight: 600,
                          px: 1.5,
                          minHeight: 30,
                          "&:hover": { backgroundColor: UI.hoverViolet2 },
                        }}
                      >
                        View Full Entry
                      </Button>
                    </Box>

                    {/* 3. Emotions */}
                    <Box
                      sx={{
                        borderLeft: { md: `1px solid ${COMFORT_COLORS.softSand}` },
                        pl: { md: 2.5 },
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                        Emotions
                      </Typography>
                      {entry.analysisStatus === "failed" ? (
                        <Button
                          size="small"
                          variant="outlined"
                          color="warning"
                          startIcon={<RefreshIcon />}
                          disabled={retryingId === entry._id}
                          onClick={() => handleRetry(entry._id)}
                        >
                          {retryingId === entry._id ? "Retrying..." : "Retry"}
                        </Button>
                      ) : topEmotions.length > 0 ? (
                        <Stack direction="row" flexWrap="wrap" gap={0.75}>
                          {topEmotions.map((em) => (
                            <Chip
                              key={em.label}
                              size="small"
                              label={em.label}
                              sx={{
                                textTransform: "capitalize",
                                backgroundColor:
                                  GROUP_CHIP_BG[em.group] || COMFORT_COLORS.pastelBlue,
                                fontWeight: 600,
                              }}
                            />
                          ))}
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          No clear result
                        </Typography>
                      )}
                    </Box>

                    {/* 4. Themes */}
                    <Box
                      sx={{
                        borderLeft: { md: `1px solid ${COMFORT_COLORS.softSand}` },
                        pl: { md: 2.5 },
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                        Themes
                      </Typography>
                      {themes.length > 0 ? (
                        <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap">
                          {THEME_ICONS[themes[0]] || THEME_ICONS.other}
                          <Typography
                            variant="body2"
                            sx={{
                              color: COMFORT_COLORS.warmCharcoal,
                              fontWeight: 600,
                              textTransform: "capitalize",
                            }}
                          >
                            {themes[0]}
                            {themes.length > 1 ? ` +${themes.length - 1}` : ""}
                          </Typography>
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          None
                        </Typography>
                      )}
                    </Box>

                    {/* 5. Action Circles */}
                    <Stack direction="row" spacing={1} justifyContent={{ xs: "flex-start", md: "flex-end" }}>
                      <IconButton
                        aria-label={`View full entry from ${dateLabel} at ${timeLabel}`}
                        onClick={() => setViewTarget(entry)}
                        sx={{
                          backgroundColor: COMFORT_COLORS.pastelSage,
                          color: COMFORT_COLORS.deepSage,
                          "&:hover": { backgroundColor: UI.hoverViolet2 },
                        }}
                      >
                        <VisibilityOutlinedIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        aria-label={`Edit entry from ${dateLabel} at ${timeLabel}`}
                        onClick={() => openEdit(entry)}
                        sx={{
                          backgroundColor: COMFORT_COLORS.warmBeige,
                          color: COMFORT_COLORS.warmCharcoal,
                          border: `1px solid ${COMFORT_COLORS.softSand}`,
                          "&:hover": { backgroundColor: COMFORT_COLORS.softSand },
                        }}
                      >
                        <EditOutlinedIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        aria-label={`Delete entry from ${dateLabel} at ${timeLabel}`}
                        onClick={() => setDeleteTarget(entry)}
                        sx={{
                          backgroundColor: COMFORT_COLORS.pastelPeach,
                          color: COMFORT_COLORS.mutedBrick,
                          "&:hover": { backgroundColor: UI.hoverPink },
                        }}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Box>
                </Paper>
              );
            })}
          </Stack>

          {/* Pagination bar */}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems="center"
            gap={1.5}
          >
            <Typography variant="body2">
              Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, filteredJournals.length)} of{" "}
              {filteredJournals.length} {filteredJournals.length === 1 ? "entry" : "entries"}
            </Typography>

            <Stack direction="row" spacing={0.75} alignItems="center">
              <IconButton
                size="small"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                sx={{
                  border: `1px solid ${COMFORT_COLORS.softSand}`,
                  borderRadius: 1,
                  backgroundColor: COMFORT_COLORS.cream,
                }}
              >
                <ChevronLeftIcon fontSize="small" />
              </IconButton>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                <Button
                  key={num}
                  size="small"
                  onClick={() => setPage(num)}
                  aria-current={num === safePage ? "page" : undefined}
                  sx={{
                    minWidth: 34,
                    minHeight: 34,
                    px: 1,
                    backgroundColor:
                      num === safePage ? COMFORT_COLORS.deepSage : COMFORT_COLORS.cream,
                    color: num === safePage ? UI.onPrimary : COMFORT_COLORS.warmCharcoal,
                    border: `1px solid ${
                      num === safePage ? COMFORT_COLORS.deepSage : COMFORT_COLORS.softSand
                    }`,
                    "&:hover": {
                      backgroundColor:
                        num === safePage ? COMFORT_COLORS.deepSageDark : COMFORT_COLORS.pastelSage,
                    },
                  }}
                >
                  {num}
                </Button>
              ))}

              <IconButton
                size="small"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                sx={{
                  border: `1px solid ${COMFORT_COLORS.softSand}`,
                  borderRadius: 1,
                  backgroundColor: COMFORT_COLORS.cream,
                }}
              >
                <ChevronRightIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>
        </>
      )}

      {/* View Full Entry Dialog */}
      <Dialog
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        maxWidth="md"
        fullWidth
        aria-labelledby="view-journal-title"
      >
        <DialogTitle id="view-journal-title">
          Journal Entry — {formatDisplayDate(viewTarget?.localDate)} (
          {viewTarget ? formatDisplayTime(viewTarget.createdAt) : ""})
        </DialogTitle>
        <DialogContent dividers>
          {viewTarget && (
            <Stack spacing={2.5}>
              <Stack spacing={1.5}>
                {viewTarget.dayText && (
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      1. What did you do today?
                    </Typography>
                    <Typography variant="body1">{viewTarget.dayText}</Typography>
                  </Box>
                )}
                {viewTarget.upsetText && (
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      2. What upset you?
                    </Typography>
                    <Typography variant="body1">{viewTarget.upsetText}</Typography>
                  </Box>
                )}
                {viewTarget.excitingText && (
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      3. What did you find exciting?
                    </Typography>
                    <Typography variant="body1">{viewTarget.excitingText}</Typography>
                  </Box>
                )}
              </Stack>

              {viewTarget.analysis?.themes?.all?.length > 0 && (
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {viewTarget.analysis.themes.all.map((t) => (
                    <Chip
                      key={t}
                      size="small"
                      icon={THEME_ICONS[t] || THEME_ICONS.other}
                      label={t}
                      sx={{ textTransform: "capitalize", backgroundColor: COMFORT_COLORS.warmBeige }}
                    />
                  ))}
                </Stack>
              )}

              <Divider />

              {viewTarget.analysis ? (
                <>
                  <Stack direction="row" spacing={1.5} flexWrap="wrap">
                    <Chip
                      size="small"
                      label={`Happiness Index (Experimental): ${
                        viewTarget.analysis.happinessIndex ?? "No clear result"
                      }`}
                      sx={{ backgroundColor: COMFORT_COLORS.pastelSage }}
                    />
                    <Chip
                      size="small"
                      label={`Tension Signal (Experimental): ${
                        viewTarget.analysis.tensionSignal ?? "No data"
                      }`}
                      sx={{ backgroundColor: COMFORT_COLORS.pastelBlue }}
                    />
                  </Stack>

                  <EmotionBreakdown
                    status={viewTarget.analysis.status}
                    toneSplit={viewTarget.analysis.toneSplit}
                    detectedEmotions={viewTarget.analysis.detectedEmotions}
                    emotionPercentages={viewTarget.analysis.emotionPercentages}
                  />
                </>
              ) : (
                <Typography variant="body2">Analysis is not available yet for this entry.</Typography>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewTarget(null)} variant="contained" autoFocus>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Combined Daily Average Dialog (for multi-entry days) */}
      <Dialog
        open={Boolean(dailySummaryTarget)}
        onClose={() => setDailySummaryTarget(null)}
        maxWidth="sm"
        fullWidth
        aria-labelledby="daily-avg-title"
      >
        <DialogTitle id="daily-avg-title">
          Combined Daily Summary — {formatDisplayDate(dailySummaryTarget?.localDate)}
        </DialogTitle>
        <DialogContent dividers>
          {dailySummaryTarget?.summary && (
            <Stack spacing={2}>
              <Stack direction="row" spacing={1} flexWrap="wrap">
                <Chip
                  size="small"
                  label={`${dailySummaryTarget.summary.journalCount} entries`}
                  sx={{ backgroundColor: COMFORT_COLORS.pastelSage }}
                />
                <Chip
                  size="small"
                  label={`Daily Happiness: ${
                    dailySummaryTarget.summary.happinessIndex ?? "No data"
                  }`}
                />
                <Chip
                  size="small"
                  label={`Daily Tension: ${
                    dailySummaryTarget.summary.tensionSignal ?? "No data"
                  }`}
                  sx={{ backgroundColor: COMFORT_COLORS.pastelBlue }}
                />
              </Stack>
              <EmotionBreakdown
                title="Combined daily average"
                status={dailySummaryTarget.summary.validAnalysisCount > 0 ? "ok" : "no_clear_result"}
                toneSplit={dailySummaryTarget.summary.toneSplit}
                emotionPercentages={dailySummaryTarget.summary.emotionPercentages}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDailySummaryTarget(null)} variant="contained" autoFocus>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        maxWidth="sm"
        fullWidth
        aria-labelledby="edit-journal-title"
      >
        <DialogTitle id="edit-journal-title">
          Edit journal ({formatDisplayDate(editTarget?.localDate)})
        </DialogTitle>
        <form onSubmit={handleSaveEdit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              <TextField
                label="1. What did you do today?"
                multiline
                minRows={3}
                fullWidth
                value={editForm.dayText}
                onChange={(e) => setEditForm((f) => ({ ...f, dayText: e.target.value }))}
              />
              <TextField
                label="2. What upset you? (Optional)"
                multiline
                minRows={2}
                fullWidth
                value={editForm.upsetText}
                onChange={(e) => setEditForm((f) => ({ ...f, upsetText: e.target.value }))}
              />
              <TextField
                label="3. What did you find exciting? (Optional)"
                multiline
                minRows={2}
                fullWidth
                value={editForm.excitingText}
                onChange={(e) => setEditForm((f) => ({ ...f, excitingText: e.target.value }))}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button type="button" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={savingEdit}>
              {savingEdit ? "Updating..." : "Save changes"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        aria-labelledby="delete-journal-title"
      >
        <DialogTitle id="delete-journal-title">Delete this journal entry?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This permanently deletes this entry and its analysis, and recalculates your daily metrics
            for {formatDisplayDate(deleteTarget?.localDate)}.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} autoFocus>
            Cancel
          </Button>
          <Button onClick={handleConfirmDelete} color="error" variant="contained" disabled={deleting}>
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
