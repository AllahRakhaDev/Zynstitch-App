import { router } from 'expo-router';
import { useFormik } from 'formik';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text } from 'react-native-paper';

import { changePin } from '@/api';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { PinField } from '@/components/shared/PinField';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/providers/AuthProvider';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { formatPhone } from '@/utils/account';
import { getChangePinSchema } from '@/validators/auth.validations';

/**
 * Forced first step after support reset the PIN (`mustChangePassword`). The
 * root layout only allows this screen until the backend clears the flag.
 */
export default function SetPinScreen() {
  const { t } = useTranslation('users');
  const colors = useTheme();
  const { user, updateUser, signOut } = useSession();
  const { showSuccess } = useSnackbar();
  const [serverError, setServerError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const formik = useFormik({
    initialValues: { currentPin: '', newPin: '', confirmPin: '' },
    validationSchema: getChangePinSchema(t, user?.phone),
    onSubmit: async (values, helpers) => {
      setServerError(null);
      try {
        const response = await changePin(values.currentPin, values.newPin);
        if (!response.success || !response.data) {
          setServerError(response.message || 'profile.changePin.messages.unexpectedError');
          return;
        }
        showSuccess(response.message);
        // The backend cleared the flag and issued a new session cookie for this device.
        updateUser(response.data);
        router.replace('/');
      } finally {
        helpers.setSubmitting(false);
      }
    },
  });

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const fieldError = (name: keyof typeof formik.values) =>
    formik.touched[name] && formik.errors[name] ? formik.errors[name] : undefined;

  return (
    <AuthScreen title={t('setPin.title')} description={t('setPin.description')}>
      {user?.phone ? (
        <Text variant="bodyMedium" style={[styles.phone, { color: colors.textSecondary }]}>
          {formatPhone(user.phone)}
        </Text>
      ) : null}

      {serverError ? (
        <Text
          variant="bodyMedium"
          style={[styles.banner, { color: colors.error, backgroundColor: colors.errorContainer }]}
          accessibilityRole="alert"
        >
          {t(serverError, { defaultValue: t('login.messages.unexpectedError') })}
        </Text>
      ) : null}

      {(['currentPin', 'newPin', 'confirmPin'] as const).map((name) => (
        <View key={name}>
          <PinField
            label={t(`profile.changePin.${name}`)}
            value={formik.values[name]}
            onChangeText={formik.handleChange(name)}
            onBlur={formik.handleBlur(name)}
            error={Boolean(fieldError(name))}
          />
          <HelperText type={fieldError(name) ? 'error' : 'info'} visible={Boolean(fieldError(name)) || name === 'newPin'}>
            {fieldError(name) ?? (name === 'newPin' ? t('profile.changePin.hint') : '')}
          </HelperText>
        </View>
      ))}

      <Button
        mode="contained"
        onPress={() => formik.handleSubmit()}
        loading={formik.isSubmitting}
        disabled={formik.isSubmitting || signingOut}
      >
        {formik.isSubmitting ? t('profile.changePin.updating') : t('profile.changePin.submit')}
      </Button>
      <Button mode="text" icon="logout" onPress={() => void onSignOut()} disabled={formik.isSubmitting || signingOut}>
        {t('setPin.signOut')}
      </Button>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  phone: {
    textAlign: 'center',
    writingDirection: 'ltr',
  },
  banner: {
    borderRadius: 12,
    padding: Spacing.three,
  },
});
