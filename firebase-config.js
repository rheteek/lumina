/**
 * firebase-config.js — Lumina Chat
 * ─────────────────────────────────────────────────────────────
 * SECURITY NOTES:
 *
 * 1. ADD THIS FILE TO .gitignore  so it never gets committed to
 *    a public repository.
 *
 * 2. Firebase API keys are NOT secret by design — they only
 *    identify your project. The real protection is your
 *    Firebase Realtime Database Security Rules:
 *
 *    Recommended RTDB Rules (Firebase Console → RTDB → Rules):
 *    {
 *      "rules": {
 *        ".read":  "auth != null",
 *        ".write": "auth != null"
 *      }
 *    }
 *
 *    This ensures only authenticated (signed-in) users can
 *    read or write ANY data. Without Auth nobody can access
 *    your database even with the config in hand.
 *
 * 3. In Google Cloud Console → APIs & Services → Credentials,
 *    restrict the API key to:
 *    • Only your hosting domain(s)   (HTTP referrer restriction)
 *    • Only Firebase services        (API restriction)
 *
 * ─────────────────────────────────────────────────────────────
 */
 
window.__FIREBASE_CONFIG__ = {
  apiKey:            "AIzaSyBzUaAuJ0_EG-fcKrCGXHMCFcx7vzUIjmw",
  authDomain:        "lumina-chat-21207.firebaseapp.com",
  databaseURL:       "https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:         "lumina-chat-21207",
  storageBucket:     "lumina-chat-21207.firebasestorage.app",
  messagingSenderId: "1008255883121",
  appId:             "1:1008255883121:web:b92e1601299f0f9319c8d0",
};