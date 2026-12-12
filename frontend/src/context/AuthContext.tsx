"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi, getStoredToken, setStoredToken } from "@/lib/api";
import { User } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  resetToDemo: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const resetToDemo = useCallback(async () => {
    const res = await authApi.demoToken();
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("zoom_clone_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      document.documentElement.dataset.theme = savedTheme;
    }
    let active = true;
    (async () => {
      try {
        const saved = getStoredToken();
        if (saved) {
          const me = await authApi.me();
          if (active) {
            setToken(saved);
            setUser(me);
          }
        } else {
          const demo = await authApi.demoToken();
          if (active) {
            setStoredToken(demo.token);
            setToken(demo.token);
            setUser(demo.user);
          }
        }
      } catch {
        try {
          const demo = await authApi.demoToken();
          if (active) {
            setStoredToken(demo.token);
            setToken(demo.token);
            setUser(demo.user);
          }
        } catch {
          // Backend unreachable; UI still renders gracefully.
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const res = await authApi.signup(name, email, password);
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, signup, resetToDemo }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
