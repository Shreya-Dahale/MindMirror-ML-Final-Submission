import React, { useState } from "react";
import { COMFORT_COLORS } from "../theme/theme";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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

export default function Login() {
  const navigate = useNavigate();
  const { signInEmail, signInDemo, forgotPassword, resetPassword, demoLoginEnabled } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState("request"); // "request" | "confirm"
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [resetError, setResetError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signInEmail(email.trim(), password);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.error || "Could not sign in. Please check your email and password."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError("");
    setSubmitting(true);
    try {
      await signInDemo();
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Could not start demo session.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setResetMsg("");
    setResetError("");
    try {
      const res = await forgotPassword(resetEmail.trim());
      setResetMsg(
        res.devResetToken
          ? `${res.message} (Local Dev reset code: ${res.devResetToken})`
          : res.message
      );
      if (res.devResetToken) {
        setResetCode(res.devResetToken);
      }
      setResetStep("confirm");
    } catch (err) {
      setResetError(err.response?.data?.error || "Could not start password reset.");
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setResetMsg("");
    setResetError("");
    try {
      const res = await resetPassword({
        email: resetEmail.trim(),
        token: resetCode.trim(),
        newPassword,
      });
      setResetMsg(res.message);
      setResetStep("done");
    } catch (err) {
      setResetError(err.response?.data?.error || "Could not reset password.");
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
              Sign in
            </Typography>
            <Typography variant="body2">
              A quiet, private space for guided daily reflection and optional well-being check-ins.
            </Typography>
          </Box>

          {demoLoginEnabled && (
            <Alert severity="info" variant="outlined">
              <strong>Local Demo Account:</strong> Sign in with one click using a real JWT session,
              or create your own account below.
              <Box sx={{ mt: 1 }}>
                <Button
                  type="button"
                  variant="contained"
                  size="small"
                  onClick={handleDemoLogin}
                  disabled={submitting}
                >
                  Continue with Demo Account
                </Button>
              </Box>
            </Alert>
          )}

          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <TextField
                id="login-email"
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
                id="login-password"
                name="password"
                label="Password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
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

              <Button type="submit" variant="contained" fullWidth disabled={submitting}>
                {submitting ? "Signing in..." : "Sign in"}
              </Button>
            </Stack>
          </form>

          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
            <Button
              type="button"
              variant="text"
              size="small"
              onClick={() => {
                setResetEmail(email);
                setResetCode("");
                setNewPassword("");
                setResetMsg("");
                setResetError("");
                setResetStep("request");
                setResetOpen(true);
              }}
            >
              Forgot password?
            </Button>
            <Typography variant="body2">
              New here?{" "}
              <RouterLink to="/signup" style={{ color: COMFORT_COLORS.deepSage, fontWeight: 600 }}>
                Create an account
              </RouterLink>
            </Typography>
          </Stack>
        </Stack>
      </Paper>

      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} aria-labelledby="reset-pw-title">
        <DialogTitle id="reset-pw-title">Reset your password</DialogTitle>
        <form onSubmit={resetStep === "request" ? handleRequestReset : handleConfirmReset}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5, minWidth: { sm: 340 } }}>
              {resetMsg && <Alert severity="info">{resetMsg}</Alert>}
              {resetError && <Alert severity="error">{resetError}</Alert>}

              {resetStep === "request" && (
                <>
                  <Typography variant="body2">
                    Enter your account email address to generate a 15-minute reset code.
                  </Typography>
                  <TextField
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    required
                    fullWidth
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                  />
                </>
              )}

              {resetStep === "confirm" && (
                <>
                  <TextField
                    label="6-digit reset code"
                    required
                    fullWidth
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                  />
                  <TextField
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    inputProps={{ minLength: 6 }}
                    required
                    fullWidth
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button type="button" onClick={() => setResetOpen(false)}>
              Close
            </Button>
            {resetStep !== "done" && (
              <Button type="submit" variant="contained">
                {resetStep === "request" ? "Generate reset code" : "Update password"}
              </Button>
            )}
          </DialogActions>
        </form>
      </Dialog>
    </Container>
  );
}
