import React, { useState } from "react";
import { COMFORT_COLORS } from "../theme/theme";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useAuth } from "../context/AuthContext";
import { ColorModeToggle } from "../theme/ColorMode";
import HelpButton from "../components/HelpButton";

export default function Signup() {
  const navigate = useNavigate();
  const { signUpEmail } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isAdult, setIsAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdult || !consent) {
      setError("Please confirm that you are 18+ and agree to journal analysis before signing up.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await signUpEmail({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        isAdultConfirmed: isAdult,
        analysisConsent: consent,
      });
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, md: 6 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
        <Typography variant="h2">MindMirror</Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          <ColorModeToggle />
          <HelpButton />
        </Stack>
      </Stack>

      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h1" sx={{ mb: 0.75 }}>
              Create your account
            </Typography>
            <Typography variant="body2">
              Version 1 is designed for adults (18+), in English, as a private self-awareness tool.
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <TextField
                id="signup-name"
                name="name"
                label="Display name"
                autoComplete="name"
                required
                fullWidth
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />

              <TextField
                id="signup-email"
                name="email"
                label="Email address"
                type="email"
                autoComplete="email"
                required
                fullWidth
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <TextField
                id="signup-password"
                name="password"
                label="Password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                inputProps={{ minLength: 6 }}
                helperText="At least 6 characters."
                fullWidth
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        onClick={() => setShowPassword((v) => !v)}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <Box sx={{ pt: 0.5 }}>
                <FormControlLabel
                  control={
                    <Checkbox checked={isAdult} onChange={(e) => setIsAdult(e.target.checked)} />
                  }
                  label="I confirm I am 18 years of age or older."
                />
                <FormControlLabel
                  control={
                    <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  }
                  label="I consent to MindMirror analysing my journals to compute experimental mood breakdowns, indices, and suggestions."
                />
              </Box>

              <Button type="submit" variant="contained" fullWidth disabled={submitting}>
                {submitting ? "Creating account..." : "Create account"}
              </Button>
            </Stack>
          </form>

          <Typography variant="body2" textAlign="center">
            Already have an account?{" "}
            <RouterLink to="/login" style={{ color: COMFORT_COLORS.deepSage, fontWeight: 600 }}>
              Sign in
            </RouterLink>
          </Typography>
        </Stack>
      </Paper>
    </Container>
  );
}
