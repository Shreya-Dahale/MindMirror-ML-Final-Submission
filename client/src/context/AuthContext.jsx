import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  deleteMe,
  demoLoginApi,
  forgotPasswordApi,
  getMe,
  loginApi,
  resetPasswordApi,
  setAuthTokenProvider,
  signupApi,
  updateMe,
} from "../services/api";

const AuthContext = createContext(null);
const TOKEN_KEY = "mindmirror_jwt_token";

function getStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setStoredToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const demoLoginEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN !== "false";

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuthTokenProvider(() => getStoredToken());
  }, []);

  const fetchProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setProfile(null);
      return null;
    }
    try {
      const { user } = await getMe();
      setProfile(user);
      return user;
    } catch {
      setStoredToken(null);
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    fetchProfile().finally(() => setLoading(false));
  }, [fetchProfile]);

  const signInEmail = async (email, password) => {
    const { token, user } = await loginApi({ email, password });
    setStoredToken(token);
    setProfile(user);
    return user;
  };

  const signUpEmail = async ({ displayName, email, password, isAdultConfirmed, analysisConsent }) => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
    const { token, user } = await signupApi({
      displayName,
      email,
      password,
      timezone,
      isAdultConfirmed,
      analysisConsent,
    });
    setStoredToken(token);
    setProfile(user);
    return user;
  };

  const signInDemo = async () => {
    const { token, user } = await demoLoginApi();
    setStoredToken(token);
    setProfile(user);
    return user;
  };

  const forgotPassword = async (email) => forgotPasswordApi(email);

  const resetPassword = async ({ email, token, newPassword }) =>
    resetPasswordApi({ email, token, newPassword });

  const saveConsent = async ({ isAdultConfirmed, analysisConsent, displayName, timezone }) => {
    const { user } = await updateMe({
      isAdultConfirmed,
      analysisConsent,
      ...(displayName !== undefined ? { displayName } : {}),
      ...(timezone !== undefined ? { timezone } : {}),
    });
    setProfile(user);
    return user;
  };

  const logout = () => {
    setStoredToken(null);
    setProfile(null);
  };

  const deleteAccount = async () => {
    await deleteMe();
    setStoredToken(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        authUser: profile,
        profile,
        loading,
        demoLoginEnabled,
        signInEmail,
        signUpEmail,
        signInDemo,
        forgotPassword,
        resetPassword,
        saveConsent,
        refreshProfile: fetchProfile,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
