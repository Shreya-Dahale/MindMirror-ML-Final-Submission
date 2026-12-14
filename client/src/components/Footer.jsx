import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Container, Link, Stack, Typography } from "@mui/material";

const LINKS = [
  { label: "Write today’s entry", to: "/journal" },
  { label: "Past entries", to: "/history" },
  { label: "Calendar", to: "/calendar" },
  { label: "Settings and your data", to: "/settings" },
];

const linkSx = { color: "text.primary", width: "fit-content" };

export default function Footer() {
  return (
    <Box component="footer" sx={{ borderTop: "1px solid", borderColor: "divider", bgcolor: "background.paper", mt: 4 }}>
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1.3fr" } }}>
          <Box sx={{ maxWidth: 380 }}>
            <Typography variant="h2" component="p" sx={{ mb: 1 }}>MindMirror</Typography>
            <Typography variant="body2">
              A journal for noticing how your days go. For adults 18 and over, in English.
            </Typography>
          </Box>

          <Stack component="nav" aria-label="Footer" spacing={0.75}>
            {LINKS.map((l) => (
              <Link key={l.to} component={RouterLink} to={l.to} underline="hover" variant="body2" sx={linkSx}>
                {l.label}
              </Link>
            ))}
          </Stack>

          <Box>
            <Typography variant="body2" sx={{ color: "text.primary", fontWeight: 600, mb: 0.75 }}>
              Need to talk to someone now?
            </Typography>
            <Typography variant="body2">
              Tele MANAS (India): <Link href="tel:14416">14416</Link> or{" "}
              <Link href="tel:18008914416">1-800-891-4416</Link>
            </Typography>
          </Box>
        </Box>

        <Typography variant="body2" sx={{ borderTop: "1px solid", borderColor: "divider", pt: 2, mt: 3, fontSize: "0.8125rem" }}>
          MindMirror is a self-awareness tool, not a diagnosis. Emotion percentages, tone splits,
          Happiness Index and Tension Signal are experimental.
        </Typography>
      </Container>
    </Box>
  );
}
