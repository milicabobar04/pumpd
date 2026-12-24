import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setAuthToken, setOnUnauthorized } from '../services/apiClient';
import { logout as logoutRequest } from '../services/authService';
import {
  loadSession,
  saveSession,
  clearSession,
  isTokenExpired,
} from '../services/sessionStorage';
import { clearMembershipCache } from '../services/membershipCache';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSession();
      if (cancelled) return;
      if (saved && !isTokenExpired(saved.token)) {
        setAuthToken(saved.token);
        setSession(saved);
      } else if (saved) {
        await clearSession();
      }
      setIsRestoring(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);


  const signIn = useCallback(async (loginResponse) => {
    const { token, ...user } = loginResponse;
    const next = { token, user };
    setAuthToken(token);
    setSession(next);
    await saveSession(next);
  }, []);


  const signOut = useCallback(async () => {
    setAuthToken(null);
    setSession(null);
    await Promise.all([clearSession(), clearMembershipCache()]);
  }, []);


  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch (e) {
      console.warn('POST /auth/logout nije uspio, odjava samo na uređaju:', e?.message);
    } finally {
      await signOut();
    }
  }, [signOut]);


  const markPasswordChanged = useCallback(async () => {
    if (!session) return;
    const next = { ...session, user: { ...session.user, mustChangePassword: false } };
    setSession(next);
    await saveSession(next);
  }, [session]);

  useEffect(() => {
    setOnUnauthorized(signOut);
  }, [signOut]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      role: session?.user?.role ?? null,
      isSignedIn: session !== null,
      mustChangePassword: session?.user?.mustChangePassword === true,
      isRestoring,
      signIn,
      signOut,
      logout,
      markPasswordChanged,
    }),
    [session, isRestoring, signIn, signOut, logout, markPasswordChanged],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth() se mora koristiti unutar <AuthProvider>');
  }
  return ctx;
}
