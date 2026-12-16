import { router } from 'expo-router';
import { useFormik } from 'formik';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';

import { AuthScreen } from '@/components/auth/AuthScreen';
import { PinField } from '@/components/shared/PinField';
import { SupportContact } from '@/components/shared/SupportContact';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/providers/AuthProvider';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { accessDaysLeft, formatAccessDay, isAccessDeniedCode } from '@/utils/account';
import { getLoginSchema } from '@/validators/auth.validations';

export default function LoginScreen() {
  const { t } = useTranslation('users');
  const colors = useTheme();
  const { signIn, signOutReason } = useSession();
  const { showSuccess, showInfo } = useSnackbar();
  // Error from the last sign-in attempt (i18n key) and whether it is an account denial.
  const [loginError, setLoginError] = useState<{ message: string; denied: boolean } | null>(null);

  // A denial from this attempt wins; otherwise show why the backend ended the last session.
  const banner = loginError ?? (signOutReason ? { message: signOutReason, denied: true } : null);

  const formik = useFormik({
    initialValues: { phone: '', pin: '' },
    validationSchema: getLoginSchema(t),
    onSubmit: async (values, helpers) => {
      setLoginError(null);
      const result = await signIn(values);
      helpers.setSubmitting(false);
      if (!result.success) {
        setLoginError({
          message: result.message || 'login.messages.unexpectedError',
          denied: isAccessDeniedCode(result.code),
        });
        return;
      }
      // Support reset the PIN: the owner must choose a new one before anything else.
      if (result.mustChangePin) {
        router.replace('/set-pin');
        return;
      }
      const access = result.access;
      const daysLeft = access ? accessDaysLeft(access.validUntilDay) : null;
      if (access && daysLeft !== null && daysLeft <= 5) {
        const date = formatAccessDay(access.validUntilDay);
        const accessMessage = daysLeft < 0
          ? t('profile.access.overdue', { date })
          : daysLeft === 0
            ? t('profile.access.expiresToday', { date })
            : `${t(access.isTrial ? 'profile.access.trialUntil' : 'profile.access.validUntil', { date })} · ${daysLeft === 1 ? t('profile.access.dayLeft') : t('profile.access.daysLeft', { count: daysLeft })}`;
        showInfo(accessMessage);
      } else {
        showSuccess(result.message);
      }
      router.replace('/');
    },
  });

  return (
    <AuthScreen title={t('login.title')}>
      {banner ? (
        <View
          style={[styles.banner, { backgroundColor: colors.errorContainer, borderColor: colors.error }]}
          accessibilityRole="alert"
        >
          <Text variant="bodyMedium" style={{ color: colors.error }}>
            {t(banner.message, { defaultValue: t('login.messages.unexpectedError') })}
          </Text>
          {banner.denied ? <SupportContact compact /> : null}
        </View>
      ) : null}

      <View>
        <TextInput
          mode="outlined"
          label={t('login.fields.phone')}
          placeholder={t('login.placeholders.phone')}
          keyboardType="phone-pad"
          inputMode="tel"
          autoComplete="tel"
          textContentType="telephoneNumber"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={16}
          style={styles.ltr}
          value={formik.values.phone}
          onChangeText={formik.handleChange('phone')}
          onBlur={formik.handleBlur('phone')}
          error={formik.touched.phone && Boolean(formik.errors.phone)}
        />
        <HelperText type="error" visible={Boolean(formik.touched.phone && formik.errors.phone)}>
          {formik.errors.phone}
        </HelperText>
      </View>

      <View>
        <PinField
          label={t('login.fields.pin')}
          textContentType="password"
          value={formik.values.pin}
          onChangeText={formik.handleChange('pin')}
          onBlur={formik.handleBlur('pin')}
          onSubmitEditing={() => {
            // Enter while a sign-in is already running doesn't send a second one.
            if (!formik.isSubmitting) formik.handleSubmit();
          }}
          error={formik.touched.pin && Boolean(formik.errors.pin)}
        />
        <HelperText type="error" visible={Boolean(formik.touched.pin && formik.errors.pin)}>
          {formik.errors.pin}
        </HelperText>
      </View>

      <Button
        mode="contained"
        onPress={() => formik.handleSubmit()}
        loading={formik.isSubmitting}
        disabled={formik.isSubmitting}
        contentStyle={styles.submit}
      >
        {t('login.actions.submit')}
      </Button>

      <View style={styles.forgot}>
        <Text variant="bodySmall" style={{ color: colors.textSecondary, textAlign: 'center' }}>
          {t('login.messages.forgotPin')}
        </Text>
        <SupportContact compact />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  ltr: {
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  submit: {
    paddingVertical: 4,
  },
  forgot: {
    gap: Spacing.two,
    alignItems: 'center',
  },
});
