import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  AppBar,
  Box,
  Button,
  Container,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import MenuIcon from "@mui/icons-material/Menu";
import DashboardIcon from "@mui/icons-material/Dashboard";
import EditNoteIcon from "@mui/icons-material/EditNote";
import HistoryIcon from "@mui/icons-material/History";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import PsychologyOutlinedIcon from "@mui/icons-material/PsychologyOutlined";
import SettingsIcon from "@mui/icons-material/Settings";
import LogoutIcon from "@mui/icons-material/Logout";
import HelpButton from "./HelpButton";
import Footer from "./Footer";
import { ColorModeToggle } from "../theme/ColorMode";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { label: "Dashboard", to: "/dashboard", icon: <DashboardIcon fontSize="small" /> },
  { label: "Journal", to: "/journal", icon: <EditNoteIcon fontSize="small" /> },
  { label: "History", to: "/history", icon: <HistoryIcon fontSize="small" /> },
  { label: "Calendar", to: "/calendar", icon: <CalendarMonthIcon fontSize="small" /> },
  { label: "Personality", to: "/assessment", icon: <PsychologyOutlinedIcon fontSize="small" /> },
  { label: "Settings", to: "/settings", icon: <SettingsIcon fontSize="small" /> },
];

export default function Layout({ children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const openSearch = () => navigate("/history", { state: { focusSearch: Date.now() } });

  // "/" jumps to diary search, unless the person is typing or a dialog is open.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable], [role=dialog]")) return;
      e.preventDefault();
      navigate("/history", { state: { focusSearch: Date.now() } });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <Box
        component="a"
        href="#main-content"
        sx={{
          position: "absolute",
          left: -9999,
          top: 8,
          zIndex: 2000,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          px: 2,
          py: 1,
          borderRadius: 1,
          textDecoration: "none",
          "&:focus": { left: 16 },
        }}
      >
        Skip to main content
      </Box>

      <AppBar position="sticky">
        <Toolbar sx={{ gap: 1, justifyContent: "space-between" }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <IconButton
              aria-label="Open navigation menu"
              edge="start"
              onClick={() => setDrawerOpen(true)}
              sx={{ display: { lg: "none" } }}
            >
              <MenuIcon />
            </IconButton>

            <Typography
              component={NavLink}
              to="/dashboard"
              variant="h2"
              sx={{
                textDecoration: "none",
                color: "text.primary",
                fontSize: "1.25rem",
                letterSpacing: "-0.01em",
              }}
            >
              MindMirror
            </Typography>
          </Stack>

          <Box
            component="nav"
            aria-label="Primary"
            sx={{ display: { xs: "none", lg: "flex" }, gap: 0.5, alignItems: "center" }}
          >
            {NAV_ITEMS.map((item) => {
              const active = location.pathname.startsWith(item.to);
              return (
                <Button
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  startIcon={item.icon}
                  size="small"
                  sx={{
                    color: active ? "primary.main" : "text.primary",
                    backgroundColor: active ? "mindmirror.pastelSage" : "transparent",
                    fontWeight: active ? 700 : 500,
                    px: 1.5,
                    "&:hover": {
                      backgroundColor: "mindmirror.pastelSage",
                    },
                  }}
                >
                  {item.label}
                </Button>
              );
            })}
          </Box>

          <Stack direction="row" spacing={1} alignItems="center">
            <Tooltip title="Search your entries ( / )">
              <IconButton aria-label="Search your entries" onClick={openSearch} sx={{ display: { xs: "none", sm: "inline-flex" } }}>
                <SearchIcon />
              </IconButton>
            </Tooltip>
            <ColorModeToggle />
            <HelpButton />
            <Button
              type="button"
              variant="outlined"
              size="small"
              color="secondary"
              startIcon={<LogoutIcon aria-hidden="true" />}
              onClick={logout}
              sx={{ whiteSpace: "nowrap", display: { xs: "none", xl: "inline-flex" } }}
            >
              Sign out
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Drawer
        anchor="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        PaperProps={{ sx: { width: 250, bgcolor: "background.paper" } }}
      >
        <Box sx={{ p: 2 }}>
          <Typography variant="h2" sx={{ mb: 1.5 }}>
            MindMirror
          </Typography>
          <List aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const active = location.pathname.startsWith(item.to);
              return (
                <ListItemButton
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  selected={active}
                  onClick={() => setDrawerOpen(false)}
                  sx={{
                    borderRadius: 1,
                    mb: 0.5,
                    "&.Mui-selected": {
                      backgroundColor: "mindmirror.pastelSage",
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 34, color: "primary.main" }}>
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText primary={item.label} />
                </ListItemButton>
              );
            })}
            <ListItemButton
              onClick={() => {
                setDrawerOpen(false);
                openSearch();
              }}
              sx={{ borderRadius: 1, mt: 1 }}
            >
              <ListItemIcon sx={{ minWidth: 34, color: "primary.main" }}>
                <SearchIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Search entries" />
            </ListItemButton>
            <ListItemButton
              onClick={() => {
                setDrawerOpen(false);
                logout();
              }}
              sx={{ borderRadius: 1, mt: 1 }}
            >
              <ListItemIcon sx={{ minWidth: 34, color: "text.secondary" }}>
                <LogoutIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Sign out" />
            </ListItemButton>
          </List>
        </Box>
      </Drawer>

      <Container
        component="main"
        id="main-content"
        tabIndex={-1}
        maxWidth="lg"
        sx={{ flex: 1, py: { xs: 2.5, md: 4 }, outline: "none" }}
      >
        {children}
      </Container>

      <Footer />
    </Box>
  );
}
