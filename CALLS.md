# Voice and video calls

Open the HTTPS app in Chrome on Android or in a desktop browser. Sign in with two different accounts and open a direct chat. Allow microphone access and, for video, camera access. Keep both clients open for incoming calls. The browser and operating system control audio routing and background playback.

## Deployment

- Deploy the Vite frontend and the existing Vercel function at `/api/notify`. For push notifications, set `FIREBASE_SERVICE_ACCOUNT_JSON` in the server environment for the same Firebase project as the client. The TURN endpoint verifies signed-in Firebase users using the project ID and public verification keys. Check that the Realtime Database rules allow participants to read and update their call and chat records.
- Configure a relay for mobile networks, firewalls and restrictive NATs. Set `TURN_URLS` to comma-separated TURN URLs and `TURN_SHARED_SECRET` to the secret configured on a TURN REST-compatible server. Include a TCP/TLS option such as `turns:relay.example.org:443?transport=tcp` if supported. Alternatively set `METERED_DOMAIN` and `METERED_API_KEY`.
- Keep secrets server-side. An authenticated GET to `/api/notify?action=turn` should return at least one turn: or turns: URL with credentials. Without a configured relay, only STUN is available. After changing server variables in Vercel, redeploy and open **Admin Panel → Test call relay**. This checks for a real relay allocation without using the microphone or camera. Access to the panel requires a boolean `true` at `admins/<Firebase UID>` in Realtime Database. The Vite dev server alone does not run the Vercel function.

## Verification

Run `npm ci`, `node --test` and `npm run build`. Test with one device on cellular and the other on Wi-Fi. Confirm two-way audio and video, mute, camera toggle, minimize and restore, then hang up. Check that declining or cancelling stops ringing and denying microphone permission produces an error without starting a call.
