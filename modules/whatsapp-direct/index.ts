import { Platform, requireOptionalNativeModule } from 'expo';

type WhatsAppDirectNative = {
  installedPackage(): string | null;
  sendImage(fileUrl: string, phone: string): Promise<string>;
};

/**
 * Android only, and only in builds that include this module (not Expo Go).
 * Elsewhere the app falls back to the share sheet.
 */
const native = Platform.OS === 'android' ? requireOptionalNativeModule<WhatsAppDirectNative>('WhatsAppDirect') : null;

/** True when an image can be sent straight into a customer's WhatsApp chat. */
export function canSendDirect(): boolean {
  try {
    return Boolean(native?.installedPackage());
  } catch {
    return false;
  }
}

/** Opens WhatsApp in the chat of `phone` (international digits) with the image attached. */
export async function sendImageDirect(fileUrl: string, phone: string): Promise<void> {
  if (!native) throw new Error('WhatsApp direct sending is not available in this build');
  await native.sendImage(fileUrl, phone);
}
