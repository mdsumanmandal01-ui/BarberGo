import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { Project, User } from '../types';

interface AuthContextValue {
  user: User | null;
  projects: Project[];
  activeProject: Project | null;
  loading: boolean;
  setActiveProjectId: (id: string) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ACTIVE_PROJECT_KEY = 'barbergo_active_project';

function readStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function'
      ? window.localStorage.getItem(key)
      : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage errors
  }
}

function removeStorage(key: string): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.removeItem === 'function') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(() =>
    readStorage(ACTIVE_PROJECT_KEY),
  );
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const meRes = await api.get<{ user: User }>('/auth/me');
      setUser(meRes.user);
      const projRes = await api.get<{ items: Project[] }>('/projects');
      setProjects(projRes.items);
      if (projRes.items.length > 0) {
        const stored = readStorage(ACTIVE_PROJECT_KEY);
        const exists = projRes.items.some((p) => p.id === stored);
        const chosen = exists && stored ? stored : projRes.items[0]!.id;
        setActiveProjectIdState(chosen);
        writeStorage(ACTIVE_PROJECT_KEY, chosen);
      } else {
        setActiveProjectIdState(null);
      }
    } catch {
      setUser(null);
      setProjects([]);
      setActiveProjectIdState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setActiveProjectId = useCallback((id: string) => {
    setActiveProjectIdState(id);
    writeStorage(ACTIVE_PROJECT_KEY, id);
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
    setProjects([]);
    setActiveProjectIdState(null);
    removeStorage(ACTIVE_PROJECT_KEY);
  }, []);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        projects,
        activeProject,
        loading,
        setActiveProjectId,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
