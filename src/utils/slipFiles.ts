import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { canSendDirect, sendImageDirect } from '../../modules/whatsapp-direct';
import { getWhatsAppUrl, normalizePhone } from '@/utils/whatsapp';

/** Why saving failed: the person refused photo access, or something else. */
export class SlipPermissionError extends Error {
  constructor() {
    super('Photo access was not allowed');
    this.name = 'SlipPermissionError';
  }
}

/**
 * Copies a captured slip into the app's cache `slips/` folder under its
 * readable name (shown in the gallery and WhatsApp). The Android WhatsApp
 * module may only share files from this folder.
 */
export async function storeSlip(capturedUri: string, fileName: string): Promise<string> {
  if (Platform.OS === 'web') return capturedUri;
  const folder = new Directory(Paths.cache, 'slips');
  if (!folder.exists) folder.create({ intermediates: true });
  const target = new File(folder, fileName);
  if (target.exists) target.delete();
  await new File(capturedUri).copy(target);
  return target.uri;
}

/** Browser: saves a data-URI image as a download. */
function downloadOnWeb(dataUri: string, fileName: string) {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = dataUri;
  link.download = fileName;
  link.click();
}

/** Saves the slip picture to the phone's photos (gallery). Web: downloads it. */
export async function saveSlipToPhotos(uri: string, fileName: string): Promise<void> {
  if (Platform.OS === 'web') {
    downloadOnWeb(uri, fileName);
    return;
  }
  // Write-only access: the app never reads the person's photos.
  const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) throw new SlipPermissionError();
  await MediaLibrary.saveToLibraryAsync(uri);
}

/** How the slip went out: straight into the chat, through the share sheet, or (web) downloaded + chat opened. */
export type WhatsAppResult = 'direct' | 'sheet' | 'chat';

/**
 * Sends the slip picture to the customer on WhatsApp.
 * - Android with WhatsApp installed (app build with the WhatsApp module): opens
 *   the customer's chat with the picture attached; the tailor taps Send.
 * - Otherwise (iOS, Expo Go): the share sheet with the picture.
 * - Web: downloads the picture and opens the customer's chat to attach it.
 */
export async function sendSlipOnWhatsApp(
  uri: string,
  fileName: string,
  phone: string,
  customerName: string,
  dialogTitle?: string,
): Promise<WhatsAppResult> {
  const number = normalizePhone(phone);
  if (Platform.OS === 'web') {
    downloadOnWeb(uri, fileName);
    const chat = getWhatsAppUrl(phone, customerName);
    if (chat) await Linking.openURL(chat);
    return 'chat';
  }
  if (number && canSendDirect()) {
    try {
      await sendImageDirect(uri, number);
      return 'direct';
    } catch (error) {
      console.warn('[slips] direct WhatsApp send failed, using the share sheet', error);
    }
  }
  await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle });
  return 'sheet';
}
