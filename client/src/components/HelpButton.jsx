import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import PhoneInTalkIcon from "@mui/icons-material/PhoneInTalk";

export default function HelpButton({ variant = "outlined", size = "small" }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        color="error"
        startIcon={<SupportAgentIcon aria-hidden="true" />}
        onClick={() => setOpen(true)}
        sx={{
          borderColor: "error.main",
          fontWeight: 600,
          whiteSpace: "nowrap",
          px: { xs: 1.5, sm: 2.75 },
        }}
      >
        Help & Support
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby="mindmirror-help-title"
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id="mindmirror-help-title" sx={{ color: "error.main", fontWeight: 700 }}>
          Support & Helpline Information
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <Alert severity="warning" variant="outlined">
              MindMirror is a self-awareness journaling tool. It does not diagnose, treat, or
              replace a mental health professional, and it is not an emergency service.
            </Alert>

            <Box
              sx={{
                p: 2,
                borderRadius: 1,
                backgroundColor: "mindmirror.pastelPeach",
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Typography variant="h3" sx={{ color: "error.main", mb: 0.75 }}>
                Tele MANAS (India, 24x7 National Mental Health Helpline)
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 1 }}>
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
                  1-800-891-4416
                </Button>
              </Stack>
            </Box>

            <Divider />

            <Typography variant="body2">
              If you feel overwhelmed or in immediate danger, please contact your local emergency
              services, go to the nearest hospital, or reach out to a trusted family member, friend,
              or counsellor right away.
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Note: MindMirror&apos;s automated keyword check can miss risk and never determines that
              a user is safe.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} variant="contained" autoFocus>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
