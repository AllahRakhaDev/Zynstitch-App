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
  try {
    const { data } = await apiClient.post<ServiceResponse<LoginResponseData>>(
      endpoints.auth.login,
      { phone: payload.phone.trim(), pin: payload.pin },
    );
    return data;
  } catch (error) {
    return failure(error, 'login.messages.unexpectedError');
  }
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
    return failure(error, 'Failed to fetch session');
  }
}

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
