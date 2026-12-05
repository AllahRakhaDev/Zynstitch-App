/**
 * Brand palette mirrored from Tailor-Track MUI ThemeProvider.
 */

export const brandColors = {
  light: {
    primary: '#1565c0',
    primaryDark: '#0d47a1',
    primaryContainer: '#d0e4ff',
    onPrimaryContainer: '#001d36',
    secondary: '#009688',
    secondaryContainer: '#b2dfdb',
    onSecondaryContainer: '#00201c',
    background: '#f4f6f9',
    surface: '#ffffff',
    surfaceVariant: '#eef1f5',
    text: '#1b1f24',
    textSecondary: '#5b6470',
    outline: '#dde2e8',
    error: '#b3261e',
    errorContainer: '#fdecea',
    success: '#2e7d32',
    successContainer: '#e8f5e9',
    warning: '#b45309',
    warningContainer: '#fff3e0',
  },
  dark: {
    primary: '#90caf9',
    primaryDark: '#64b5f6',
    primaryContainer: '#0d47a1',
    onPrimaryContainer: '#d0e4ff',
    secondary: '#4db6ac',
    secondaryContainer: '#00695c',
    onSecondaryContainer: '#b2dfdb',
    background: '#121417',
    surface: '#1c1f24',
    surfaceVariant: '#262a30',
    text: '#f2f4f7',
    textSecondary: '#a9b1bb',
    outline: '#343a42',
    error: '#f2b8b5',
    errorContainer: '#4a1d1a',
    success: '#81c784',
    successContainer: '#1b3a1f',
    warning: '#ffb74d',
    warningContainer: '#3d2a0c',
  },
} as const;

export type ThemeMode = 'light' | 'dark';
