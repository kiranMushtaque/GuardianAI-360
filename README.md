# GuardianAI 360

## 1. What GuardianAI 360 Is
GuardianAI 360 is a web-based personal safety and emergency response application built with React, TypeScript, and Express. It provides real-time location tracking, SOS alerts with countdowns and audio sirens, secure guardian pairing via codes, and AI-powered safety risk assessments. Designed for personal and family safety, it facilitates rapid communication and monitoring across multiple devices.

## 2. Features That Really Exist Now
- **Authentication**: User login and signup.
- **SOS Emergency**: SOS trigger by press and hold with a selectable duration (1, 3 or 5 seconds, default 3) from the SOS screen and Settings, with an optional shake gesture, while the volume shortcut is unavailable. Includes a check-in safety timer. Accompanied by a loud audio siren and screen strobe (which are disabled when silent SOS mode is enabled).
- **Guardian Pairing**: Secure pairing by code (GA360 codes with a 5-minute security lock after repeated wrong attempts).
- **Live Monitoring**: Real-time location sharing and device battery status tracking.
- **Push Alerts**: Push notifications and alerts sent to linked guardians on several devices.
- **Offline SOS Queue**: Offline SOS queue that stores requests locally when offline and transmits them when internet connection is restored.
- **Incident Reports**: Comprehensive incident report generation with PDF export, print, and share options.
- **Geofence Alerts**: Entry and exit alerts for designated safe zones.
- **AI Integration**: AI assistant and AI safety risk assessment cards powered by Google Gemini.
- **Localization**: Bilingual support for Urdu and English.

## 3. Tech Stack
- **Frontend**: React 19 (`react` and `react-dom` v19.0.1), TypeScript, Vite, Tailwind CSS, Leaflet / React-Leaflet, Lucide React, i18next, html2canvas, jspdf.
- **Backend**: Node.js (v20+), Express, TypeScript (via `tsx` in development, bundled with `esbuild` in production), Firebase Admin SDK.
- **Database & Services**: Cloud Firestore, Firebase Authentication, Firebase Cloud Messaging (FCM).
- **Testing & Quality**: Vitest, Supertest, and TypeScript type checking (`npm run lint` running `tsc --noEmit`).

## 4. Setup
- **Prerequisites**: Node.js (version >= 20, as defined in `package.json` engines) and npm installed.
- **Installation**: Run `npm install` in the project root directory.
- **Environment Variables**:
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
  - Client-side Firebase configuration is loaded entirely from Vite environment variables (`import.meta.env.VITE_FIREBASE_*`) in `src/lib/firebase.ts`, not from static files.
- **Development**: Run `npm run dev` to start the development server with hot reloading (`tsx server.ts`).
- **Production Build**: Run `npm run build` to compile client and server bundles.
- **Production Start**: Run `npm start` to execute the production server (`node dist/server.cjs`).
- **Tests & Type Checking**: Run `npm test` to execute Vitest unit tests, and run `npm run lint` (`npx tsc --noEmit`) for TypeScript type checking.

## 5. Firebase
- **Deploying Rules**: `firestore.rules` is deployed using `npx firebase-tools deploy --only firestore:rules`.
- **Enforced Rules**:
  - The browser cannot read `pairing_codes` directly (`allow read, write: if false;`).
  - Users can create only their own user document (`allow create: if isOwner(userId);`).
  - A guardian can only remove themselves from another user's guardian list (`linkedGuardianUids`), subject to strict validation rules.
  - Core pairing and linking logic runs securely on the server with Firebase Admin.

## 6. Security Notes
- AI routes require user authentication.
- API endpoints are protected by rate limits.
- Daily AI quotas (`AI_DAILY_LIMIT_PER_USER` default 5 and `AI_DAILY_LIMIT_GLOBAL` default 18) are maintained in memory and reset upon server restart. Without any AI key configured (`GOOGLE_API_KEY` or `GEMINI_API_KEY`), AI routes gracefully return local safety fallback responses.
- Never commit `.env` files or service account keys to version control.

## 7. Known Limitations
- A queued offline SOS is transmitted only after the application is reopened and regains an internet connection.
- Push notifications do not function in private or incognito browsing windows and require explicit browser notification permissions.
- Incident reports display the GPS accuracy recorded by the device and do not constitute a legal or officially verified record.
- Google Gemini can experience high load (returning 503 errors) or hit rate limits (429), in which case the application displays basic safety fallback tips.
- SOS, pairing, and alerts operate independently of Gemini and do not fail if AI services are unavailable.
- Daily AI quota counters are stored in server memory and reset when the server restarts.

## 8. Deploying to Render
- Set the **Build Command** to `npm run build`.
- Set the **Start Command** to `npm start`.
- Configure all required environment variables in the Render dashboard (never store secrets in the repository).
- Add your Render application URL to your Firebase Console Authorized Domains and verify Firebase Auth and FCM settings.
- Free-tier Render instances sleep after inactivity, so the initial request may experience a delay.
- Test the application thoroughly with family members before relying on it in real-world scenarios.
