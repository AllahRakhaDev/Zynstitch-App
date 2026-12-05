import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { TextInput, type TextInputProps } from 'react-native-paper';

import { PIN_MAX } from '@/utils/account';

type Props = Omit<TextInputProps, 'secureTextEntry' | 'right' | 'keyboardType' | 'maxLength'>;

/**
 * Masked PIN input: numeric keypad, at most 8 digits, show/hide toggle, and
 * always left-to-right (also in Urdu).
 */
export function PinField({ style, onChangeText, ...props }: Props) {
  const { t } = useTranslation('users');
  const [visible, setVisible] = useState(false);

  return (
    <TextInput
      {...props}
      mode={props.mode ?? 'outlined'}
      secureTextEntry={!visible}
      keyboardType="number-pad"
      inputMode="numeric"
      maxLength={PIN_MAX}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
      onChangeText={(text) => onChangeText?.(text.replace(/\D/g, ''))}
      style={[styles.ltr, style]}
      right={
        <TextInput.Icon
          icon={visible ? 'eye-off' : 'eye'}
          accessibilityLabel={visible ? t('login.actions.hidePin') : t('login.actions.showPin')}
          onPress={() => setVisible((prev) => !prev)}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
});
