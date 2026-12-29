# Stealth for Android

The Android package bundles the Vite app and connects to Firebase and the HTTPS notification and relay endpoint on cognitotext.vercel.app. Use Android 7 or newer with a current Android System WebView. The website still uses its own origin.

## Install and update

Install the signed `Stealth.apk` on a trusted phone. Open it and sign in to register the app's encryption key. Compare device fingerprints with your contacts. The app and a web browser have separate key stores. Keep the browser for earlier messages. Uninstalling the app or clearing its storage can permanently remove access to encrypted history.

The **Stealth APK** workflow runs on pushes to main and can also be started from GitHub Actions. Download the artifact from the successful run and extract it. Each artifact includes a SHA-256 checksum. Without signing secrets the workflow makes a test APK with application ID `app.rheteek.stealth.preview` and a temporary debug certificate. The preview is separate from the signed app and a later preview may require a reinstall. Use the signed release for conversations you need to keep.

For update-compatible releases set both of these repository Actions secrets. Keep a private backup in a separate secure location. Never commit the files.

- `ANDROID_KEYSTORE_BASE64` contains the base64-encoded PKCS12 signing keystore with alias `stealth`.
- `ANDROID_KEYSTORE_PASSWORD` contains its password. The key and keystore use the same password.

The workflow signs the release as `app.rheteek.stealth` and uses the run number as its version code. Keep the same signing identity and increase version codes for future updates. Protect main and review workflow changes before giving builds access to signing secrets.

## Notifications

Allow notifications when prompted. Local alerts require the app to remain running and connected. Closed-app push requires both of the following.

1. Register the release package `app.rheteek.stealth` in the existing Firebase project. Put the base64-encoded Android client file `google-services.json` in the GitHub Actions secret `ANDROID_GOOGLE_SERVICES_BASE64`. The release workflow enables registration on the next build.
2. Configure `FIREBASE_SERVICE_ACCOUNT_JSON` on Vercel for the same project and redeploy the server. Keep this server credential out of the APK, web build, and repository. The notification API must be able to read FCM tokens and send notifications.

Push previews omit message content. Opening the app loads the current chat and call state. Android can suspend the WebView in the background. This build has no native foreground call service.

## Build locally

Use Node 24, JDK 21, Android SDK platform 36 and build tools 35.0.0 and 36.0.0. Set ANDROID_HOME and JAVA_HOME. Run `npm ci`, `node --test`, then `npm run android:apk` on Linux or macOS. The preview is under `android/app/build/outputs/apk/debug/`. For an unsigned release run `npm run android:sync`, then `cd android && ./gradlew :app:assembleRelease`. For local push-enabled releases, supply the Android client file in android/app and set VITE_ANDROID_PUSH=true during sync.
