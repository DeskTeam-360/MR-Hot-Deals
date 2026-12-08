import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from "firebase/functions";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";

// Values come from .env.local (see .env.example) / apphosting.yaml.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

type Fb = { app: FirebaseApp; auth: Auth; db: Firestore; storage: FirebaseStorage; functions: Functions };
let cached: Fb | null = null;

/** Lazily initialised Firebase. Only call from the browser (effects, handlers). */
export function fb(): Fb {
  if (cached) return cached;
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  cached = {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
    storage: getStorage(app),
    functions: getFunctions(app, process.env.NEXT_PUBLIC_FUNCTIONS_REGION ?? "us-central1"),
  };
  // Local testing only: NEXT_PUBLIC_USE_EMULATORS=1 (never set in production).
  if (process.env.NEXT_PUBLIC_USE_EMULATORS === "1") {
    connectAuthEmulator(cached.auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(cached.db, "127.0.0.1", 8080);
    connectFunctionsEmulator(cached.functions, "127.0.0.1", 5001);
    connectStorageEmulator(cached.storage, "127.0.0.1", 9199);
  }
  return cached;
}

/** Call a Cloud Function (callable) and return its data. */
export async function call<T = unknown>(name: string, data?: unknown): Promise<T> {
  const res = await httpsCallable(fb().functions, name)(data);
  return res.data as T;
}
