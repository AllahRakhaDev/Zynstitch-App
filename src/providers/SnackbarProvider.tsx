import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import i18n from '@/i18n.config';

type SnackKind = 'success' | 'error' | 'info';

interface SnackbarContextValue {
  showSuccess: (message: string) => void;
  showError: (message: string) => void;
  showInfo: (message: string) => void;
}

const SnackbarContext = createContext<SnackbarContextValue | undefined>(undefined);

export function useSnackbar() {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error('useSnackbar must be used within SnackbarProvider');
  }
  return context;
}

const DURATION = { success: 2500, info: 7000, error: 5000 } as const;
const COLORS = { success: '#2e7d32', info: '#37474f', error: '#b3261e' } as const;

/**
 * Toasts at the top of the screen, below the status bar: they never cover the
 * tab bar or the Save/Download buttons at the bottom, and everything outside
 * the toast stays tappable, so navigation is never blocked. Each toast mounts
 * a fresh Portal, so it also shows above full-screen pages (forms, details, PDF).
 */
export default function SnackbarProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; kind: SnackKind; visible: boolean } | null>(null);

  const show = useCallback((text: string, kind: SnackKind) => {
    const message = i18n.t(text, {
      ns: ['users', 'common', 'customers', 'orders', 'measurements', 'jobs'],
      defaultValue: text,
    });
    setToast((current) => ({ id: (current?.id ?? 0) + 1, message, kind, visible: true }));
  }, []);

  const hide = useCallback(() => {
    setToast((current) => (current ? { ...current, visible: false } : current));
  }, []);

  const value = useMemo<SnackbarContextValue>(
    () => ({
      showSuccess: (text) => show(text, 'success'),
      showError: (text) => show(text, 'error'),
      showInfo: (text) => show(text, 'info'),
    }),
    [show],
  );

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      {toast ? (
        <Portal key={toast.id}>
          <Snackbar
            visible={toast.visible}
            onDismiss={hide}
            duration={DURATION[toast.kind]}
            action={{
              label: i18n.t('common:close', { defaultValue: 'Close' }),
              onPress: hide,
              accessibilityLabel: i18n.t('common:close', { defaultValue: 'Close' }),
            }}
            wrapperStyle={[styles.wrapper, { top: insets.top + 8 }]}
            style={[styles.toast, { backgroundColor: COLORS[toast.kind] }]}
            theme={{ colors: { inverseOnSurface: '#ffffff', inverseSurface: COLORS[toast.kind] } }}
          >
            {toast.message}
          </Snackbar>
        </Portal>
      ) : null}
    </SnackbarContext.Provider>
  );
}

const styles = StyleSheet.create({
  // Paper anchors the snackbar to the bottom; move it to the top instead.
  // `bottom: 'auto'` (not undefined) so Paper's default `bottom: 0` doesn't stretch the wrapper.
  wrapper: { position: 'absolute', bottom: 'auto', left: 0, right: 0 },
  toast: { borderRadius: 12 },
});
