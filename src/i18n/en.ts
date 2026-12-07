const messages: Record<string, string> = {
  'login.messages.loginSuccess': 'Signed in successfully.',
  'login.messages.invalidCredentials': 'Invalid mobile number or PIN.',
  'login.messages.tooManyAttempts': 'Too many wrong attempts. Please try again in 15 minutes.',
  'login.messages.accountBlocked': 'Your account has been blocked. Please contact Zynstitch support.',
  'login.messages.accountSuspended': 'Your account has been suspended. Please contact Zynstitch support.',
  'login.messages.accessExpired':
    'Your Zynstitch access has expired. Please contact Zynstitch support to renew.',
  'login.messages.sessionEnded': 'Your session has ended. Please sign in again.',
  'login.messages.pinChangeRequired': 'Please set a new PIN to continue.',
  'login.messages.unexpectedError': 'Something went wrong. Please try again.',
  'login.errors.invalidPhone': 'Enter a mobile number like 03XXXXXXXXX.',
  'login.errors.invalidPin': 'PIN must be 6 to 8 digits.',
  'login.errors.weakPin': 'This PIN is too easy to guess.',
  'profile.updateSuccess': 'Profile updated successfully.',
  'profile.updateError': 'Failed to update profile.',
  'profile.errors.invalidEmail': 'Enter a valid email address.',
  'profile.errors.emailTaken': 'This email is already used by another account.',
  'profile.changePin.messages.success':
    'Your PIN has been changed. Other devices have been signed out.',
  'profile.changePin.messages.incorrectCurrentPin': 'Current PIN is incorrect.',
  'profile.changePin.messages.unexpectedError': 'Something went wrong. Please try again.',
  'profile.changePin.errors.sameAsCurrent': 'New PIN must be different from the current PIN.',
  'serviceMessages.fetchSuccess': 'Fetched successfully.',
  'serviceMessages.fetchFail': 'Failed to fetch data.',
  'serviceMessages.createSuccess': 'Created successfully.',
  'serviceMessages.updateSuccess': 'Updated successfully.',
  'serviceMessages.saveFail': 'Failed to save.',
  'serviceMessages.deleteSuccess': 'Deleted successfully.',
  'serviceMessages.deleteFail': 'Failed to delete.',
  'serviceMessages.notFound': 'Record not found.',
  'serviceMessages.exportJobCreated': 'Export job created.',
  'serviceMessages.exportJobCreateFail': 'Failed to create export job.',
};

export function t(key: string) {
  return messages[key] ?? key;
}
