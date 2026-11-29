import axios, { isAxiosError, type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';

import { env } from '@/config/env';
import type { AccessDeniedCode } from '@/types/users.types';
import { isAccessDeniedCode } from '@/utils/account';

const ACCESS_TOKEN_COOKIE = 'access_token';
/** 403 code: support reset the PIN; only /auth/me, /auth/change-pin and /auth/logout work until a new PIN is set. */
export const PIN_CHANGE_REQUIRED = 'PIN_CHANGE_REQUIRED';

type UnauthorizedHandler = () => void;
type AccessDeniedHandler = (code: AccessDeniedCode) => void;
type PinChangeRequiredHandler = () => void;

let onUnauthorized: UnauthorizedHandler = () => undefined;
let onAccessDenied: AccessDeniedHandler = () => undefined;
let onPinChangeRequired: PinChangeRequiredHandler = () => undefined;
let nativeAccessToken: string | null = null;

export function configureApiClient(options: {
  onUnauthorized?: UnauthorizedHandler;
  onAccessDenied?: AccessDeniedHandler;
  onPinChangeRequired?: PinChangeRequiredHandler;
}) {
  if (options.onUnauthorized) {
    onUnauthorized = options.onUnauthorized;
  }
  if (options.onAccessDenied) {
    onAccessDenied = options.onAccessDenied;
  }
  if (options.onPinChangeRequired) {
    onPinChangeRequired = options.onPinChangeRequired;
  }
}

/** `code` of a failed backend response (`{ success: false, code, message }`), if any. */
export function getErrorCode(error: unknown): string | undefined {
  if (!isAxiosError(error)) return undefined;
  const code = (error.response?.data as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? code : undefined;
}

export function clearNativeAccessToken() {
  nativeAccessToken = null;
}

function readSetCookieHeader(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  return [String(value)];
}

function extractAccessToken(setCookieHeader: unknown): string | undefined | null {
  const entries = readSetCookieHeader(setCookieHeader);
  if (entries.length === 0) {
    return undefined;
  }

  for (const entry of entries) {
    const match = entry.match(new RegExp(`${ACCESS_TOKEN_COOKIE}=([^;]*)`));
    if (!match) continue;
    const value = match[1];
    if (!value) return null;
    return decodeURIComponent(value);
  }

  return undefined;
}

export const apiClient = axios.create({
  baseURL: env.apiUrl,
  timeout: 20000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (Platform.OS !== 'web' && nativeAccessToken) {
    config.headers.Cookie = `${ACCESS_TOKEN_COOKIE}=${encodeURIComponent(nativeAccessToken)}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    if (Platform.OS !== 'web') {
      const token = extractAccessToken(response.headers['set-cookie']);
      if (token) {
        nativeAccessToken = token;
      } else if (token === null) {
        nativeAccessToken = null;
      }
    }
    return response;
  },
  (error: AxiosError) => {
    if (Platform.OS !== 'web') {
      const token = extractAccessToken(error.response?.headers?.['set-cookie']);
      if (token) {
        nativeAccessToken = token;
      }
    }
    const requestUrl = String(error.config?.url ?? '');
    const isAuthHandshake =
      requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/me') ||
      requestUrl.includes('/api/auth/logout');
    const status = error.response?.status;
    if (status === 401 && !isAuthHandshake) {
      nativeAccessToken = null;
      onUnauthorized();
    } else if (status === 403) {
      // The backend refused the account itself (blocked, suspended, access expired):
      // drop the token and sign out; the login screen shows the reason.
      // PIN_CHANGE_REQUIRED keeps the session and sends the owner to "Set a new PIN".
      // This also covers /api/auth/me at start-up.
      const code = getErrorCode(error);
      if (isAccessDeniedCode(code)) {
        nativeAccessToken = null;
        onAccessDenied(code);
      } else if (code === PIN_CHANGE_REQUIRED) {
        onPinChangeRequired();
      }
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown, fallback = 'Unexpected error') {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    return data?.message ?? error.message ?? fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
