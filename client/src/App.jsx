import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { CircularProgress, Stack } from "@mui/material";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import ConsentGate from "./components/ConsentGate";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Journal from "./pages/Journal";
import History from "./pages/History";
import Calendar from "./pages/Calendar";
import Assessment from "./pages/Assessment";
import Settings from "./pages/Settings";

function ProtectedRoutes() {
  const { authUser, profile, loading } = useAuth();

  if (loading) {
    return (
      <Stack alignItems="center" justifyContent="center" sx={{ minHeight: "100vh" }}>
        <CircularProgress aria-label="Loading MindMirror" />
      </Stack>
    );
  }

  if (!authUser) {
    return <Navigate to="/login" replace />;
  }

  if (!profile?.isAdultConfirmed || !profile?.analysisConsent) {
    return <ConsentGate />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/history" element={<History />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/assessment" element={<Assessment />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  );
}

function PublicOnlyRoute({ children }) {
  const { authUser, loading } = useAuth();
  if (loading) return null;
  if (authUser) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <PublicOnlyRoute>
              <Signup />
            </PublicOnlyRoute>
          }
        />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </AuthProvider>
  );
}
