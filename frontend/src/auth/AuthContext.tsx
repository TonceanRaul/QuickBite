import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import keycloak from './keycloak';

interface AuthState {
  isLoading: boolean;
  isAuthenticated: boolean;
  username: string | null;
}

interface AuthContextType extends AuthState {
  token: () => string | undefined;
  login: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isLoading: true,
    isAuthenticated: false,
    username: null,
  });
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    keycloak
      .init({ onLoad: 'check-sso', pkceMethod: 'S256' })
      .then((authenticated) => {
        setState({
          isLoading: false,
          isAuthenticated: authenticated,
          username: authenticated ? (keycloak.tokenParsed?.preferred_username as string | null) ?? null : null,
        });
      })
      .catch(() => setState((s) => ({ ...s, isLoading: false })));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        token: () => keycloak.token,
        login: () => keycloak.login(),
        logout: () => keycloak.logout({ redirectUri: window.location.origin }),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
