import { createContext } from 'react';

export interface AuthState {
  /** True when the shared editor password has been entered (session active). */
  isEditor: boolean;
  /** False until the initial session check has finished. */
  ready: boolean;
  /** Throws BackendError (Hungarian message) on wrong password / network error. */
  login(password: string): Promise<void>;
  logout(): Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);
