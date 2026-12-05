import { useFormik } from 'formik';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Text, TextInput } from 'react-native-paper';
import * as Yup from 'yup';

import { sendSupportEmail } from '@/api';
import { SupportContact } from '@/components/shared/SupportContact';
import { env } from '@/config/env';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSnackbar } from '@/providers/SnackbarProvider';

interface ContactFormValues {
  name: string;
  email: string;
  phone: string;
  message: string;
}

/** Same limits as the website's contact form and the backend's POST /support. */
const PHONE_RE = /^[+\d\s-]{7,20}$/;

export function HomeContact() {
  const colors = useTheme();
  const { t } = useTranslation('home');
  const { showSuccess, showError } = useSnackbar();
  /** When the form was shown; the backend ignores submissions made within a few seconds. */
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const validationSchema = useMemo(
    () =>
      Yup.object({
        name: Yup.string()
          .trim()
          .min(3, t('contact.validation.nameMin'))
          .max(120, t('contact.validation.nameMax'))
          .required(t('contact.validation.nameRequired')),
        email: Yup.string()
          .trim()
          .max(254, t('contact.validation.emailInvalid'))
          .email(t('contact.validation.emailInvalid'))
          .required(t('contact.validation.emailRequired')),
        phone: Yup.string()
          .trim()
          .test('phone', t('contact.validation.phoneInvalid'), (value) => !value || PHONE_RE.test(value)),
        message: Yup.string()
          .trim()
          .min(10, t('contact.validation.messageMin'))
          .max(5000, t('contact.validation.messageMax'))
          .required(t('contact.validation.messageRequired')),
      }),
    // `t` changes with the language, so the messages are rebuilt then.
    [t],
  );

  const formik = useFormik<ContactFormValues>({
    initialValues: { name: '', email: '', phone: '', message: '' },
    validationSchema,
    onSubmit: async (values, helpers) => {
      const phone = values.phone.trim();
      const result = await sendSupportEmail({
        name: values.name.trim(),
        email: values.email.trim(),
        message: values.message.trim(),
        ...(phone ? { phone } : {}),
        startedAt: startedAt.current,
      });
      helpers.setSubmitting(false);
      if (result === 'sent') {
        helpers.resetForm();
        showSuccess(t('contact.success'));
        return;
      }
      showError(t(`contact.errors.${result}`));
    },
  });

  const fieldError = (name: keyof ContactFormValues) =>
    formik.touched[name] && formik.errors[name] ? formik.errors[name] : null;

  return (
    <View style={styles.section}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
        <Text variant="headlineSmall" style={styles.title}>
          {t('contact.title')}
        </Text>
        <Text variant="bodyMedium" style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t('contact.subtitle')}
        </Text>

        <TextInput
          mode="outlined"
          label={t('contact.fields.name')}
          placeholder={t('contact.fields.namePlaceholder')}
          autoComplete="name"
          value={formik.values.name}
          onChangeText={formik.handleChange('name')}
          onBlur={formik.handleBlur('name')}
          error={Boolean(fieldError('name'))}
        />
        {fieldError('name') ? <Text style={styles.error}>{fieldError('name')}</Text> : null}

        <TextInput
          mode="outlined"
          label={t('contact.fields.email')}
          placeholder={t('contact.fields.emailPlaceholder')}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={formik.values.email}
          onChangeText={formik.handleChange('email')}
          onBlur={formik.handleBlur('email')}
          error={Boolean(fieldError('email'))}
        />
        {fieldError('email') ? <Text style={styles.error}>{fieldError('email')}</Text> : null}

        <TextInput
          mode="outlined"
          label={t('contact.fields.phone')}
          placeholder={t('contact.fields.phonePlaceholder')}
          autoComplete="tel"
          keyboardType="phone-pad"
          value={formik.values.phone}
          onChangeText={formik.handleChange('phone')}
          onBlur={formik.handleBlur('phone')}
          error={Boolean(fieldError('phone'))}
        />
        {fieldError('phone') ? <Text style={styles.error}>{fieldError('phone')}</Text> : null}

        <TextInput
          mode="outlined"
          label={t('contact.fields.message')}
          placeholder={t('contact.fields.messagePlaceholder')}
          multiline
          numberOfLines={5}
          value={formik.values.message}
          onChangeText={formik.handleChange('message')}
          onBlur={formik.handleBlur('message')}
          error={Boolean(fieldError('message'))}
          style={styles.message}
        />
        {fieldError('message') ? <Text style={styles.error}>{fieldError('message')}</Text> : null}

        <Button
          mode="contained"
          onPress={() => formik.handleSubmit()}
          loading={formik.isSubmitting}
          disabled={formik.isSubmitting}
          style={styles.submit}
        >
          {t('contact.submit')}
        </Button>

        {env.supportPhone ? (
          <View style={[styles.whatsApp, { borderTopColor: colors.outline }]}>
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
              {t('contact.orWhatsApp')}
            </Text>
            <SupportContact compact />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: Spacing.two,
    lineHeight: 22,
  },
  message: {
    minHeight: 120,
  },
  error: {
    color: '#b3261e',
    fontSize: 12,
    marginTop: -4,
  },
  submit: {
    marginTop: Spacing.two,
    alignSelf: 'flex-start',
  },
  whatsApp: {
    marginTop: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: 1,
    gap: Spacing.two,
  },
});
