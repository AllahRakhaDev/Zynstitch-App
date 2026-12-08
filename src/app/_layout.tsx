import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Portal } from 'react-native-paper';

import '@/i18n.config';

import { useTranslation } from 'react-i18next';

import { LoadingScreen, OfflineScreen } from '@/components/shared/LoadingScreen';
import { SlipCaptureProvider } from '@/components/slips/SlipCaptureProvider';
import { AuthProvider, useSession } from '@/providers/AuthProvider';
import SnackbarProvider from '@/providers/SnackbarProvider';
import ThemeProvider from '@/providers/ThemeProvider';
import { workSansFonts } from '@/theme';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(workSansFonts);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* AuthProvider sits outside ThemeProvider (which holds Paper's Portal host), so
          anything drawn in a Portal (PDF page, full-screen forms) can read the session. */}
      <AuthProvider>
        <ThemeProvider>
          <SnackbarProvider>
            {/* Pop-ups (Paper Portals: record details, forms) are drawn in this host, inside the
                snackbar and slip providers, so their buttons can show toasts and make slips. */}
            <SlipCaptureProvider>
              <Portal.Host>
                <RootNavigator />
              </Portal.Host>
            </SlipCaptureProvider>
          </SnackbarProvider>
        </ThemeProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { session, isLoading, mustChangePin, signOutReason, offline, retrySession } = useSession();
  const { t } = useTranslation('common');

  if (isLoading) {
    return <LoadingScreen message={t('startingApp')} />;
  }
  // Couldn't reach the server at start-up: say so and offer Retry (not a sign-out).
  if (offline && !session) {
    return <OfflineScreen title={t('noConnection.title')} message={t('noConnection.message')} retryLabel={t('retry')} onRetry={retrySession} />;
  }

  const signedIn = !!session;
  // A user signed out by the backend (blocked, suspended, access expired) lands on
  // the login screen, which shows the reason; everyone else signed out sees welcome.
  const signedOutHref = signOutReason ? '/login' : '/welcome';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Redirecting signed-out users to "/" here looped forever, because "/" is the
          dashboard inside this same protected group. */}
      <Stack.Protected guard={signedIn && !mustChangePin} redirectTo={signedIn ? '/set-pin' : signedOutHref}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      {/* Support reset the PIN: nothing else is reachable until a new PIN is set. */}
      <Stack.Protected guard={signedIn && mustChangePin} redirectTo={signedIn ? '/' : signedOutHref}>
        <Stack.Screen name="set-pin" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo={mustChangePin ? '/set-pin' : '/'}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}
