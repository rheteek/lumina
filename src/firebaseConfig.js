const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY            || "AIzaSyBzUaAuJ0_EG-fcKrCGXHMCFcx7vzUIjmw",
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN        || "lumina-chat-21207.firebaseapp.com",
  databaseURL:       import.meta.env.VITE_FIREBASE_DATABASE_URL       || "https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID         || "lumina-chat-21207",
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET     || "lumina-chat-21207.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID|| "1008255883121",
  appId:             import.meta.env.VITE_FIREBASE_APP_ID             || "1:1008255883121:web:b92e1601299f0f9319c8d0",
};

window.__FIREBASE_CONFIG__ = firebaseConfig;
export default firebaseConfig;
