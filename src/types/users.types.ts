export interface LoginFormValues {
  /** Mobile number in any accepted form (03…, 923…, +92…); the backend normalises it. */
  phone: string;
  pin: string;
}

/**
 * What the owner sees about their Zynstitch access, computed by the backend in
 * Pakistan calendar days. The app only displays it; it never decides access.
 */
export interface UserAccess {
  validUntil: string;
  /** Pakistan calendar day `YYYY-MM-DD`; format this string, never shift it. */
  validUntilDay: string;
  isTrial: boolean;
  daysLeft: number;
  overdue: boolean;
}

export interface IUserProfile {
  id: string;
  name: string;
  companyName?: string;
  /** Sign-in identifier, `92XXXXXXXXXX`. Read-only for the owner. */
  phone: string;
  /** Optional; absent when not set. */
  email?: string;
  /** Storage key of the profile photo. */
  profilePhoto?: string;
  /** Short-lived signed URL for showing the photo. */
  profilePhotoUrl?: string;
  /** Storage key of the shop logo (shared with the website). */
  shopLogo?: string;
  /** Short-lived signed URL for showing the logo. */
  shopLogoUrl?: string;
  /** Set when support reset the PIN: the owner must choose a new one first. */
  mustChangePassword: boolean;
  access: UserAccess | null;
}

export interface UpdateProfilePayload {
  name?: string;
  companyName?: string;
  /** Optional email; '' removes it. */
  email?: string;
  profilePhoto?: string;
  /** Key from `uploadProfileImage(asset, 'logo')`, or '' to remove the logo. */
  shopLogo?: string;
}

export interface ChangePinFormValues {
  currentPin: string;
  newPin: string;
  confirmPin: string;
}

export interface AuthSession {
  user: IUserProfile;
}

export type LoginResponseData = IUserProfile;

/** 403 codes the backend sends when the account may no longer use the app. */
export type AccessDeniedCode = 'ACCOUNT_BLOCKED' | 'ACCOUNT_SUSPENDED' | 'ACCESS_EXPIRED';
