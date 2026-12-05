import { apiClient, getErrorMessage } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import type { ServiceResponse } from '@/types/serviceResponse.types';
import type { IUserProfile, UpdateProfilePayload } from '@/types/users.types';

/** Updates the signed-in user's own profile; `_userId` is kept for call-site compatibility. */
export async function updateUserProfile(
  _userId: string,
  payload: UpdateProfilePayload,
): Promise<ServiceResponse<IUserProfile>> {
  try {
    const { data } = await apiClient.put<ServiceResponse<IUserProfile>>(
      endpoints.users.profile,
      payload,
    );
    return data;
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error, 'profile.updateError'),
      data: null,
    };
  }
}

const logoCache = new Map<string, string>();

/**
 * The shop logo as a data URL, for embedding in PDFs (the PDF printer can't
 * load remote images reliably). Cached per logo key; `null` when there is no logo.
 */
export async function fetchShopLogoDataUrl(logoKey?: string): Promise<string | null> {
  if (!logoKey) return null;
  const cached = logoCache.get(logoKey);
  if (cached) return cached;
  try {
    const { data } = await apiClient.get<ServiceResponse<{ dataUrl: string } | null>>(endpoints.users.shopLogo);
    const dataUrl = data.success ? data.data?.dataUrl ?? null : null;
    if (dataUrl) logoCache.set(logoKey, dataUrl);
    return dataUrl;
  } catch {
    // The PDF is still useful without the logo.
    return null;
  }
}
