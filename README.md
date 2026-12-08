# GuardianAI 360

## 1. What GuardianAI 360 Is
GuardianAI 360 is a web-based personal safety and emergency response application built with React, TypeScript, and Express. It provides real-time location tracking, SOS alerts with countdowns and audio sirens, secure guardian pairing via codes, a sudden-speed "Are you OK?" check, and AI-powered safety risk assessments. It is designed for personal and family safety (women, parents and children) and supports English and Urdu.

GuardianAI 360 is a safety aid. It does not replace emergency services; in a real emergency, call your local emergency number.

## 2. Features That Really Exist Now
- **Authentication**: User login and signup, with roles (Woman, Parent, Child).
- **SOS Emergency**: SOS trigger by press and hold with a selectable duration (1, 3 or 5 seconds, default 3) or by Instant Panic, from the SOS screen and Settings. Includes an optional shake gesture (the triple volume-button shortcut is unavailable in the web app), stealth mode, and a loud audio siren with screen strobe (both disabled in silent SOS mode).
- **Voice-activated SOS**: Optional, off by default. Say a customizable codeword (default: "help me guardian") to trigger SOS. Available only in browsers that support speech recognition, and only while the app is open with microphone permission granted.
- **Check-In Safety Timer**: Choose 30, 60 or 120 minutes. If you do not confirm in time, a confirmation dialog appears and an SOS is dispatched if there is still no response.
- **Sudden Speed Alert**: Optional, off by default. If GPS speed suddenly jumps from walking pace (under 7 km/h) to vehicle speed (over 25 km/h), the app asks "Are you OK?" for 30 seconds. If you do not answer, your linked guardians receive a high-urgency push notification with your location (this is a notification, not a full SOS). The same speed jump also raises the AI risk score.
- **Guardian Pairing**: Secure pairing by code (GA360 codes with a 5-minute security lock after repeated wrong attempts).
- **Live Monitoring**: Real-time location on a map (Leaflet), speed, address lookup, device battery and network status for yourself or a linked member.
- **Safe Zones and Geofence Alerts**: Entry and exit alerts for designated safe zones, sent as quiet (non-SOS) notifications.
- **Push Alerts**: Push notifications and alerts sent to linked guardians on several devices, with call and live-track actions on the alert card.
- **Offline SOS Queue**: Stores SOS requests locally when offline and transmits them when the internet connection is restored. An offline indicator is shown in the header.
- **SMS Fallback and Hotlines**: An SMS fallback that opens your phone's SMS app with the emergency message and location (you must press Send yourself), plus one-tap hotlines (Police 15, Rescue 1122, Women Safety 1099, Global SOS 911).
- **Incident Timeline and Reports**: Step-by-step incident timeline and incident report generation with PDF export, print, and share options.
- **AI Integration**: AI assistant, Agentic AI Guardian assessment, and a Live Safety Index, powered by Google Gemini, with local fallbacks when AI is unavailable.
- **Privacy Controls**: Consent switches for data sharing (location tracking is required; emergency contacts access and AI chat data are optional), a privacy policy screen, and an optional local device lock using the browser's passkey / device authentication prompt.
- **Localization and Display**: English and Urdu (right-to-left), light and dark mode, and a mobile-responsive layout.

## 3. Tech Stack
- **Frontend**: React 19 (`react` and `react-dom` v19.0.1), TypeScript, Vite, Tailwind CSS, Leaflet / React-Leaflet, Lucide React, i18next, html2canvas, jspdf.
- **Backend**: Node.js (v20+), Express, TypeScript (via `tsx` in development, bundled with `esbuild` in production), Firebase Admin SDK.
- **Database & Services**: Cloud Firestore, Firebase Authentication, Firebase Cloud Messaging (FCM).
- **Testing & Quality**: Vitest, Supertest, and TypeScript type checking (`npm run lint` running `tsc --noEmit`).

## 4. Project Structure
- `src/components/` UI screens (auth, dashboard, emergency, tracking, safezones, settings, reports, ai, and more)
- `src/context/AppState.tsx` main app state, telemetry, SOS and geofence logic
- `src/i18n/` English and Urdu translations
- `src/lib/`, `src/utils/` Firebase client, offline queue, geo and helper utilities
- `server.ts` Express API (pairing, push alerts, AI routes), bundled to `dist/server.cjs` for production
- `public/` service workers, icons and manifest
- `tests/` Vitest test suites
- `docs/SRS.md` software requirements specification

## 5. Setup
- **Prerequisites**: Node.js (version >= 20, as defined in `package.json` engines) and npm installed.
- **Installation**: Run `npm install` in the project root directory.
- **Environment Variables**: copy `.env.example` to `.env` and fill in the values.
  | Variable Name | Description | Required? |
  |---|---|---|
  | `PORT` | Port number for the Express server | Optional (defaults to 3000) |
  | `NODE_ENV` | Environment mode (`production` or `development`) | Optional |
  | `GOOGLE_API_KEY` | Primary Google Gemini API key for AI features (checked first) | Optional (AI features use local fallbacks if missing) |
  | `GEMINI_API_KEY` | Fallback Google Gemini API key for AI features | Optional |
  | `FIREBASE_SERVICE_ACCOUNT_KEY` | Base64-encoded Firebase Admin service account JSON key | Required for server-side Admin features |
  | `AI_DAILY_LIMIT_PER_USER` | Maximum daily AI requests per user | Optional (defaults to 5) |
  | `AI_DAILY_LIMIT_GLOBAL` | Maximum daily AI requests globally for the server | Optional (defaults to 18) |
  | `VITE_FIREBASE_API_KEY` | Firebase Web API key | Required |
  | `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain | Required |
  | `VITE_FIREBASE_PROJECT_ID` | Firebase Project ID | Required |
  | `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket | Required |
  | `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Cloud Messaging sender ID | Required |
  | `VITE_FIREBASE_APP_ID` | Firebase Web App ID | Required |
  | `VITE_FIREBASE_VAPID_KEY` | Firebase Cloud Messaging VAPID key | Optional (used in `src/lib/firebase.ts` for push notifications) |
  | `APP_URL` | Application host URL for callbacks/links | Optional |
  | `DISABLE_HMR` | Disables Vite Hot Module Replacement when set to 'true' | Optional |

- **Firebase Admin & Client Configuration**:
  - Server-side Firebase credentials are provided via `FIREBASE_SERVICE_ACCOUNT_KEY` as a Base64-encoded JSON string, which is decoded and parsed via `JSON.parse` in `server.ts`.
  - Client-side Firebase configuration is loaded entirely from Vite environment variables (`import.meta.env.VITE_FIREBASE_*`) in `src/lib/firebase.ts`, not from static files. Because Vite reads these at build time, set them before running `npm run build`.
- **Development**: Run `npm run dev` to start the development server with hot reloading (`tsx server.ts`).
- **Production Build**: Run `npm run build` to compile client and server bundles.
- **Production Start**: Run `npm start` to execute the production server (`node dist/server.cjs`).
- **Tests & Type Checking**: Run `npm test` to execute Vitest unit tests, and run `npm run lint` (`npx tsc --noEmit`) for TypeScript type checking.

## 6. Firebase
- **Deploying Rules**: `firestore.rules` is deployed using `npx firebase-tools deploy --only firestore:rules`.
- **Enforced Rules**:
  - The browser cannot read `pairing_codes` directly (`allow read, write: if false;`).
  - Users can create only their own user document (`allow create: if isOwner(userId);`).
  - A guardian can only remove themselves from another user's guardian list (`linkedGuardianUids`), subject to strict validation rules.
  - Core pairing and linking logic runs securely on the server with Firebase Admin.

## 7. Security Notes
- AI routes require user authentication.
- API endpoints are protected by rate limits.
- Daily AI quotas (`AI_DAILY_LIMIT_PER_USER` default 5 and `AI_DAILY_LIMIT_GLOBAL` default 18) are maintained in memory and reset upon server restart. Without any AI key configured (`GOOGLE_API_KEY` or `GEMINI_API_KEY`), AI routes gracefully return local safety fallback responses.
- Never commit `.env` files or service account keys to version control.

## 8. Known Limitations
- Because this is a web app, location tracking, the voice trigger, the shake gesture and the Sudden Speed Alert work only while the app is open in the browser. They do not run when the phone is locked or the app is in the background.
- A queued offline SOS is transmitted only after the application is reopened and regains an internet connection.
- Push notifications do not function in private or incognito browsing windows and require explicit browser notification permissions.
- The sound and appearance of a push notification on a guardian's device are controlled by that device's and browser's notification settings. A web app cannot make a guardian's phone ring a siren.
- The Sudden Speed Alert can produce false alarms (for example, boarding a bus or rickshaw and not answering the prompt), which is why it is off by default.
- Incident reports display the GPS accuracy recorded by the device and do not constitute a legal or officially verified record.
- Google Gemini can experience high load (returning 503 errors) or hit rate limits (429), in which case the application displays basic safety fallback tips.
- SOS, pairing, and alerts operate independently of Gemini and do not fail if AI services are unavailable.
- Daily AI quota counters are stored in server memory and reset when the server restarts.

## 9. Deploying to Render
- Create a **Web Service** from the GitHub repository (branch `master`, runtime Node).
- Set the **Build Command** to `npm install --include=dev && npm run build` (Vite and esbuild are dev dependencies and are needed at build time).
- Set the **Start Command** to `npm start`.
- Configure all required environment variables in the Render dashboard before the first build, including every `VITE_FIREBASE_*` variable (never store secrets in the repository). Set `NODE_ENV` to `production` and leave `PORT` unset, because Render provides it.
- After the first deploy, set `APP_URL` to your Render application URL, and add that URL to your Firebase Console Authorized Domains. Verify Firebase Auth and FCM settings.
- Free-tier Render instances sleep after inactivity, so the initial request may experience a delay, and files written to the server's disk are lost on restart. User data is stored in Firebase, so it is not affected.
- Test the application thoroughly with family members before relying on it in real-world scenarios.

## 10. Author
Built by Kiran Mushtaque.