import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/database';

const GA_MEASUREMENT_ID = "G-X40VLSVKGK";

export const FIREBASE_CONFIG = {
  apiKey:            "AIzaSyBzUaAuJ0_EG-fcKrCGXHMCFcx7vzUIjmw",
  authDomain:        "lumina-chat-21207.firebaseapp.com",
  databaseURL:       "https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:         "lumina-chat-21207",
  storageBucket:     "lumina-chat-21207.firebasestorage.app",
  messagingSenderId: "1008255883121",
  appId:             "1:1008255883121:web:b92e1601299f0f9319c8d0",
  measurementId:     GA_MEASUREMENT_ID,
};

if (typeof window !== 'undefined') {
  window.__FIREBASE_CONFIG__ = FIREBASE_CONFIG;
  if (!window.firebase) {
    window.firebase = firebase;
  }
}

let initPromise = null;

export function ensureFirebaseLoaded() {
  if (initPromise) return initPromise;

  initPromise = Promise.resolve().then(() => {
    const fb = (typeof window !== 'undefined' && window.firebase) || firebase;
    if (fb && (!fb.apps || !fb.apps.length)) {
      fb.initializeApp(FIREBASE_CONFIG);
    }
    if (typeof window !== 'undefined') {
      window.firebase = fb;
    }
    return fb;
  });

  return initPromise;
}

export default ensureFirebaseLoaded;
