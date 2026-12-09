import { FirebaseError, getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type Auth,
} from 'firebase/auth';

export interface FirebaseConfigSummary {
  configured: boolean;
  missingKeys: string[];
  projectId: string;
  authDomain: string;
}

export interface FirebaseAuthSessionResult {
  idToken: string;
  uid: string;
  email: string;
  displayName: string;
}

function readEnvString(value: unknown): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || trimmed.startsWith('MY_') || trimmed.startsWith('YOUR_')) {
    return '';
  }
  return trimmed;
}

function getFirebaseOptions(): {
  options: FirebaseOptions;
  missingKeys: string[];
} {
  const apiKey = readEnvString(import.meta.env.VITE_FIREBASE_API_KEY);
  const authDomain = readEnvString(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);
  const projectId = readEnvString(import.meta.env.VITE_FIREBASE_PROJECT_ID);
  const storageBucket = readEnvString(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);
  const messagingSenderId = readEnvString(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const appId = readEnvString(import.meta.env.VITE_FIREBASE_APP_ID);

  const missingKeys: string[] = [];
  if (!apiKey) missingKeys.push('VITE_FIREBASE_API_KEY');
  if (!authDomain) missingKeys.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!projectId) missingKeys.push('VITE_FIREBASE_PROJECT_ID');
  if (!appId) missingKeys.push('VITE_FIREBASE_APP_ID');

  const options: FirebaseOptions = {
    apiKey,
    authDomain,
    projectId,
    appId,
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
  };

  return { options, missingKeys };
}

export function getFirebaseConfigSummary(): FirebaseConfigSummary {
  const { options, missingKeys } = getFirebaseOptions();
  return {
    configured: missingKeys.length === 0,
    missingKeys,
    projectId: options.projectId || '',
    authDomain: options.authDomain || '',
  };
}

function getFirebaseAuthInstance(): Auth {
  const { options, missingKeys } = getFirebaseOptions();
  if (missingKeys.length > 0) {
    throw new Error(
      `[auth/configuration-not-found] Firebase configuration is missing (${missingKeys.join(', ')}). Add your Firebase Web App credentials from Firebase Console -> Project Settings to your environment variables and redeploy.`,
    );
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(options);
  return getAuth(app);
}

export function formatFirebaseAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    const code = error.code || 'auth/unknown';
    const message = error.message || 'Firebase authentication error.';
    if (code === 'auth/unauthorized-domain' && typeof window !== 'undefined') {
      return `[${code}] ${message} (Add "${window.location.hostname}" to Firebase Console -> Authentication -> Settings -> Authorized domains.)`;
    }
    if (code === 'auth/operation-not-allowed') {
      return `[${code}] ${message} (Verify Email/Password sign-in is enabled in this Firebase project.)`;
    }
    return `[${code}] ${message}`;
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    const code = (error as { code: string }).code;
    const message =
      'message' in error && typeof (error as { message: unknown }).message === 'string'
        ? (error as { message: string }).message
        : 'Firebase authentication error.';
    return `[${code}] ${message}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return '[auth/unknown] Unexpected authentication error.';
}

export async function firebaseRegisterUser(
  name: string,
  email: string,
  password: string,
): Promise<FirebaseAuthSessionResult> {
  const auth = getFirebaseAuthInstance();
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    if (name.trim()) {
      await updateProfile(credential.user, { displayName: name.trim() });
    }
    const idToken = await credential.user.getIdToken(true);
    return {
      idToken,
      uid: credential.user.uid,
      email: credential.user.email || email,
      displayName: credential.user.displayName || name.trim(),
    };
  } catch (error) {
    console.error('[Firebase Auth] Registration failed:', error);
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function firebaseLoginUser(
  email: string,
  password: string,
): Promise<FirebaseAuthSessionResult> {
  const auth = getFirebaseAuthInstance();
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const idToken = await credential.user.getIdToken(true);
    return {
      idToken,
      uid: credential.user.uid,
      email: credential.user.email || email,
      displayName: credential.user.displayName || '',
    };
  } catch (error) {
    console.error('[Firebase Auth] Login failed:', error);
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function firebaseSendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuthInstance();
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    console.error('[Firebase Auth] Password reset failed:', error);
    throw new Error(formatFirebaseAuthError(error));
  }
}

export function hasActiveFirebaseSession(): boolean {
  if (getApps().length === 0) return false;
  return Boolean(getAuth(getApp()).currentUser);
}

export async function firebaseUpdateAccountCredentials(payload: {
  name: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<void> {
  if (getApps().length === 0) {
    throw new Error(
      '[auth/no-current-user] No active Firebase session found. Please sign in again.',
    );
  }
  const auth = getAuth(getApp());
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error(
      '[auth/no-current-user] No active Firebase session found. Please sign in again.',
    );
  }

  try {
    if (payload.name.trim() && payload.name.trim() !== (currentUser.displayName || '')) {
      await updateProfile(currentUser, { displayName: payload.name.trim() });
    }

    if (payload.newPassword) {
      if (!currentUser.email || !payload.currentPassword) {
        throw new Error('Current password is required to change your password.');
      }
      const cred = EmailAuthProvider.credential(currentUser.email, payload.currentPassword);
      await reauthenticateWithCredential(currentUser, cred);
      await updatePassword(currentUser, payload.newPassword);
    }
  } catch (error) {
    console.error('[Firebase Auth] Profile/password update failed:', error);
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function firebaseSignOut(): Promise<void> {
  if (getApps().length === 0) return;
  try {
    await signOut(getAuth(getApp()));
  } catch (error) {
    console.error('[Firebase Auth] Sign-out failed:', error);
  }
}
