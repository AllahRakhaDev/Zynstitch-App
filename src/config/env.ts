import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { normalizePhone } from '@/utils/account';

/**
 * Base URL of the Zynstitch NestJS backend (zynstitch-app-backend), without `/api`.
 * Set `EXPO_PUBLIC_ZYNSTITCH_API_BASE_URL` in `.env.local`; locally the backend runs on port 8000.
 * Expo only inlines variables referenced literally as `process.env.EXPO_PUBLIC_…`.
 */
const LOCAL_DEFAULT_API_URL = 'http://localhost:8000';
const rawApiUrl = process.env.EXPO_PUBLIC_ZYNSTITCH_API_BASE_URL?.trim();

if (!rawApiUrl) {
  // Release builds must point at a real server; dev builds fall back to the local backend.
  const message = `EXPO_PUBLIC_ZYNSTITCH_API_BASE_URL is not set; using ${LOCAL_DEFAULT_API_URL}.`;
  if (__DEV__) console.warn(message);
  else console.error(message);
}
if (__DEV__ && process.env.EXPO_PUBLIC_API_URL) {
  console.warn('EXPO_PUBLIC_API_URL was renamed to EXPO_PUBLIC_ZYNSTITCH_API_BASE_URL and is ignored. Update your .env.local.');
}

const configuredApiUrl = (rawApiUrl || LOCAL_DEFAULT_API_URL).replace(/\/$/, '');

function metroDevHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.linkingUri ??
    Constants.experienceUrl;
  if (!hostUri) return null;

  const host = hostUri.replace(/^[a-z]+:\/\//i, '').split('/')[0]?.split(':')[0];
  if (!host || host === 'localhost' || host === '127.0.0.1') {
    return null;
  }
  return host;
}

function resolveApiUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const isLoopback =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (!isLoopback || Platform.OS === 'web') {
      return parsed.toString().replace(/\/$/, '');
    }

    const host = metroDevHost();
    if (host) {
      parsed.hostname = host;
      return parsed.toString().replace(/\/$/, '');
    }

    if (Platform.OS === 'android') {
      parsed.hostname = '10.0.2.2';
      return parsed.toString().replace(/\/$/, '');
    }
  } catch {
    return url;
  }

  return url;
}

/**
 * Zynstitch support mobile number (WhatsApp + call) shown on the login screen,
 * on access-denied messages and on the renew reminder. Any accepted form
 * (`03001234567`, `923001234567`); stored as `92…`, or null when unset/invalid.
 */
const supportPhone = normalizePhone(process.env.EXPO_PUBLIC_SUPPORT_PHONE);
if (__DEV__ && process.env.EXPO_PUBLIC_SUPPORT_PHONE && !supportPhone) {
  console.warn('EXPO_PUBLIC_SUPPORT_PHONE is not a valid mobile number (use 03001234567); support buttons are hidden.');
}

/** Zynstitch support email shown in the welcome screen footer (same as the website's SUPPORT_EMAIL), or null. */
const rawSupportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();
const supportEmail = rawSupportEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawSupportEmail) ? rawSupportEmail : null;

export const env = {
  apiUrl: resolveApiUrl(configuredApiUrl),
  supportPhone,
  supportEmail,
} as const;
