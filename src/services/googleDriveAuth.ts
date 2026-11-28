import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

/**
 * Full set of Google Drive OAuth scopes configured via set_up_oauth.
 * Kept strictly synchronized with the OAuth client configuration.
 */
export const DRIVE_OAUTH_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
];

export interface DriveAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface DriveAuthState {
  ready: boolean;
  user: DriveAuthUser | null;
  hasAccessToken: boolean;
}

// Strictly in-memory OAuth access token cache (NEVER persisted to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let authInstance: Auth | null = null;
let authReady = false;
let currentUser: DriveAuthUser | null = null;
let initSubscribed = false;

const listeners = new Set<(state: DriveAuthState) => void>();

function notifyListeners(): void {
  const snapshot = getDriveAuthState();
  listeners.forEach((fn) => fn(snapshot));
}

function mapUser(u: User | null): DriveAuthUser | null {
  if (!u) return null;
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    photoURL: u.photoURL,
  };
}

function getFirebaseAuth(): Auth {
  if (authInstance) return authInstance;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  return authInstance;
}

export function initDriveAuth(): void {
  if (initSubscribed) return;
  initSubscribed = true;
  const auth = getFirebaseAuth();
  onAuthStateChanged(auth, (user) => {
    authReady = true;
    currentUser = mapUser(user);
    if (!user) {
      cachedAccessToken = null;
    }
    notifyListeners();
  });
}

export function getDriveAuthState(): DriveAuthState {
  return {
    ready: authReady,
    user: currentUser,
    hasAccessToken: Boolean(cachedAccessToken),
  };
}

export function subscribeDriveAuth(listener: (state: DriveAuthState) => void): () => void {
  initDriveAuth();
  listeners.add(listener);
  listener(getDriveAuthState());
  return () => {
    listeners.delete(listener);
  };
}

export function getCachedDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearCachedDriveAccessToken(): void {
  cachedAccessToken = null;
  notifyListeners();
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_OAUTH_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    include_granted_scopes: 'true',
  });
  return provider;
}

/**
 * Interactive Google Sign-In via Firebase popup.
 * Must be invoked directly from a user click event so popup blockers allow it.
 */
export async function signInWithGoogleDrive(): Promise<{
  user: DriveAuthUser;
  accessToken: string;
}> {
  initDriveAuth();
  const auth = getFirebaseAuth();
  const provider = buildGoogleProvider();

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken ?? null;

  if (!accessToken) {
    throw new Error(
      'Nie udało się uzyskać tokenu dostępu do Dysku Google. Spróbuj ponownie i zaakceptuj uprawnienia Dysku.'
    );
  }

  cachedAccessToken = accessToken;
  currentUser = mapUser(result.user);
  authReady = true;
  notifyListeners();

  return {
    user: currentUser!,
    accessToken,
  };
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  const auth = getFirebaseAuth();
  await signOut(auth);
  currentUser = null;
  notifyListeners();
}
