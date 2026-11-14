import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { backend } from '../lib/backend';
import { AuthContext } from './authContext';
import type { AuthState } from './authContext';

/** Provides editor auth state; read it with `useAuth()` from `./useAuth`. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [isEditor, setIsEditor] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = backend.onAuthChange((value) => {
      if (active) setIsEditor(value);
    });
    backend
      .isEditor()
      .then((value) => {
        if (active) setIsEditor(value);
      })
      .catch(() => {
        if (active) setIsEditor(false);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (password: string) => {
    await backend.signIn(password);
    setIsEditor(true);
  }, []);

  const logout = useCallback(async () => {
    await backend.signOut();
    setIsEditor(false);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ isEditor, ready, login, logout }),
    [isEditor, ready, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
