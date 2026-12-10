import React, { useState } from "react";
import {
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { COMFORT_COLORS } from "../theme/theme";

const ALL_28_LABELS = [
  "admiration",
  "amusement",
  "anger",
  "annoyance",
  "approval",
  "caring",
  "confusion",
  "curiosity",
  "desire",
  "disappointment",
  "disapproval",
  "disgust",
  "embarrassment",
  "excitement",
  "fear",
  "gratitude",
  "grief",
  "joy",
  "love",
  "nervousness",
  "optimism",
  "pride",
  "realization",
  "relief",
  "remorse",
  "sadness",
  "surprise",
  "neutral",
];

const GROUP_STYLE = {
  positive: { label: "Positive", color: COMFORT_COLORS.pastelSage, border: "#B9ABEA" },
  negative: { label: "Negative", color: COMFORT_COLORS.pastelPeach, border: "#D98AAB" },
  neutral: { label: "Neutral", color: COMFORT_COLORS.pastelBlue, border: "#8FB0DC" },
  unclear: { label: "Unclear tone", color: COMFORT_COLORS.pastelLavender, border: "#B39DDB" },
};

export default function EmotionBreakdown({
  status = "ok",
  toneSplit,
  detectedEmotions = [],
  emotionPercentages = {},
  title = "Emotion breakdown",
}) {
  const [showAll, setShowAll] = useState(false);

  if (status === "no_data") {
    return (
      <Typography variant="body2" color="text.secondary">
        No data — write an entry to see the experimental emotion breakdown.
      </Typography>
    );
  }

  if (status === "no_clear_result") {
    return (
      <Typography variant="body2" color="text.secondary">
        No clear result — none of the emotion scores crossed their detection cut-off for this
        entry, so no Happiness Index was calculated.
      </Typography>
    );
  }

  const safeTone = toneSplit || { positive: 0, negative: 0, neutral: 0, unclear: 0 };
  const detectedList =
    detectedEmotions.length > 0
      ? detectedEmotions
      : ALL_28_LABELS.filter((lbl) => (emotionPercentages?.[lbl] || 0) > 0)
          .map((lbl) => ({
            label: lbl,
            percentage: emotionPercentages[lbl],
            group: "neutral",
          }))
          .sort((a, b) => b.percentage - a.percentage);

  const zeroLabels = ALL_28_LABELS.filter(
    (lbl) => !detectedList.some((d) => d.label === lbl && d.percentage > 0)
  );

  return (
    <Stack spacing={2}>
      <Typography variant="h3">{title}</Typography>

      {/* Four-group tone split shown first (Project Plan 4.3) */}
      <Box>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
          Tone split (experimental share of detected emotion scores)
        </Typography>
        <Box
          role="img"
          aria-label={`Tone split: Positive ${safeTone.positive}%, Negative ${safeTone.negative}%, Neutral ${safeTone.neutral}%, Unclear ${safeTone.unclear}%`}
          sx={{
            display: "flex",
            height: 16,
            borderRadius: 1,
            overflow: "hidden",
            border: `1px solid ${COMFORT_COLORS.softSand}`,
            backgroundColor: COMFORT_COLORS.warmBeige,
          }}
        >
          {["positive", "negative", "neutral", "unclear"].map((key) => {
            const pct = Number(safeTone[key] || 0);
            if (pct <= 0) return null;
            return (
              <Box
                key={key}
                sx={{
                  width: `${pct}%`,
                  backgroundColor: GROUP_STYLE[key].color,
                  borderRight: `1px solid ${COMFORT_COLORS.cream}`,
                }}
              />
            );
          })}
        </Box>
        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
          {["positive", "negative", "neutral", "unclear"].map((key) => (
            <Chip
              key={key}
              size="small"
              label={`${GROUP_STYLE[key].label}: ${Number(safeTone[key] || 0).toFixed(1)}%`}
              sx={{
                backgroundColor: GROUP_STYLE[key].color,
                color: COMFORT_COLORS.warmCharcoal,
                border: `1px solid ${GROUP_STYLE[key].border}`,
                fontWeight: 500,
              }}
            />
          ))}
        </Stack>
      </Box>

      {/* Pastel horizontal bars for detected emotions (Project Plan 4.3) */}
      <Stack spacing={1}>
        {detectedList.map((item) => {
          const style = GROUP_STYLE[item.group] || GROUP_STYLE.neutral;
          return (
            <Box key={item.label}>
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.25 }}>
                <Typography variant="body2" sx={{ color: "text.primary", textTransform: "capitalize" }}>
                  {item.label}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, color: "text.primary" }}>
                  {Number(item.percentage).toFixed(1)}%
                </Typography>
              </Stack>
              <Box
                sx={{
                  height: 10,
                  borderRadius: 1,
                  backgroundColor: COMFORT_COLORS.warmBeige,
                  border: `1px solid ${COMFORT_COLORS.softSand}`,
                  overflow: "hidden",
                }}
              >
                <Box
                  sx={{
                    width: `${Math.min(100, Math.max(2, Number(item.percentage)))}%`,
                    height: "100%",
                    backgroundColor: style.color,
                  }}
                />
              </Box>
            </Box>
          );
        })}
      </Stack>

      <Typography variant="caption" color="text.secondary">
        Percentages represent each emotion&apos;s share of detected model scores in this text, not
        clinical intensity or how much of your day you felt that way.
      </Typography>

      {/* Show all toggle for 0% emotions (Project Plan 4.3) */}
      {zeroLabels.length > 0 && (
        <Box>
          <Button
            type="button"
            size="small"
            variant="text"
            aria-expanded={showAll}
            endIcon={showAll ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? "Hide 0% emotions" : `Show all (${zeroLabels.length} at 0%)`}
          </Button>
          <Collapse in={showAll}>
            <Divider sx={{ my: 1 }} />
            <Stack direction="row" flexWrap="wrap" gap={0.75}>
              {zeroLabels.map((lbl) => (
                <Chip
                  key={lbl}
                  size="small"
                  variant="outlined"
                  label={`${lbl}: 0%`}
                  sx={{ textTransform: "capitalize", borderColor: COMFORT_COLORS.softSand }}
                />
              ))}
            </Stack>
          </Collapse>
        </Box>
      )}
    </Stack>
  );
}
