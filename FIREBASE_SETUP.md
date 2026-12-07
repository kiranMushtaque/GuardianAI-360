# GuardianAI 360 - Firebase Setup & Integration Guide

This guide explains how to connect GuardianAI 360 to Firebase for authentication, Firestore storage, and push notifications (FCM).

---

## 1. Create the Firebase Project

1. Go to the [Firebase Console](https://console.firebase.google.com) and create a project.
2. Add a **Web app** (the `</>` icon). Copy the config values; they become the `VITE_FIREBASE_*` variables below.
3. Enable **Authentication > Sign-in method > Email/Password**. (The app uses email/password sign-in only.)
4. Create a **Firestore Database**.
5. Enable **Cloud Messaging** (it is on by default for new projects).

---

## 2. Environment Variables

Client config (read at build time, so set them before building or deploying):

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_VAPID_KEY=...
```

### Web Push key (VAPID)
Firebase Console > Project settings > **Cloud Messaging** > **Web configuration** > generate a key pair under *Web Push certificates*. Use the public key as `VITE_FIREBASE_VAPID_KEY`.

### Service account key (server side)
The server sends push notifications with the Firebase Admin SDK.

1. Firebase Console > Project settings > **Service accounts** > **Generate new private key**. A JSON file downloads.
2. Convert it to base64 and store the result in `FIREBASE_SERVICE_ACCOUNT_KEY`.

   Use Node, which works the same on Windows (cmd), macOS and Linux. Use forward slashes in the path:
   ```bash
   node -e "console.log(require('fs').readFileSync('C:/path/to/serviceAccount.json').toString('base64'))"
   ```
   Copy the long line it prints and paste it as the value of `FIREBASE_SERVICE_ACCOUNT_KEY`.
3. **Never commit the JSON file or the base64 value.** Keep it outside the repository, or make sure its name matches a `.gitignore` rule (for example `*firebase-adminsdk*.json`).

---

## 3. Firestore Data Model

The main collections are:

```
users/{userId}                         profile and settings
users/{userId}/safezones/{zoneId}      geofenced safe zones
users/{userId}/contacts/{contactId}    emergency contacts
users/{userId}/incidents/{incidentId}  SOS incident records (incidentId is a unique random ID)
active_incidents/{userId}              the user's current active SOS, read by linked guardians
```

Typical fields (indicative; the TypeScript types in `src/types` are the source of truth):

- **users:** `id`, `name`, `phone`, `email`, `role`, `bloodType`, `medicalConditions`
- **safezones:** `id`, `name`, `address`, `lat`, `lng`, `radiusMeters`, `isActive`, `notifyOnEntry`, `notifyOnExit`
- **contacts:** `id`, `name`, `phone`, `relationship`, `priority`
- **incidents:** `id`, `timestamp`, `currentAddress`, `lat`, `lng`, `batteryLevel`, `status`, `timeline`

Family pairing and push-token data are handled by the server (`server.ts`) using the Admin SDK.

---

## 4. Security Rules

The rules live in **`firestore.rules`** in the project root. That file is the single source of truth, so this guide does not repeat it (a copy would go out of date). Review it before deploying.

Deploy the rules with the Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules
```

---

## 5. Authorized Domains

For sign-in to work on a deployed site, add its domain in Firebase Console > Authentication > Settings > **Authorized domains** (for example `your-app.onrender.com`). `localhost` is already allowed.

---

## 6. Push Notifications Checklist

- `VITE_FIREBASE_VAPID_KEY` is set and the app was rebuilt after setting it.
- `FIREBASE_SERVICE_ACCOUNT_KEY` is set on the server.
- `/firebase-messaging-sw.js` on your site returns JavaScript (open it in the browser to check).
- The guardian has allowed notifications in the browser and has a linked device.
- Push only reaches family members who use the app. Other contacts need the SMS or call fallback.