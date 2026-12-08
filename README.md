# Fogg AI — Behavioral Execution Companion

Fogg AI is an intelligent behavioral intervention web application designed to conquer procrastination using BJ Fogg's Behavior Model ($B = MAP$), Choice Isolation, and Behavioral Economics (Loss Aversion, Hyperbolic Discounting).

---

## Architecture Overview

- **Frontend:** React 19, Vite 6, TailwindCSS 4, Framer Motion, Lucide Icons.
- **Backend:** Express 4 server integrated with Vite middleware for dev and static file serving for prod.
- **AI Engine:** Google Gemini API (`@google/genai`) routed strictly through server-side endpoints (`/api/generate-questions`, `/api/analyze-task`, `/api/coach-chat`, `/api/generate-next-step`). Includes a resilient high-fidelity offline behavioral simulation fallback.
- **Authentication:** Firebase Authentication with Google Sign-In and OAuth scopes for Google Tasks API (`tasks`, `tasks.readonly`). Sandbox/guest login supported.
- **Persistence:** Cloud Firestore for authenticated users with seamless localStorage synchronization and offline-first caching.

---

## Getting Started

### 1. Prerequisites
- Node.js 18+ (tested with Node 20+)
- npm 9+

### 2. Installation
```bash
npm install
```

### 3. Environment Variables Setup
Copy the template configuration:
```bash
cp .env.example .env
```

| Variable | Environment | Description | Secret? |
|---|---|---|---|
| `GEMINI_API_KEY` | Server-only | Google Gemini API key. If omitted, smart offline simulator engages automatically. | **YES (Private)** |
| `APP_URL` | Server-only | Public URL of the running application (e.g. `http://localhost:3000`). | No |
| `VITE_FIREBASE_PROJECT_ID` | Client (`VITE_`) | Firebase Project ID override. | No (Public config) |
| `VITE_FIREBASE_APP_ID` | Client (`VITE_`) | Firebase App ID override. | No (Public config) |
| `VITE_FIREBASE_API_KEY` | Client (`VITE_`) | Firebase Web API Key. | No (Public config) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client (`VITE_`) | Firebase Auth Domain. | No (Public config) |
| `VITE_FIREBASE_STORAGE_BUCKET`| Client (`VITE_`) | Firebase Storage Bucket. | No (Public config) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client (`VITE_`)| Firebase Messaging Sender ID. | No (Public config) |
| `VITE_FIREBASE_DATABASE_ID` | Client (`VITE_`) | Optional custom Firestore Database ID. | No (Public config) |

> [!NOTE]
> Client variables prefixed with `VITE_` are compiled into browser bundles and should never hold private credentials. The Gemini API key is loaded strictly on the backend and is never exposed to the client.

### 4. Running the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Production Build
```bash
npm run build
npm start
```

### 6. Lint & Type Check
```bash
npm run lint
```

---

## Security Best Practices

1. **Gemini API Key:** Handled solely within Express server endpoints. Never sent to or embedded inside client bundles.
2. **Firebase Web API Key:** Configured as a public client identifier. To secure in production, navigate to Google Cloud Console → APIs & Services → Credentials, select the key, and configure **Application Restrictions** to allow only your production HTTP Referrer domains.
3. **Firestore Security Rules:** Managed via `firestore.rules`. Enforces authentication, owner checks, payload validation, and read/write security.

