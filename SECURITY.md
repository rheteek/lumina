# Stealth web chat privacy

## Before sending

Open the updated app over HTTPS and sign in once on each browser you want to use. All participants need at least one registered browser. A failed key lookup blocks new messages. Older clients can still send plaintext, which the conversation marks separately.

Use the top-left menu to open **Settings → Privacy → Message encryption**. Compare each browser's fingerprint with the list in **Chat details → Verify device fingerprints** through a separate trusted channel. Check group members too. The first send trusts the directory returned by Firebase. Subsequent sends ask for confirmation when new browser keys or group members appear. Incoming signatures use the sender's public directory. A signature alone cannot establish someone's real identity.

## Devices and history

Each browser profile keeps its own non-exportable Web Crypto keys in IndexedDB. There is no cloud backup, key transfer or recovery. A new browser cannot open earlier messages. Clearing site data or losing the browser can permanently remove access. Signing out leaves the keys on that browser.

Settings lets you exclude other browsers from future sends. This leaves their verification keys available for history. Exclusion does not revoke Firebase sessions, remove earlier copies or prevent an account holder from registering again. Secure your account separately if a device is lost.

## Scope and limitations

- New text, attachments, voice notes, quotes, edits, polls, votes and reactions are signed with ES256 and encrypted with the jose library using general JWE, A256GCM and ECDH-ES+A256KW. The signed context includes the conversation, message, sender and content type. This design has no forward secrecy or independent security audit.
- Old messages and old previews retain their original format. Status posts, profiles, contact lists, group membership, call history, call signaling and reports are outside message encryption. Existing database rules allow access to public profile and username data, including email addresses. Profile visibility settings alone do not enforce database privacy.
- Firebase and hosting providers can observe network and routing metadata such as IP addresses, device key IDs, participants, sizes and timestamps. Calls may share network addresses with peers. Read receipts are optional. Local unread markers contain conversation IDs and timestamps.
- A compromised endpoint, modified web client, compromised directory at first use, or recipient who shares the plaintext can expose content. Use a trusted device. Treat this implementation as unaudited.

Run `node --test` to verify message handling and `npm run build` to check the web bundle.
