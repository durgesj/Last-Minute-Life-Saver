/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserStats } from "../types";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import firebaseConfigImport from "../../firebase-applet-config.json";

// Merge or override with environment variables for local/CI deployment safety
const env = (typeof import.meta !== "undefined" && (import.meta as any).env) || {};
const firebaseConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID || firebaseConfigImport.projectId,
  appId: env.VITE_FIREBASE_APP_ID || firebaseConfigImport.appId,
  apiKey: env.VITE_FIREBASE_API_KEY || firebaseConfigImport.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigImport.authDomain,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigImport.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigImport.messagingSenderId,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || firebaseConfigImport.measurementId,
  firestoreDatabaseId: env.VITE_FIREBASE_DATABASE_ID || (firebaseConfigImport as any).firestoreDatabaseId
};

// Check if using placeholder / default demo Firebase project
export const isUsingDefaultFirebaseConfig = (): boolean => {
  return !env.VITE_FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID === "refreshing-yew-dxhgq";
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || undefined);

export interface User {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  isGuest?: boolean;
}

// In-memory token cache for Google Workspace APIs
let cachedAccessToken: string | null = null;

// Mock user storage key
const USER_STORAGE_KEY = "fogg_ai_user";
const STATS_STORAGE_KEY = "fogg_ai_stats";

export const getStoredUser = (): User | null => {
  const stored = localStorage.getItem(USER_STORAGE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
};

export const getStoredStats = (): UserStats => {
  const stored = localStorage.getItem(STATS_STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      // Fall through to defaults on corrupted storage
    }
  }
  // Default stats for new user
  const defaults: UserStats = {
    focusCoins: 100,
    streak: 3,
    tasksCompletedCount: 5,
    lastCompletedDate: null,
  };
  localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(defaults));
  return defaults;
};

export const saveStoredStats = (stats: UserStats) => {
  localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
};

export const googleSignIn = async (options?: {
  requestTasksScopes?: boolean;
}): Promise<{ user: User; accessToken: string }> => {
  const provider = new GoogleAuthProvider();

  // Basic non-sensitive profile and email scopes (never trigger Google app verification)
  provider.addScope("https://www.googleapis.com/auth/userinfo.profile");
  provider.addScope("https://www.googleapis.com/auth/userinfo.email");

  // Only request sensitive Google Tasks scopes if explicitly needed
  if (options?.requestTasksScopes) {
    provider.addScope("https://www.googleapis.com/auth/tasks");
    provider.addScope("https://www.googleapis.com/auth/tasks.readonly");
  }

  provider.setCustomParameters({
    prompt: "select_account"
  });

  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken || "";

    if (token) {
      cachedAccessToken = token;
      localStorage.setItem("fogg_ai_google_access_token", token);
    }

    const mappedUser: User = {
      uid: result.user.uid,
      displayName: result.user.displayName,
      email: result.user.email,
      photoURL: result.user.photoURL,
      isGuest: false,
    };

    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(mappedUser));
    return { user: mappedUser, accessToken: token };
  } catch (error: any) {
    console.error("Firebase Google OAuth failed:", error);
    
    const errorCode = error?.code || "";
    const errorMessage = error?.message || "";
    
    if (
      errorCode === "auth/popup-closed-by-user" ||
      errorCode === "auth/cancelled-popup-request"
    ) {
      throw new Error("Sign-in popup was closed before completing authentication. Please try again.");
    } else if (errorCode === "auth/popup-blocked") {
      throw new Error(
        "Sign-in popup was blocked by your browser. Please allow popups for " +
        (typeof window !== "undefined" ? window.location.origin : "this site") +
        " and try again."
      );
    } else if (errorCode === "auth/operation-not-allowed") {
      throw new Error(
        "Google Sign-In is not enabled in your Firebase Console. Go to Firebase Console > Authentication > Sign-in method and enable Google provider."
      );
    } else if (errorCode === "auth/unauthorized-domain") {
      const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
      throw new Error(
        `Domain '${host}' is not authorized in Firebase. Add '${host}' to Firebase Console > Authentication > Settings > Authorized domains.`
      );
    } else if (
      errorCode === "auth/invalid-api-key" || 
      errorCode === "auth/api-key-not-valid"
    ) {
      throw new Error(
        "Invalid Firebase Web API Key. Please verify your VITE_FIREBASE_API_KEY setting in .env."
      );
    } else if (
      errorCode === "auth/access-denied" || 
      errorMessage.includes("access_denied") || 
      errorMessage.includes("permission_denied")
    ) {
      throw new Error("Google sign-in permission was denied.");
    } else if (
      errorCode === "auth/network-request-failed" || 
      errorMessage.includes("network")
    ) {
      throw new Error("Network connection error contacting Google Authentication servers. Please check your internet connection.");
    } else {
      throw new Error(errorMessage || "Unable to connect to Google.");
    }
  }
};

/**
 * Sync Firebase authenticated state with local storage
 */
export const subscribeToAuthChanges = (callback: (user: User | null) => void) => {
  return onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      const mappedUser: User = {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName,
        email: firebaseUser.email,
        photoURL: firebaseUser.photoURL,
        isGuest: false,
      };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(mappedUser));
      callback(mappedUser);
    } else {
      // Only clear if current stored user was a Firebase user (not guest)
      const current = getStoredUser();
      if (current && !current.isGuest) {
        localStorage.removeItem(USER_STORAGE_KEY);
        localStorage.removeItem("fogg_ai_google_access_token");
        cachedAccessToken = null;
        callback(null);
      }
    }
  });
};

export const guestSignIn = async (name: string): Promise<User> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const mockUser: User = {
        uid: `guest-${Math.random().toString(36).substr(2, 9)}`,
        displayName: name || "Fogg Executioner",
        email: null,
        photoURL: null,
        isGuest: true,
      };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(mockUser));
      resolve(mockUser);
    }, 400);
  });
};

export const logout = async () => {
  try {
    await signOut(auth);
  } catch (e) {
    console.error("Firebase signOut failed:", e);
  }
  localStorage.removeItem(USER_STORAGE_KEY);
  localStorage.removeItem("fogg_ai_google_access_token");
  cachedAccessToken = null;
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken || localStorage.getItem("fogg_ai_google_access_token");
};

/**
 * Executes a Firestore Promise with a strict timeout to prevent indefinite UI hangs
 * if Cloud Firestore is not yet provisioned in Firebase Console or network is stalled.
 */
export async function withFirestoreTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = 2000
): Promise<T> {
  let timer: any;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Firestore request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timer);
    return result;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}
