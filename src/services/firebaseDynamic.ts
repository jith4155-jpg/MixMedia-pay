import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import type { FirebaseConfigBox } from '../types';

let activeApp: FirebaseApp | null = null;
let activeAuth: Auth | null = null;
let activeDb: Firestore | null = null;

export function hasValidFirebaseFields(cfg: FirebaseConfigBox): boolean {
  return Boolean(cfg.apiKey?.trim() && cfg.projectId?.trim() && cfg.appId?.trim());
}

export async function initDynamicFirebase(cfg: FirebaseConfigBox): Promise<{
  ok: boolean;
  message: string;
  app?: FirebaseApp;
  auth?: Auth;
  db?: Firestore;
}> {
  if (!hasValidFirebaseFields(cfg)) {
    return {
      ok: false,
      message: 'Please fill in at least apiKey, projectId, and appId to connect Firebase.',
    };
  }

  try {
    const existing = getApps().find((a) => a.name === 'mixmeda-custom');
    if (existing) {
      await deleteApp(existing);
    }

    const app = initializeApp(
      {
        apiKey: cfg.apiKey.trim(),
        authDomain: cfg.authDomain?.trim() || `${cfg.projectId.trim()}.firebaseapp.com`,
        projectId: cfg.projectId.trim(),
        storageBucket: cfg.storageBucket?.trim() || `${cfg.projectId.trim()}.firebasestorage.app`,
        messagingSenderId: cfg.messagingSenderId?.trim() || undefined,
        appId: cfg.appId.trim(),
        measurementId: cfg.measurementId?.trim() || undefined,
        databaseURL: cfg.databaseURL?.trim() || undefined,
      },
      'mixmeda-custom'
    );

    const auth = getAuth(app);
    const db = getFirestore(app);
    activeApp = app;
    activeAuth = auth;
    activeDb = db;

    return {
      ok: true,
      message: `Connected to Firebase project "${cfg.projectId.trim()}"`,
      app,
      auth,
      db,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to initialize Firebase SDK',
    };
  }
}

export async function testFirebaseConnection(cfg: FirebaseConfigBox): Promise<{
  ok: boolean;
  message: string;
}> {
  const initRes = await initDynamicFirebase(cfg);
  if (!initRes.ok || !initRes.db) {
    return { ok: false, message: initRes.message };
  }
  try {
    await getDocFromServer(doc(initRes.db, '_mixmeda_health', 'ping'));
    return {
      ok: true,
      message: `Firebase Auth & Firestore reachable for "${cfg.projectId.trim()}"`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Permission denied means Firestore actually responded over the network!
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('missing or insufficient')) {
      return {
        ok: true,
        message: `Connected to Firestore "${cfg.projectId.trim()}" (security rules active).`,
      };
    }
    return {
      ok: false,
      message: `Firebase check notice: ${msg}`,
    };
  }
}

export function getActiveFirebase(): {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
} {
  return { app: activeApp, auth: activeAuth, db: activeDb };
}

export async function firebaseGoogleSignIn(): Promise<{
  email: string;
  displayName: string;
  avatarUrl: string;
}> {
  if (!activeAuth) {
    throw new Error('Firebase Auth is not initialized.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(activeAuth, provider);
    return {
      email: result.user.email || `${result.user.uid}@mixmeda.app`,
      displayName: result.user.displayName || 'MixMeda Creator',
      avatarUrl: result.user.photoURL || '',
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(activeAuth, provider);
      throw new Error('Redirecting to your phone Google account...');
    }
    throw err;
  }
}

export async function checkFirebaseGoogleRedirect(): Promise<{
  email: string;
  displayName: string;
  avatarUrl: string;
} | null> {
  if (!activeAuth) return null;
  try {
    const result = await getRedirectResult(activeAuth);
    if (!result?.user) return null;
    return {
      email: result.user.email || `${result.user.uid}@mixmeda.app`,
      displayName: result.user.displayName || 'MixMeda Creator',
      avatarUrl: result.user.photoURL || '',
    };
  } catch {
    return null;
  }
}

export async function googleClientIdSignIn(clientId: string): Promise<{
  email: string;
  displayName: string;
  avatarUrl: string;
}> {
  const cleanId = clientId.trim();
  if (!cleanId) {
    throw new Error('Google Web Client ID is not configured in Admin Panel.');
  }

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing && (window as unknown as { google?: unknown }).google) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In SDK'));
    document.head.appendChild(script);
  });

  type GisWindow = {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  };

  const gis = (window as unknown as GisWindow).google?.accounts?.oauth2;
  if (!gis) {
    throw new Error('Google OAuth client unavailable.');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    const tokenClient = gis.initTokenClient({
      client_id: cleanId,
      scope: 'openid email profile',
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google sign-in was cancelled.'));
        } else {
          resolve(resp.access_token);
        }
      },
    });
    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!userRes.ok) {
    throw new Error('Failed to read Google profile info.');
  }
  const profile = (await userRes.json()) as {
    email?: string;
    name?: string;
    picture?: string;
  };
  return {
    email: profile.email || `google_${Date.now()}@gmail.com`,
    displayName: profile.name || 'Google Creator',
    avatarUrl: profile.picture || '',
  };
}

export async function firebaseEmailAuth(
  email: string,
  password: string,
  isRegister: boolean
): Promise<{ email: string; displayName: string }> {
  if (!activeAuth) {
    throw new Error('Firebase Auth is not initialized.');
  }
  const cred = isRegister
    ? await createUserWithEmailAndPassword(activeAuth, email, password)
    : await signInWithEmailAndPassword(activeAuth, email, password);

  return {
    email: cred.user.email || email,
    displayName: cred.user.displayName || email.split('@')[0],
  };
}

export function parseFirebaseSnippet(raw: string): Partial<FirebaseConfigBox> | null {
  const keys = [
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
    'measurementId',
    'databaseURL',
  ] as const;

  const extracted: Record<string, string> = {};
  let foundAny = false;
  for (const key of keys) {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = raw.match(regex);
    if (match?.[1]) {
      extracted[key] = match[1];
      foundAny = true;
    }
  }
  return foundAny ? (extracted as Partial<FirebaseConfigBox>) : null;
}
