import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import {
  clearNativeAccessToken,
  configureApiClient,
  fetchCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  OFFLINE_CODE,
} from '@/api';
import type { AccessDeniedCode, IUserProfile, LoginFormValues, UserAccess } from '@/types/users.types';
import { ACCESS_DENIED_MESSAGES, isAccessDeniedCode } from '@/utils/account';

type AuthContextValue = {
  session: string | null;
  user: IUserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** True while support's temporary PIN is in use: only "Set a new PIN" is reachable. */
  mustChangePin: boolean;
  /**
   * Translation key (`users` namespace) of why the backend ended the session
   * (blocked, suspended, access expired). Shown on the login screen; cleared on
   * the next successful sign-in.
   */
  signOutReason: string | null;
  signIn: (
    values: LoginFormValues,
  ) => Promise<{ success: boolean; message: string; code?: string; mustChangePin?: boolean; access?: UserAccess | null }>;
  signOut: () => Promise<void>;
  /** Reloads the signed-in profile and current access expiry from the backend. */
  refreshUser: () => Promise<void>;
  updateUser: (profile: IUserProfile) => void;
  /** True when the start-up session check couldn't reach the server (shown as "No connection"). */
  offline: boolean;
  /** Checks the session again (the "Retry" button on the no-connection screen). */
  retrySession: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useSession() {
  const value = use(AuthContext);
  if (!value) {
    throw new Error('useSession must be used within AuthProvider');
  }
  return value;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<IUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [signOutReason, setSignOutReason] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [sessionCheck, setSessionCheck] = useState(0);

  const clearSession = useCallback(() => {
    clearNativeAccessToken();
    setUser(null);
  }, []);

  /** The backend refused this account (403 with an access code): sign out and remember why. */
  const handleAccessDenied = useCallback(
    (code: AccessDeniedCode) => {
      setSignOutReason(ACCESS_DENIED_MESSAGES[code]);
      clearSession();
    },
    [clearSession],
  );

  /** 403 PIN_CHANGE_REQUIRED: keep the session, but route to "Set a new PIN". */
  const handlePinChangeRequired = useCallback(() => {
    setUser((current) =>
      current && !current.mustChangePassword ? { ...current, mustChangePassword: true } : current,
    );
  }, []);

  useEffect(() => {
    configureApiClient({
      // The backend no longer accepts this session: sign out and say why on the login screen.
      onUnauthorized: () => {
        setSignOutReason('login.messages.sessionEnded');
        clearSession();
      },
      onAccessDenied: handleAccessDenied,
      onPinChangeRequired: handlePinChangeRequired,
    });
  }, [clearSession, handleAccessDenied, handlePinChangeRequired]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const response = await fetchCurrentUser();
      if (cancelled) return;
      setOffline(response.code === OFFLINE_CODE);
      if (response.success && response.data) {
        setUser(response.data);
      } else if (response.code === OFFLINE_CODE) {
        // No connection: keep the saved session; the app shows "No connection – Retry".
        setUser(null);
      } else {
        // A 403 access code also reaches handleAccessDenied through the API client;
        // setting the reason here too keeps start-up correct on its own.
        if (isAccessDeniedCode(response.code)) {
          setSignOutReason(ACCESS_DENIED_MESSAGES[response.code]);
          clearNativeAccessToken();
        }
        setUser(null);
      }
      setIsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionCheck]);

  const retrySession = useCallback(() => {
    setIsLoading(true);
    setSessionCheck((count) => count + 1);
  }, []);

  const signIn = useCallback(async (values: LoginFormValues) => {
    const response = await loginRequest(values);
    if (!response.success || !response.data) {
      return { success: false, message: response.message, code: response.code };
    }

    setSignOutReason(null);
    setUser(response.data);
    return {
      success: true,
      message: response.message,
      mustChangePin: Boolean(response.data.mustChangePassword),
      access: response.data.access,
    };
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateUser = useCallback((profile: IUserProfile) => {
    setUser(profile);
  }, []);

  const refreshUser = useCallback(async () => {
    const response = await fetchCurrentUser();
    if (response.success && response.data) setUser(response.data);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session: user?.id ?? null,
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      mustChangePin: Boolean(user?.mustChangePassword),
      signOutReason,
      signIn,
      signOut,
      refreshUser,
      updateUser,
      offline,
      retrySession,
    }),
    [user, isLoading, signOutReason, signIn, signOut, refreshUser, updateUser, offline, retrySession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
