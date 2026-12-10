import React from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import PhoneInTalkIcon from "@mui/icons-material/PhoneInTalk";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";

export default function CrisisNotice({ onDismiss }) {
  return (
    <Paper
      role="alert"
      sx={{
        p: 3,
        borderColor: "error.main",
        borderWidth: 2,
        backgroundColor: "mindmirror.pastelPeach",
      }}
    >
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <WarningAmberIcon color="error" aria-hidden="true" />
          <Typography variant="h2" sx={{ color: "error.main" }}>
            Support is available right now
          </Typography>
        </Stack>

        <Typography variant="body1">
          Your entry included phrases that may reflect distress or thoughts of self-harm. Your
          journal entry was saved, and normal automated suggestions are paused so you can focus on
          support.
        </Typography>

        <Box sx={{ p: 2, borderRadius: 1, backgroundColor: "background.paper", border: "1px solid", borderColor: "divider" }}>
          <Typography variant="h3" sx={{ color: "error.main", mb: 1 }}>
            Tele MANAS (India — 24x7 Free Support)
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <Button
              component="a"
              href="tel:14416"
              variant="contained"
              color="error"
              startIcon={<PhoneInTalkIcon aria-hidden="true" />}
            >
              Call 14416
            </Button>
            <Button
              component="a"
              href="tel:18008914416"
              variant="outlined"
              color="error"
              startIcon={<PhoneInTalkIcon aria-hidden="true" />}
            >
              Call 1-800-891-4416
            </Button>
          </Stack>
        </Box>

        <Alert severity="info" variant="outlined">
          Please reach out to someone you trust (a friend, family member, or counsellor), or contact
          local emergency services if you are in immediate danger. MindMirror is not an emergency
          service.
        </Alert>

        {onDismiss && (
          <Box>
            <Button variant="outlined" onClick={onDismiss}>
              Continue viewing entry
            </Button>
          </Box>
        )}
      </Stack>
    </Paper>
  );
}
