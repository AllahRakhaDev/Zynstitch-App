import * as ImagePicker from 'expo-image-picker';
import { useFormik } from 'formik';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Button, Divider, HelperText, SegmentedButtons, Text, TextInput } from 'react-native-paper';

import { changePin, updateUserProfile, uploadProfilePhoto, uploadShopLogo } from '@/api';
import { AccessExpiryCard } from '@/components/shared/AccessExpiryCard';
import { BackArrowButton } from '@/components/shared/BackArrowButton';
import { PinField } from '@/components/shared/PinField';
import { ShopLogo } from '@/components/shared/ShopLogo';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/providers/AuthProvider';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { useThemeMode } from '@/providers/ThemeProvider';
import { formatPhone } from '@/utils/account';
import { getChangePinSchema, getProfileSchema } from '@/validators/auth.validations';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfileScreen() {
  const { t } = useTranslation(['users', 'common', 'sidebar']);
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useSession();
  const { showSuccess, showError } = useSnackbar();
  const { mode, setMode, language, setLanguage } = useThemeMode();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const profilePhotoUri =
    user?.profilePhotoUrl ??
    (user?.profilePhoto?.startsWith('http') ? user.profilePhoto : undefined);
  const translate = (message: string) => t(message, { defaultValue: message });

  const saveProfilePhoto = async (profilePhoto: string, successMessage: string) => {
    if (!user) return;
    const response = await updateUserProfile(user.id, { profilePhoto });
    if (!response.success || !response.data) {
      showError(translate(response.message));
      return;
    }
    updateUser(response.data);
    showSuccess(t(successMessage));
  };

  const pickProfilePhoto = async () => {
    if (photoBusy) return;
    // Opening the library needs no permission request, and on web the picker
    // must open directly from the button press, so nothing is awaited first.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]) return;

    setPhotoBusy(true);
    try {
      const upload = await uploadProfilePhoto(result.assets[0]);
      if (!upload.success || !upload.data) {
        showError(translate(upload.message));
        return;
      }
      await saveProfilePhoto(upload.data.key, 'profile.photoUploaded');
    } catch {
      showError(t('profile.imageUploadFailed'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const saveShopLogo = async (shopLogo: string, successMessage: string) => {
    if (!user) return;
    const response = await updateUserProfile(user.id, { shopLogo });
    if (!response.success || !response.data) {
      showError(translate(response.message));
      return;
    }
    // An outdated server accepts the request but ignores the logo; don't claim it was saved.
    if ((response.data.shopLogo ?? '') !== shopLogo) {
      showError(t('profile.logoNotSaved'));
      return;
    }
    updateUser(response.data);
    showSuccess(t(successMessage));
  };

  const pickShopLogo = async () => {
    if (logoBusy) return;
    // Free-form crop (logos are often wide); type and size are checked before upload.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]) return;

    setLogoBusy(true);
    try {
      const upload = await uploadShopLogo(result.assets[0]);
      if (!upload.success || !upload.data) {
        showError(translate(upload.message));
        return;
      }
      await saveShopLogo(upload.data.key, 'profile.logoUploaded');
    } catch {
      showError(t('profile.imageUploadFailed'));
    } finally {
      setLogoBusy(false);
    }
  };

  const removeShopLogo = async () => {
    setLogoBusy(true);
    try {
      await saveShopLogo('', 'profile.logoRemoved');
    } finally {
      setLogoBusy(false);
    }
  };

  const removeProfilePhoto = async () => {
    setPhotoBusy(true);
    try {
      await saveProfilePhoto('', 'profile.photoRemoved');
    } finally {
      setPhotoBusy(false);
    }
  };

  const profileForm = useFormik({
    enableReinitialize: true,
    initialValues: {
      name: user?.name ?? '',
      companyName: user?.companyName ?? '',
      email: user?.email ?? '',
    },
    validationSchema: getProfileSchema(t),
    onSubmit: async (values, helpers) => {
      try {
        if (!user) return;
        // Email is optional: '' removes it on the server.
        const response = await updateUserProfile(user.id, {
          name: values.name.trim(),
          companyName: values.companyName.trim(),
          email: values.email.trim(),
        });
        if (!response.success || !response.data) {
          showError(t(response.message, { defaultValue: response.message }));
          return;
        }
        updateUser(response.data);
        showSuccess(t(response.message, { defaultValue: response.message }));
      } catch {
        showError(t('profile.updateError'));
      } finally {
        helpers.setSubmitting(false);
      }
    },
  });

  const pinForm = useFormik({
    initialValues: { currentPin: '', newPin: '', confirmPin: '' },
    validationSchema: getChangePinSchema(t, user?.phone),
    onSubmit: async (values, helpers) => {
      try {
        const response = await changePin(values.currentPin, values.newPin);
        if (!response.success || !response.data) {
          showError(t(response.message, { defaultValue: response.message }));
          return;
        }
        // The backend issued a new session cookie for this device and signed out the others;
        // this device stays signed in.
        updateUser(response.data);
        showSuccess('profile.changePin.messages.success');
        helpers.resetForm();
      } catch {
        showError(t('profile.changePin.messages.unexpectedError'));
      } finally {
        helpers.setSubmitting(false);
      }
    },
  });

  const pinFieldError = (name: keyof typeof pinForm.values) =>
    pinForm.touched[name] && pinForm.errors[name] ? pinForm.errors[name] : undefined;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.two }]}
    >
      <View style={styles.pageTitle}>
        <BackArrowButton fallbackHref="/" />
        <Text variant="headlineSmall" style={styles.pageTitleText}>{t('sidebar:sidebarUserMenu.profile')}</Text>
      </View>
      <View style={[styles.accountCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        {profilePhotoUri ? (
          <Avatar.Image size={64} source={{ uri: profilePhotoUri }} />
        ) : (
          <Avatar.Text
            size={64}
            label={(user?.name ?? 'U').charAt(0).toUpperCase()}
            style={{ backgroundColor: colors.primary }}
          />
        )}
        <View style={styles.accountCopy}>
          <Text variant="titleMedium">{user?.name || t('common:user')}</Text>
          <Text variant="bodySmall" style={[styles.ltr, { color: colors.textSecondary }]}>
            {formatPhone(user?.phone)}
          </Text>
          {user?.email ? (
            <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
              {user.email}
            </Text>
          ) : null}
          <View style={styles.photoActions}>
            <Button
              mode="outlined"
              compact
              icon="camera-outline"
              onPress={() => void pickProfilePhoto()}
              loading={photoBusy}
              disabled={photoBusy}
            >
              {t('profile.changePhoto')}
            </Button>
            {user?.profilePhoto ? (
              <Button compact onPress={() => void removeProfilePhoto()} disabled={photoBusy}>
                {t('profile.removePhoto')}
              </Button>
            ) : null}
          </View>
        </View>
      </View>

      <AccessExpiryCard access={user?.access} />

      <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <Text variant="titleLarge">{t('profile.shopLogo')}</Text>
        <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>{t('profile.shopLogoHint')}</Text>
        <View style={styles.logoRow}>
          <ShopLogo size={88} style={[styles.logoPreview, { borderColor: colors.outline }]} />
          <View style={styles.logoActions}>
            <Button
              mode="contained"
              icon={user?.shopLogo ? 'image-edit-outline' : 'image-plus'}
              onPress={() => void pickShopLogo()}
              loading={logoBusy}
              disabled={logoBusy}
            >
              {user?.shopLogo ? t('profile.changeLogo') : t('profile.uploadLogo')}
            </Button>
            {user?.shopLogo ? (
              <Button mode="outlined" icon="delete-outline" onPress={() => void removeShopLogo()} disabled={logoBusy}>
                {t('profile.removeLogo')}
              </Button>
            ) : null}
          </View>
        </View>
        <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{t('profile.logoRules')}</Text>
      </View>

      <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <Text variant="titleLarge">{t('common:appearance')}</Text>
        <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
          {t('common:appearanceDescription')}
        </Text>
        <SegmentedButtons
          value={mode}
          onValueChange={(value) => setMode(value as 'light' | 'dark')}
          buttons={[
            { value: 'light', label: t('common:light'), icon: 'white-balance-sunny' },
            { value: 'dark', label: t('common:dark'), icon: 'moon-waning-crescent' },
          ]}
        />
        <Divider style={styles.divider} />
        <Text variant="titleMedium">{t('common:language')}</Text>
        <SegmentedButtons
          value={language}
          onValueChange={(value) => setLanguage(value as 'en' | 'ur')}
          buttons={[
            { value: 'en', label: 'English' },
            { value: 'ur', label: 'اردو' },
          ]}
        />
      </View>

      <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <Text variant="titleLarge">{t('profile.profileDetails')}</Text>
        <View>
          <TextInput
            mode="outlined"
            label={t('profile.mobileNumber')}
            value={formatPhone(user?.phone)}
            editable={false}
            disabled
            style={styles.ltr}
          />
          <HelperText type="info">{t('profile.mobileReadOnly')}</HelperText>
        </View>
        <View>
          <TextInput
            mode="outlined"
            label={t('profile.name')}
            value={profileForm.values.name}
            onChangeText={profileForm.handleChange('name')}
            onBlur={profileForm.handleBlur('name')}
            error={Boolean(profileForm.touched.name && profileForm.errors.name)}
          />
          {profileForm.touched.name && profileForm.errors.name ? (
            <HelperText type="error">{profileForm.errors.name}</HelperText>
          ) : null}
        </View>
        <TextInput
          mode="outlined"
          label={t('profile.company')}
          value={profileForm.values.companyName}
          onChangeText={profileForm.handleChange('companyName')}
        />
        <View>
          <TextInput
            mode="outlined"
            label={t('profile.email')}
            keyboardType="email-address"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            style={styles.ltr}
            value={profileForm.values.email}
            onChangeText={profileForm.handleChange('email')}
            onBlur={profileForm.handleBlur('email')}
            error={Boolean(profileForm.touched.email && profileForm.errors.email)}
          />
          {profileForm.touched.email && profileForm.errors.email ? (
            <HelperText type="error">{profileForm.errors.email}</HelperText>
          ) : null}
        </View>
        <Button
          mode="contained"
          onPress={() => profileForm.handleSubmit()}
          loading={profileForm.isSubmitting}
        >
          {t('profile.saveProfile')}
        </Button>
      </View>

      <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <Text variant="titleLarge">{t('profile.changePin.title')}</Text>
        {(['currentPin', 'newPin', 'confirmPin'] as const).map((name) => (
          <View key={name}>
            <PinField
              label={t(`profile.changePin.${name}`)}
              value={pinForm.values[name]}
              onChangeText={pinForm.handleChange(name)}
              onBlur={pinForm.handleBlur(name)}
              error={Boolean(pinFieldError(name))}
            />
            {pinFieldError(name) ? (
              <HelperText type="error">{pinFieldError(name)}</HelperText>
            ) : name === 'newPin' ? (
              <HelperText type="info">{t('profile.changePin.hint')}</HelperText>
            ) : null}
          </View>
        ))}
        <Button
          mode="contained"
          onPress={() => pinForm.handleSubmit()}
          loading={pinForm.isSubmitting}
          disabled={pinForm.isSubmitting}
        >
          {pinForm.isSubmitting ? t('profile.changePin.updating') : t('profile.changePin.submit')}
        </Button>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  logoPreview: { borderWidth: 1 },
  logoActions: { flex: 1, gap: Spacing.two },
  container: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  pageTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginBottom: Spacing.one,
  },
  pageTitleText: {
    fontWeight: '700',
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
    borderWidth: 1,
  },
  accountCopy: {
    flex: 1,
    gap: Spacing.one,
  },
  photoActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginTop: Spacing.one,
  },
  section: {
    padding: Spacing.three,
    gap: Spacing.two,
    borderRadius: 16,
    borderWidth: 1,
  },
  divider: {
    marginVertical: Spacing.two,
  },
  ltr: {
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});
