# GuardianAI 360 - Installation & Deployment Guide

This guide covers running GuardianAI 360 locally, setting up environment variables, and deploying to Render.

For Firebase project setup (Auth, Firestore, push notifications), see [FIREBASE_SETUP.md](FIREBASE_SETUP.md).

---

## System Requirements

- **Node.js:** v20 recommended (v18+ works)
- **npm:** v9 or higher
- **Port:** the server uses the `PORT` environment variable and falls back to `3000` when it is not set

---

## Step 1: Clone and Install

```bash
git clone https://github.com/kiranMushtaque/GuardianAI-360.git
cd GuardianAI-360
npm install
```

---

## Step 2: Environment Variables

Create a `.env` file in the project root. **Never commit it** (it is already in `.gitignore`).

```env
# Gemini (server-side secret, never prefix with VITE_)
GEMINI_API_KEY=your_gemini_api_key
GOOGLE_API_KEY=your_gemini_api_key

# Firebase client config (read at build time)
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_VAPID_KEY=...

# Firebase Admin (server): service account JSON, base64 encoded
FIREBASE_SERVICE_ACCOUNT_KEY=...

# Optional
PORT=3000
```

Where to get the Firebase values is explained in [FIREBASE_SETUP.md](FIREBASE_SETUP.md).

> **Note:** the map uses Leaflet with OpenStreetMap, so no map API key is needed.
> The Gemini key is used only on the server (`server.ts`), so it is never exposed in the browser.

---

## Step 3: Local Development

```bash
npm run dev
```

Open `http://localhost:3000`.

Other useful commands:

```bash
npm run lint     # type check (tsc --noEmit)
npm test         # unit tests (Vitest)
```

---

## Step 4: Production Build and Start

```bash
npm run build    # builds the client with Vite and bundles server.ts to dist/server.cjs
npm start        # runs node dist/server.cjs
```

The server serves the built app from `dist/` only when `NODE_ENV=production`. Without it, it starts in development mode.

**Windows (cmd):**
```bat
npm run build
set NODE_ENV=production
set PORT=10000
npm start
```

**macOS / Linux:**
```bash
npm run build
NODE_ENV=production PORT=10000 npm start
```

Then open `http://localhost:10000`.

---

## Step 5: Deploy to Render

1. Push the project to a GitHub repository (private is fine).
2. In Render: **New > Web Service**, connect the repository.
3. Settings:
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npm start`
   - **Instance Type:** Free is enough for testing
4. Add environment variables **before the first build** (`VITE_*` values are baked in at build time):
   - `NODE_ENV` = `production`
   - `NODE_VERSION` = `20`
   - `GEMINI_API_KEY` and `GOOGLE_API_KEY`
   - `FIREBASE_SERVICE_ACCOUNT_KEY`
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_VAPID_KEY`
   - Do **not** set `PORT`; Render provides it.
5. After the first deploy, add your Render domain (for example `your-app.onrender.com`) in Firebase Console > Authentication > Settings > **Authorized domains**. Without this, sign-in fails.

Why `--include=dev`: Vite and esbuild are dev dependencies. With `NODE_ENV=production`, a plain `npm install` skips them and the build fails.

Notes for the free plan: the service sleeps after about 15 minutes of inactivity, so the first request afterwards can take 30-60 seconds.

---

## Verification Checklist

1. `GET /api/health` returns `{"status":"ok", ...}`.
2. Opening the site shows the sign-in screen (view the page source: it should reference `/assets/index-....js`, not `/@vite/client`).
3. `GET /firebase-messaging-sw.js` returns JavaScript with your Firebase config.
4. Create a new account: contacts and safe zones start empty.
5. Pair two accounts with a pairing code, trigger an SOS from one, and confirm the other receives an alert (allow notifications on that device).

---

## Troubleshooting

- **Blank or outdated page after an update:** the service worker may be serving a cached version. In the browser, open DevTools > Application > Service Workers > Unregister, then Storage > Clear site data, and hard refresh.
- **Sign-in fails on the deployed site:** the domain is missing from Firebase Authorized domains.
- **No push notifications:** check `VITE_FIREBASE_VAPID_KEY`, the service account key, notification permission in the browser, and that the guardian has a linked device.
- **AI features return errors:** the Gemini free tier has a small daily request limit. When it is used up (HTTP 429) or the model is busy (HTTP 503), the AI features fail while SOS, GPS, geofencing and push alerts keep working.
- **Build fails with "vite: not found" on Render:** make sure the Build Command uses `npm install --include=dev`.