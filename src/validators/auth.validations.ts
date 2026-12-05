import type { TFunction } from 'i18next';
import * as Yup from 'yup';

import { normalizePhone, pinError, PIN_RE } from '@/utils/account';

/** Sign-in: format checks only. Weak-PIN rules apply when a PIN is chosen, not at sign-in. */
export const getLoginSchema = (t: TFunction) =>
  Yup.object({
    phone: Yup.string()
      .trim()
      .required(t('login.errors.phoneRequired', { ns: 'users' }))
      .test('phone', t('login.errors.invalidPhone', { ns: 'users' }), (value) => !!normalizePhone(value)),
    pin: Yup.string()
      .required(t('login.errors.pinRequired', { ns: 'users' }))
      .matches(PIN_RE, t('login.errors.invalidPin', { ns: 'users' })),
  });

/**
 * Change PIN (profile) and the forced "Set a new PIN" step. The new PIN follows
 * the shared PIN rules (`pinError`, checked against the owner's own number),
 * must differ from the current one, and must be confirmed.
 */
export const getChangePinSchema = (t: TFunction, phone?: string | null) =>
  Yup.object({
    currentPin: Yup.string().required(t('profile.changePin.errors.currentPinRequired', { ns: 'users' })),
    newPin: Yup.string()
      .required(t('login.errors.pinRequired', { ns: 'users' }))
      .test('pin', function validatePin(value) {
        const error = pinError(value, phone);
        return error ? this.createError({ message: t(error, { ns: 'users' }) }) : true;
      })
      .notOneOf([Yup.ref('currentPin')], t('profile.changePin.errors.sameAsCurrent', { ns: 'users' })),
    confirmPin: Yup.string()
      .required(t('profile.changePin.errors.confirmPinRequired', { ns: 'users' }))
      .oneOf([Yup.ref('newPin')], t('profile.changePin.errors.pinMismatch', { ns: 'users' })),
  });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Profile details: name required; email optional ('' removes it) but must be valid when given. */
export const getProfileSchema = (t: TFunction) =>
  Yup.object({
    name: Yup.string()
      .trim()
      .required(`${t('profile.name', { ns: 'users' })} ${t('isRequired', { ns: 'common' })}`),
    companyName: Yup.string().trim(),
    email: Yup.string()
      .trim()
      .max(254, t('profile.errors.invalidEmail', { ns: 'users' }))
      .test('email', t('profile.errors.invalidEmail', { ns: 'users' }), (value) => !value || EMAIL_RE.test(value)),
  });
