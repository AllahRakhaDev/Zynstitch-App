import { isAxiosError } from 'axios';

import { apiClient, getErrorCode, getErrorMessage } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import type { ServiceResponse } from '@/types/serviceResponse.types';
import type { IUserProfile, LoginFormValues, LoginResponseData } from '@/types/users.types';

/** Failed request → `{ success: false, message, code }` with the backend's i18n key and code when present. */
function failure<T>(error: unknown, fallback: string): ServiceResponse<T> {
  return {
    success: false,
    message: getErrorMessage(error, fallback),
    data: null,
    code: getErrorCode(error),
  };
}

/** Sign in with mobile number + PIN. Denials come back as `{ success: false, code, message }`. */
export async function login(
  payload: LoginFormValues,
): Promise<ServiceResponse<LoginResponseData>> {
  const body = { phone: payload.phone.trim(), pin: payload.pin };
  try {
    try {
      const { data } = await apiClient.post<ServiceResponse<LoginResponseData>>(endpoints.auth.login, body);
      return data;
    } catch (error) {
      if (!isRetryable(error)) throw error;
      // The hosted backend can fail the first request after sitting idle; one quiet
      // retry hides that from the user. Wrong PINs, locks and denials are not retried.
      await new Promise((resolve) => setTimeout(resolve, 800));
      const { data } = await apiClient.post<ServiceResponse<LoginResponseData>>(endpoints.auth.login, body);
      return data;
    }
  } catch (error) {
    return failure(error, 'login.messages.unexpectedError');
  }
}

/** Server error (5xx) or a dropped connection; not a timeout, which already waited 20 s. */
function isRetryable(error: unknown): boolean {
  if (!isAxiosError(error) || error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return false;
  const status = error.response?.status;
  return status === undefined || status >= 500;
}

export async function logout(): Promise<ServiceResponse<null>> {
  try {
    const { data } = await apiClient.post<ServiceResponse<null>>(endpoints.auth.logout);
    return data;
  } catch (error) {
    return failure(error, 'Logout failed');
  }
}

export async function fetchCurrentUser(): Promise<ServiceResponse<IUserProfile>> {
  try {
    const { data } = await apiClient.get<ServiceResponse<IUserProfile>>(endpoints.auth.me);
    return data;
  } catch (error) {
    // No answer at all (no internet, or the server can't be reached): not a sign-out.
    if (isAxiosError(error) && !error.response) {
      return { success: false, message: 'common:noConnection.message', data: null, code: OFFLINE_CODE };
    }
    return failure(error, 'Failed to fetch session');
  }
}

/** `code` of a session check that got no answer from the server. */
export const OFFLINE_CODE = 'OFFLINE';

/**
 * Changes the owner's PIN. On success the backend returns the updated user
 * (`mustChangePassword: false`) and a new session cookie for this device;
 * other devices are signed out.
 */
export async function changePin(
  currentPin: string,
  newPin: string,
): Promise<ServiceResponse<IUserProfile>> {
  try {
    const { data } = await apiClient.post<ServiceResponse<IUserProfile>>(
      endpoints.auth.changePin,
      { currentPin, newPin },
    );
    return data;
  } catch (error) {
    return failure(error, 'profile.changePin.messages.unexpectedError');
  }
}
