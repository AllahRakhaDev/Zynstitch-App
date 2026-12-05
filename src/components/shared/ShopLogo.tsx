import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/providers/AuthProvider';

/**
 * The shop's logo, or a scissors icon when no logo is set (or it fails to load).
 * The logo fills its rounded tile (cover: cropped, never stretched), same as the website.
 * Cached by storage key, so it keeps showing after the signed URL expires.
 */
export function ShopLogo({ size = 48, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const colors = useTheme();
  const { user } = useSession();
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const logoKey = user?.shopLogo;
  const showLogo = Boolean(user?.shopLogoUrl && logoKey && failedKey !== logoKey);

  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderRadius: size * 0.3, backgroundColor: showLogo ? '#ffffff' : colors.backgroundSelected },
        style,
      ]}
    >
      {showLogo ? (
        <Image
          source={{ uri: user!.shopLogoUrl!, cacheKey: logoKey }}
          cachePolicy="disk"
          contentFit="cover"
          style={styles.image}
          accessibilityLabel={user?.companyName || 'Shop logo'}
          onError={() => setFailedKey(logoKey ?? null)}
        />
      ) : (
        <MaterialCommunityIcons name="content-cut" size={size * 0.5} color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
