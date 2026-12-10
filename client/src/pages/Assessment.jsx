import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import RefreshIcon from "@mui/icons-material/Refresh";
import { getAssessmentQuestions, listAssessments, submitAssessment } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { COMFORT_COLORS, UI } from "../theme/theme";

const PAGE_SIZE = 6; // 30 questions -> 5 pages
const BEHAVIOUR_COLOR = "#D98AAB";

/* ------------------------------------------------------------------ small pieces */

function LikertQuestion({ index, question, scale, value, onChange }) {
  return (
    <Box
      role="radiogroup"
      aria-labelledby={`q-label-${question.id}`}
      sx={{
        p: { xs: 2, sm: 2.5 },
        borderRadius: 3,
        border: `1px solid ${value ? COMFORT_COLORS.deepSage : COMFORT_COLORS.softSand}`,
        backgroundColor: value ? UI.statViolet : COMFORT_COLORS.cream,
        transition: "border-color .15s, background-color .15s",
      }}
    >
      <Typography id={`q-label-${question.id}`} sx={{ fontWeight: 600, mb: 1.5 }}>
        <Box component="span" sx={{ color: COMFORT_COLORS.warmGrey, mr: 1 }}>
          {index}.
        </Box>
        {question.text}
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: { xs: 0.75, sm: 1.25 } }}>
        {scale.map((opt) => {
          const selected = value === opt.value;
          return (
            <Box
              key={opt.value}
              component="button"
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={opt.label}
              onClick={() => onChange(question.id, opt.value)}
              sx={{
                cursor: "pointer",
                font: "inherit",
                border: `1.5px solid ${selected ? COMFORT_COLORS.deepSage : COMFORT_COLORS.softSand}`,
                borderRadius: 2.5,
                py: 1,
                px: 0.5,
                minHeight: 62,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.25,
                backgroundColor: selected ? COMFORT_COLORS.deepSage : COMFORT_COLORS.cream,
                color: selected ? UI.onPrimary : COMFORT_COLORS.warmCharcoal,
                transition: "all .12s",
                "&:hover": { borderColor: COMFORT_COLORS.deepSage },
              }}
            >
              <Typography component="span" sx={{ fontWeight: 800, fontSize: "1.05rem", lineHeight: 1, color: "inherit" }}>
                {opt.value}
              </Typography>
              <Typography
                component="span"
                sx={{ fontSize: { xs: "0.62rem", sm: "0.72rem" }, lineHeight: 1.15, color: "inherit", textAlign: "center" }}
              >
                {opt.label}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

function Radar({ scales }) {
  const W = 460;
  const H = 340;
  const cx = W / 2;
  const cy = H / 2 + 4;
  const R = 104;
  const n = scales.length;
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const ring = (f) => scales.map((_, i) => pt(i, R * f).join(",")).join(" ");
  const poly = scales.map((s, i) => pt(i, R * ((s.score ?? 0) / 100)).join(",")).join(" ");
  const short = { stability: "Stability", conscientiousness: "Conscientiousness" };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Radar chart of your five personality scales" style={{ width: "100%", maxWidth: 460 }}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={ring(f)} fill="none" stroke={COMFORT_COLORS.softSand} strokeWidth="1" />
      ))}
      {scales.map((_, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={COMFORT_COLORS.softSand} strokeWidth="1" />;
      })}
      <polygon points={poly} fill={UI.chartFill} fillOpacity="0.75" stroke={UI.chartLine} strokeWidth="2.5" strokeLinejoin="round" />
      {scales.map((s, i) => {
        const [x, y] = pt(i, R * ((s.score ?? 0) / 100));
        return <circle key={s.id} cx={x} cy={y} r="4.5" fill={UI.chartLine} stroke={COMFORT_COLORS.cream} strokeWidth="2" />;
      })}
      {scales.map((s, i) => {
        const [x, y] = pt(i, R + 16);
        const anchor = Math.abs(x - cx) < 6 ? "middle" : x > cx ? "start" : "end";
        return (
          <text key={s.id} x={x} y={i === 0 ? y - 4 : y + 4} textAnchor={anchor} fontSize="13" fontWeight="600" fill={COMFORT_COLORS.warmCharcoal}>
            {short[s.id] || s.name}
          </text>
        );
      })}
    </svg>
  );
}

function ScaleBar({ scale, color }) {
  if (scale.score == null) {
    return (
      <Typography variant="body2" color="text.secondary">
        {scale.name}: not enough answers to score.
      </Typography>
    );
  }
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, color: COMFORT_COLORS.warmCharcoal }}>
          {scale.name}
        </Typography>
        <Chip size="small" label={scale.label} sx={{ fontWeight: 700, backgroundColor: UI.statViolet, color: UI.inkViolet }} />
      </Stack>
      <Box
        role="img"
        aria-label={`${scale.name}: ${Math.round(scale.score)} out of 100, ${scale.label}`}
        sx={{ position: "relative", height: 10, borderRadius: 99, backgroundColor: COMFORT_COLORS.softSand }}
      >
        <Box sx={{ position: "absolute", inset: 0, width: `${scale.score}%`, borderRadius: 99, backgroundColor: color }} />
        <Box
          sx={{
            position: "absolute",
            top: -3,
            left: `calc(${scale.score}% - 8px)`,
            width: 16,
            height: 16,
            borderRadius: "50%",
            backgroundColor: COMFORT_COLORS.cream,
            border: `3px solid ${color}`,
          }}
        />
      </Box>
      <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
        <Typography variant="caption" color="text.secondary">
          {scale.lowLabel}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {scale.highLabel}
        </Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
        {scale.summary}
      </Typography>
    </Box>
  );
}

function BulletCard({ title, items, bg }) {
  return (
    <Paper sx={{ p: 2.5, backgroundColor: bg, flex: 1 }}>
      <Typography variant="h3" sx={{ mb: 1, color: UI.inkViolet }}>
        {title}
      </Typography>
      <Stack component="ul" spacing={0.75} sx={{ m: 0, pl: 2.25 }}>
        {items.map((t) => (
          <Typography component="li" variant="body2" key={t} sx={{ color: COMFORT_COLORS.warmCharcoal }}>
            {t}
          </Typography>
        ))}
      </Stack>
    </Paper>
  );
}

const CONFIDENCE_TEXT = {
  clear: "Clear match",
  moderate: "Good match",
  mixed: "Blended profile",
};

function Results({ assessment, onRetake, history, onOpen }) {
  const personality = (assessment.scales || []).filter((s) => s.group === "personality");
  const behaviour = (assessment.scales || []).filter((s) => s.group === "behaviour");
  const profile = assessment.profile;
  const text = assessment.textAnalysis;

  return (
    <Stack spacing={3}>
      {assessment.safety?.flagged && (
        <Alert severity="warning" role="alert">
          {assessment.safety.notice ||
            "If you are in distress, please reach out to someone you trust or a local helpline."}
        </Alert>
      )}

      {profile ? (
        <Paper sx={{ p: { xs: 3, md: 4 }, backgroundColor: UI.softViolet }}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={3} alignItems={{ md: "center" }}>
            <Box sx={{ flex: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <AutoAwesomeIcon fontSize="small" sx={{ color: COMFORT_COLORS.deepSage }} />
                <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1.2, color: COMFORT_COLORS.deepSage }}>
                  Your reflection profile
                </Typography>
              </Stack>
              <Typography variant="h1" sx={{ fontSize: { xs: "1.9rem", md: "2.3rem" } }}>
                {profile.name}
              </Typography>
              <Typography sx={{ fontStyle: "italic", color: COMFORT_COLORS.warmGrey, mb: 1.5 }}>{profile.tagline}</Typography>
              <Typography sx={{ mb: 2 }}>{profile.summary}</Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip label={CONFIDENCE_TEXT[profile.confidence] || "Match"} sx={{ fontWeight: 700, backgroundColor: COMFORT_COLORS.deepSage, color: UI.onPrimary }} />
                {(profile.alternatives || []).filter((a) => a.probability >= 0.05).map((a) => (
                  <Chip key={a.id} variant="outlined" label={`Also close: ${a.name} ${Math.round(a.probability * 100)}%`} />
                ))}
              </Stack>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "center", flex: "0 0 auto", width: { md: 400 } }}>
              <Radar scales={personality} />
            </Box>
          </Stack>
        </Paper>
      ) : (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 1 }}>
            Your scales
          </Typography>
          <Typography variant="body2">
            A profile match needs at least 24 answered questions. Your individual scales are shown below.
          </Typography>
        </Paper>
      )}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 3 }}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 0.5 }}>
            Personality
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Five broad styles of thinking, feeling and relating.
          </Typography>
          <Stack spacing={2.25}>
            {personality.map((s) => (
              <ScaleBar key={s.id} scale={s} color={UI.chartLine} />
            ))}
          </Stack>
        </Paper>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 0.5 }}>
            Behaviour
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            How you tend to act when deciding, planning and coping.
          </Typography>
          <Stack spacing={2.25}>
            {behaviour.map((s) => (
              <ScaleBar key={s.id} scale={s} color={BEHAVIOUR_COLOR} />
            ))}
          </Stack>
        </Paper>
      </Box>

      {profile && (
        <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, gap: 3 }}>
          <BulletCard title="Strengths" items={profile.strengths} bg={UI.statViolet} />
          <BulletCard title="Worth watching" items={profile.watchouts} bg={UI.statPink} />
          <BulletCard title="Small things to try" items={profile.tips} bg={UI.statBlue} />
        </Box>
      )}

      {text && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 1 }}>
            What your reflections add
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
            {text.happinessIndex != null && <Chip label={`Happiness Index ${Math.round(text.happinessIndex)}`} />}
            {text.tensionSignal != null && <Chip label={`Tension Signal ${Math.round(text.tensionSignal)}`} />}
            {(text.topEmotions || []).slice(0, 4).map((e) => (
              <Chip key={e.label} variant="outlined" label={`${e.label} ${Math.round(e.percentage)}%`} />
            ))}
          </Stack>
          {(text.themes || []).length > 0 && (
            <Typography variant="body2">Themes: {text.themes.join(", ")}</Typography>
          )}
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
            Experimental, from your written answers only. Your text itself is not saved.
          </Typography>
        </Paper>
      )}

      <Alert severity="info" icon={false}>
        {assessment.metadata?.experimentalNotice ||
          "This is an experimental self-reflection tool, not a clinical test or a diagnosis."}
      </Alert>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} justifyContent="space-between">
        <Typography variant="body2">
          Tendencies shift with time and context. Retaking after a month or so is most useful.
        </Typography>
        <Button variant="contained" startIcon={<RefreshIcon />} onClick={onRetake}>
          Retake the profile
        </Button>
      </Stack>

      {history.length > 1 && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 1.5 }}>
            Past results
          </Typography>
          <Stack divider={<Divider />} spacing={1}>
            {history.map((h) => (
              <Stack key={h._id} direction="row" justifyContent="space-between" alignItems="center" sx={{ pt: 1 }}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: COMFORT_COLORS.warmCharcoal }}>
                    {h.profile?.name || "Scales only"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(h.completedAt).toLocaleString()}
                  </Typography>
                </Box>
                <Button size="small" onClick={() => onOpen(h)} disabled={h._id === assessment._id}>
                  {h._id === assessment._id ? "Viewing" : "View"}
                </Button>
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}

/* ------------------------------------------------------------------ page */

export default function Assessment() {
  const { profile: userProfile } = useAuth();
  const textConsent = Boolean(userProfile?.analysisConsent);

  const [bank, setBank] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [history, setHistory] = useState([]);
  const [started, setStarted] = useState(false);
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState({});
  const [reflections, setReflections] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState(null);
  const [textSkipped, setTextSkipped] = useState(false);

  const loadAll = useCallback(async () => {
    setLoadError("");
    try {
      const [q, h] = await Promise.all([getAssessmentQuestions(), listAssessments()]);
      setBank(q);
      const rows = h.assessments || [];
      setHistory(rows);
      if (rows.length) setViewing((cur) => cur || rows[0]);
    } catch (err) {
      setLoadError(err.response?.data?.error || "Could not load the profile questions right now.");
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const questions = bank?.likertQuestions || [];
  const pages = Math.ceil(questions.length / PAGE_SIZE);
  const pageQuestions = useMemo(() => questions.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE), [questions, page]);
  const answeredCount = questions.filter((q) => answers[q.id] != null).length;
  const pageComplete = pageQuestions.every((q) => answers[q.id] != null);

  const setAnswer = (id, v) => {
    setAnswers((prev) => ({ ...prev, [id]: v }));
    setError("");
  };

  const goNext = () => {
    if (!pageComplete) {
      setError("Please answer every statement on this page to continue.");
      return;
    }
    setError("");
    setPage((p) => p + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    setError("");
    setPage((p) => Math.max(0, p - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async () => {
    const missing = questions.find((q) => answers[q.id] == null);
    if (missing) {
      setPage(Math.floor(questions.indexOf(missing) / PAGE_SIZE));
      setError("Please answer all 30 statements before seeing your profile.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const descriptive = {};
      Object.entries(reflections).forEach(([k, v]) => {
        if (v && v.trim()) descriptive[k] = v.trim();
      });
      const res = await submitAssessment({ responses: answers, descriptive });
      setTextSkipped(Boolean(res.textSkipped));
      setViewing(res.assessment);
      setStarted(false);
      setAnswers({});
      setReflections({});
      setPage(0);
      const h = await listAssessments();
      setHistory(h.assessments || []);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.response?.data?.error || "Could not score your profile right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------------- render ---------------- */

  if (loadError) {
    return (
      <Stack spacing={2}>
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={loadAll}>Retry</Button>}>
          {loadError}
        </Alert>
      </Stack>
    );
  }

  if (!bank) {
    return (
      <Stack alignItems="center" sx={{ py: 8 }}>
        <CircularProgress aria-label="Loading personality profile" />
      </Stack>
    );
  }

  const showResults = viewing && !started;

  return (
    <Stack spacing={3}>
      <Stack spacing={0.5}>
        <Typography variant="h1">Personality &amp; Behaviour Profile</Typography>
        <Typography variant="body2">
          {showResults
            ? "A snapshot of how you tend to think, feel and act. Everyone is a blend."
            : "30 short statements about how you usually think, feel and act. About 5 minutes. Optional and separate from your journal."}
        </Typography>
      </Stack>

      {showResults ? (
        <>
          {textSkipped && (
            <Alert severity="info">
              Your written reflections were not analysed because text analysis is switched off in Settings.
            </Alert>
          )}
          <Results
            assessment={viewing}
            history={history}
            onOpen={setViewing}
            onRetake={() => {
              setStarted(true);
              setPage(0);
              setTextSkipped(false);
            }}
          />
        </>
      ) : !started && history.length === 0 ? (
        <Paper sx={{ p: { xs: 3, md: 5 }, backgroundColor: UI.softViolet }}>
          <Stack spacing={2.5} sx={{ maxWidth: 640 }}>
            <Typography variant="h2">Discover your reflection profile</Typography>
            <Typography>
              Answer 30 statements from &ldquo;strongly disagree&rdquo; to &ldquo;strongly agree&rdquo;. You will get five personality
              scales, five behaviour scales and the profile that fits you best, with strengths and small things to try.
            </Typography>
            <Typography variant="body2">{bank.notice}</Typography>
            <Box>
              <Button variant="contained" size="large" endIcon={<ArrowForwardIcon />} onClick={() => setStarted(true)}>
                Start the profile
              </Button>
            </Box>
          </Stack>
        </Paper>
      ) : (
        <Paper sx={{ p: { xs: 2, sm: 3.5 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.75 }}>
                <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1.1, color: COMFORT_COLORS.deepSage }}>
                  {page < pages ? `Part ${page + 1} of ${pages + 1}` : `Part ${pages + 1} of ${pages + 1} • Optional`}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {answeredCount} of {questions.length} answered
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={(answeredCount / questions.length) * 100}
                aria-label="Questions answered"
                sx={{ height: 8, borderRadius: 99, backgroundColor: COMFORT_COLORS.softSand }}
              />
            </Box>

            {error && (
              <Alert severity="error" role="alert">
                {error}
              </Alert>
            )}

            {page < pages ? (
              <>
                <Typography variant="body2">I tend to... (choose what feels most true for you in general)</Typography>
                <Stack spacing={1.75}>
                  {pageQuestions.map((q, i) => (
                    <LikertQuestion
                      key={q.id}
                      index={page * PAGE_SIZE + i + 1}
                      question={q}
                      scale={bank.scale}
                      value={answers[q.id]}
                      onChange={setAnswer}
                    />
                  ))}
                </Stack>
              </>
            ) : (
              <Stack spacing={2}>
                <Typography variant="h2">In your own words (optional)</Typography>
                <Typography variant="body2">
                  {textConsent
                    ? "These add context to your results. They are analysed for emotions and themes and are not saved."
                    : "Text analysis is switched off in Settings, so anything you write here will be skipped."}
                </Typography>
                {(bank.descriptiveQuestions || []).map((d) => (
                  <TextField
                    key={d.id}
                    label={d.text}
                    placeholder={d.placeholder}
                    value={reflections[d.id] || ""}
                    onChange={(e) => setReflections((r) => ({ ...r, [d.id]: e.target.value }))}
                    multiline
                    minRows={3}
                    fullWidth
                    disabled={!textConsent}
                    slotProps={{ htmlInput: { maxLength: 2000 } }}
                    helperText={`${(reflections[d.id] || "").length}/2000`}
                  />
                ))}
              </Stack>
            )}

            <Divider />
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Button
                startIcon={<ArrowBackIcon />}
                onClick={page === 0 && history.length > 0 ? () => setStarted(false) : goBack}
                disabled={page === 0 && history.length === 0}
              >
                {page === 0 && history.length > 0 ? "Cancel" : "Back"}
              </Button>
              {page < pages ? (
                <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={goNext}>
                  {page === pages - 1 ? "Continue" : "Next"}
                </Button>
              ) : (
                <Button variant="contained" onClick={submit} disabled={submitting} startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeIcon />}>
                  {submitting ? "Working it out..." : "See my profile"}
                </Button>
              )}
            </Stack>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
