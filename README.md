# Cognito (React + Vite)

This project converts **Cognito** into a compiled, minified **React + Vite** application so that your UI markup and application logic are bundled into hashed assets (`dist/assets/index-[hash].js`) with source maps disabled (`sourcemap: false`), preventing visitors from copying your source code via **View Page Source**.

## Project Structure

- `index.html` — Minimal shell (`<div id="root"></div>`)
- `vite.config.js` — Production build config (`sourcemap: false`, minification & comment stripping)
- `src/main.jsx` — React 18 entry point
- `src/App.jsx` — Complete Cognito React component (Auth, 24h Status Feed & 15s WhatsApp-style Status Viewer, Friend Search, Two-Sided Chat Deletion, Real-time Messaging, Photos, Reactions, Profile, Admin)
- `src/index.css` — Upgraded Indigo-Violet & Obsidian theme with smooth UI transitions
- `src/firebaseConfig.js` — Firebase configuration (supports `VITE_FIREBASE_*` environment variables)
- `public/sw.js` & `public/logo.png` — Service worker for notifications and app icon
- `database.rules.json` — Firebase Realtime Database security rules
- `vercel.json` — Vercel Vite build & security header configuration

## How to Push from VS Code to GitHub & Host on Vercel

1. **Extract & Open in VS Code**:
   Unzip `cognito-react.zip` into your project folder and open that folder in **VS Code**.

2. **Test Locally (Optional)**:
   Open the VS Code terminal (`Ctrl + ~`) and run:
   ```bash
   npm install
   npm run dev
   ```

3. **Push to GitHub from VS Code**:
   ```bash
   git init
   git add .
   git commit -m "Convert Cognito to React + Vite with minified build"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
   *(If your folder is already connected to your GitHub repo, replace the Old files with the extracted files and run `git add . && git commit -m "Upgrade to React + Vite" && git push`.)*

4. **Deploy on Vercel**:
   - Go to your [Vercel Dashboard](https://vercel.com/dashboard) and import (or open) your GitHub repository.
   - Under **Settings → General → Build & Development Settings**, confirm:
     - **Framework Preset**: `Vite`
     - **Build Command**: `npm run build`
     - **Output Directory**: `dist`
   - Trigger a new deployment (or push a commit to `main`). Vercel will automatically install dependencies, compile and minify your React code, and serve the production bundle.

5. **Publish Firebase Database Rules**:
   - In the [Firebase Console](https://console.firebase.google.com/) → **Realtime Database → Rules**, paste the contents of `database.rules.json` and click **Publish**.
