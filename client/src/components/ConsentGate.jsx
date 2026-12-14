import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  FormControlLabel,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useAuth } from "../context/AuthContext";
import { ColorModeToggle } from "../theme/ColorMode";
import HelpButton from "../components/HelpButton";

export default function ConsentGate() {
  const { profile, saveConsent, logout } = useAuth();
  const [isAdult, setIsAdult] = useState(Boolean(profile?.isAdultConfirmed));
  const [consent, setConsent] = useState(Boolean(profile?.analysisConsent));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleContinue = async (e) => {
    e.preventDefault();
    if (!isAdult || !consent) {
      setError("Please confirm both items below to use MindMirror guided journaling.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await saveConsent({ isAdultConfirmed: true, analysisConsent: true });
    } catch (err) {
      setError(err.response?.data?.error || "Could not save your preferences. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h2">MindMirror</Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          <ColorModeToggle />
          <HelpButton />
        </Stack>
      </Stack>

      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
        <form onSubmit={handleContinue}>
          <Stack spacing={2.5}>
            <Typography variant="h1">Before we begin</Typography>
            <Typography variant="body1">
              MindMirror is a private self-awareness journal for adults (18+) written in English.
            </Typography>

            <Alert severity="info" variant="outlined">
              <strong>How your entries are analysed:</strong> When you save a journal, our model
              estimates experimental emotion percentages, tone splits, themes, and indicator scores
              for your own reflection. MindMirror does not diagnose, treat, or replace a mental
              health professional, and is not an emergency service.
            </Alert>

            {error && <Alert severity="error">{error}</Alert>}

            <Box sx={{ pl: 0.5 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={isAdult}
                    onChange={(e) => {
                      setIsAdult(e.target.checked);
                      setError("");
                    }}
                  />
                }
                label="I confirm that I am 18 years of age or older."
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={consent}
                    onChange={(e) => {
                      setConsent(e.target.checked);
                      setError("");
                    }}
                  />
                }
                label="I consent to MindMirror analysing my journal entries to display experimental mood breakdowns, indices, and rule-based suggestions."
              />
            </Box>

            <Stack direction="row" spacing={2} justifyContent="space-between">
              <Button type="button" variant="text" onClick={logout}>
                Sign out
              </Button>
              <Button type="submit" variant="contained" disabled={saving}>
                {saving ? "Saving..." : "Continue to MindMirror"}
              </Button>
            </Stack>
          </Stack>
        </form>
      </Paper>
    </Container>
  );
}
