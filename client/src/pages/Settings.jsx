import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useAuth } from "../context/AuthContext";

export default function Settings() {
  const { profile, saveConsent, logout, deleteAccount } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [timezone, setTimezone] = useState(profile?.timezone || "Asia/Kolkata");
  const [analysisConsent, setAnalysisConsent] = useState(Boolean(profile?.analysisConsent));
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setError("");
    try {
      await saveConsent({
        displayName: displayName.trim(),
        timezone: timezone.trim(),
        isAdultConfirmed: Boolean(profile?.isAdultConfirmed),
        analysisConsent,
      });
      setMsg("Preferences updated.");
    } catch (err) {
      setError(err.response?.data?.error || "Could not update preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
    } catch (err) {
      setError(err.response?.data?.error || "Could not delete account.");
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  return (
    <Stack spacing={3} maxWidth={720}>
      <Box>
        <Typography variant="h1" sx={{ mb: 0.75 }}>
          Settings & Privacy
        </Typography>
        <Typography variant="body2">
          Manage your profile, analysis consent, or permanently delete your account and all saved
          journals, analyses, metrics, and personality profiles.
        </Typography>
      </Box>

      {msg && <Alert severity="success">{msg}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ p: 3 }}>
        <form onSubmit={handleSave}>
          <Stack spacing={2.5}>
            <Typography variant="h2">Profile & Consent</Typography>
            <TextField label="Email" value={profile?.email || ""} disabled fullWidth />
            <TextField
              label="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              fullWidth
            />
            <TextField
              label="Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              helperText="Used to group journals by your local date (e.g., Asia/Kolkata)."
              fullWidth
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={analysisConsent}
                  onChange={(e) => setAnalysisConsent(e.target.checked)}
                />
              }
              label="I consent to MindMirror analysing my journals to display experimental mood breakdowns and indicators."
            />

            <Stack direction="row" justifyContent="space-between" flexWrap="wrap" gap={1}>
              <Button type="button" variant="outlined" onClick={logout}>
                Sign out
              </Button>
              <Button type="submit" variant="contained" disabled={saving}>
                {saving ? "Saving..." : "Save settings"}
              </Button>
            </Stack>
          </Stack>
        </form>
      </Paper>

      <Paper sx={{ p: 3, borderColor: "error.main" }}>
        <Stack spacing={1.5}>
          <Typography variant="h2" sx={{ color: "error.main" }}>
            Delete account
          </Typography>
          <Typography variant="body2">
            Deleting your account permanently removes your profile, all journal entries, emotion
            analyses, daily metrics, personality profile results, and suggestions.
          </Typography>
          <Divider />
          <Box>
            <Button variant="contained" color="error" onClick={() => setDeleteOpen(true)}>
              Delete account and all data
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        aria-labelledby="delete-acct-title"
      >
        <DialogTitle id="delete-acct-title">Permanently delete your MindMirror account?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This action cannot be undone. All your journals, analyses, metrics, and personality profiles
            will be permanently deleted.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)} autoFocus>
            Cancel
          </Button>
          <Button
            onClick={handleDeleteAccount}
            color="error"
            variant="contained"
            disabled={deleting}
          >
            {deleting ? "Deleting..." : "Confirm deletion"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
