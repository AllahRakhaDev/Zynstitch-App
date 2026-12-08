import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';

import { apiClient, getErrorMessage } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import type { ServiceResponse } from '@/types/serviceResponse.types';

export const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PROFILE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

type PhotoContentType = (typeof PROFILE_PHOTO_TYPES)[number];

function contentTypeOf(asset: ImagePickerAsset): PhotoContentType | null {
  const fromAsset = asset.mimeType ?? asset.file?.type;
  const guessed =
    fromAsset ??
    (/\.png$/i.test(asset.fileName ?? asset.uri)
      ? 'image/png'
      : /\.webp$/i.test(asset.fileName ?? asset.uri)
        ? 'image/webp'
        : 'image/jpeg');
  const normalized = guessed === 'image/jpg' ? 'image/jpeg' : guessed;
  return (PROFILE_PHOTO_TYPES as readonly string[]).includes(normalized)
    ? (normalized as PhotoContentType)
    : null;
}

/** Longest side of a stored logo: sharp in the header and on PDFs, small to upload and print. */
const LOGO_MAX_SIDE = 600;

/**
 * Scales a logo down so its longest side is at most 600 px (never enlarges) and
 * saves it as PNG, which keeps a transparent background. Keeps PDFs small.
 */
async function resizeLogo(asset: ImagePickerAsset): Promise<ImagePickerAsset> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > LOGO_MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: LOGO_MAX_SIDE } : { height: LOGO_MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.PNG });
  return {
    ...asset,
    uri: saved.uri,
    width: saved.width,
    height: saved.height,
    mimeType: 'image/png',
    fileName: 'logo.png',
    fileSize: undefined,
    file: undefined,
  };
}

/** What an uploaded image is for; the backend stores each in its own folder. */
export type ProfileImagePurpose = 'photo' | 'logo';

/**
 * Uploads a picked image straight to storage through a presigned URL and
 * returns the storage key to save on the profile (`profilePhoto` or `shopLogo`).
 */
export async function uploadProfileImage(
  asset: ImagePickerAsset,
  purpose: ProfileImagePurpose = 'photo',
): Promise<ServiceResponse<{ key: string }>> {
  // Check the original's type first, then (for logos) scale it down before the size check.
  if (!contentTypeOf(asset)) {
    return { success: false, data: null, message: 'profile.invalidImageType' };
  }
  if (purpose === 'logo') {
    try {
      asset = await resizeLogo(asset);
    } catch {
      return { success: false, data: null, message: 'profile.imageUploadFailed' };
    }
  }
  const contentType = contentTypeOf(asset);
  if (!contentType) {
    return { success: false, data: null, message: 'profile.invalidImageType' };
  }
  // The exact bytes that will be uploaded (after any resize): the backend signs this size
  // into the upload link, so storage refuses anything bigger or different.
  let body: Blob | null = null;
  let fileSize: number | null = null;
  try {
    if (Platform.OS === 'web') {
      body = asset.file ?? (await (await fetch(asset.uri)).blob());
      fileSize = body.size;
    } else {
      fileSize = new File(asset.uri).size;
    }
  } catch {
    fileSize = null;
  }
  if (!fileSize || fileSize <= 0) {
    return { success: false, data: null, message: 'profile.imageUploadFailed' };
  }
  if (fileSize > PROFILE_PHOTO_MAX_BYTES) {
    return { success: false, data: null, message: 'profile.imageTooLarge' };
  }

  try {
    const { data } = await apiClient.post<
      ServiceResponse<{ uploadUrl: string; key: string; contentType: string }>
    >(endpoints.users.photoUploadUrl, { contentType, fileSize, purpose });
    if (!data.success || !data.data) {
      return { success: false, data: null, message: data.message };
    }
    const { uploadUrl, key } = data.data;

    let status: number;
    if (Platform.OS === 'web' && body) {
      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body,
      });
      status = response.status;
    } else {
      const result = await new File(asset.uri).upload(uploadUrl, {
        httpMethod: 'PUT',
        mimeType: contentType,
        headers: { 'Content-Type': contentType },
      });
      status = result.status;
    }

    if (status < 200 || status >= 300) {
      return { success: false, data: null, message: 'profile.imageUploadFailed' };
    }
    return { success: true, data: { key }, message: 'profile.photoUploaded' };
  } catch (error) {
    return {
      success: false,
      data: null,
      message: getErrorMessage(error, 'profile.imageUploadFailed'),
    };
  }
}

/** Kept for existing callers: uploads a profile photo. */
export const uploadProfilePhoto = (asset: ImagePickerAsset) => uploadProfileImage(asset, 'photo');

/** Uploads a shop logo. */
export const uploadShopLogo = (asset: ImagePickerAsset) => uploadProfileImage(asset, 'logo');
