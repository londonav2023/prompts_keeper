# Personal AI Prompt Vault

A private, bilingual (עברית RTL / English LTR) web app for storing, organizing and copying AI prompts, with `{{placeholder}}` variables you fill in before copying. Built with React + TypeScript (Vite), Tailwind CSS, react-i18next and Firebase (Auth, Firestore, Hosting).

## Features

- **Email/password sign-in** with persistent sessions and "Forgot password" reset emails.
- **Prompts:** title, body (up to 20,000 characters), category, tags (up to 15), usage notes, pin, and a usage counter. Edits overwrite the prompt; no version history is kept.
- **One-click copy.** A prompt with `{{variables}}` opens a *Fill variables* dialog with a live preview. *Copy raw* copies the template unchanged. A variable left empty stays as `{{name}}` in the copied text.
- **Search, filter and sort**, all done in the browser: search across title, body, tags and notes; filter by category or by tags (match all or any); sort five ways. Pinned prompts always stay on top.
- **Hebrew / English UI.** The interface mirrors fully. Each prompt's text picks its own direction (`dir="auto"`), so English and Hebrew prompts both display correctly in either language.
- **Dark / light mode.** A sun/moon button in the top bar and on the sign-in screen. Until you choose, the app follows your device's setting; after that your choice is remembered on that device.
- **Offline cache.** Saved prompts stay searchable and copyable during short network drops. Edits made offline sync when you reconnect.
- **Export** to JSON (a full backup) or Markdown (readable, grouped by category). There is no import.
- **Responsive layout:** a sidebar on desktop; on mobile, a slide-over menu, a floating **+** button and bottom sheets.
- **Keyboard shortcuts:** `Ctrl/⌘ + K` focuses search, `Esc` closes dialogs or clears search, `Ctrl/⌘ + Enter` saves the prompt form. In the fill dialog, `Enter` moves to the next field (and copies from the last one); `Shift + Enter` adds a new line.

## First-time setup (about 15 minutes)

### 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> → **Add project** (Google Analytics is not needed).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable.**
3. **Authentication → Users → Add user**: create *your* account (email + password). This is how you get your login, because the app has no sign-up screen.
4. **Build → Firestore Database → Create database** → choose a location close to you (it can't be changed later) → **Production mode**.
5. **Project settings (⚙) → General → Your apps → Web (`</>`)** → register an app (you don't need to tick Firebase Hosting here). Copy the `firebaseConfig` values.

### 2. Configure and run locally

```bash
npm install
cp .env.example .env.local     # then paste your firebaseConfig values into .env.local
npm run dev                    # http://localhost:5173
```

Set your project ID in `.firebaserc` (replace `your-firebase-project-id`).

### 3. Deploy the security rules (required)

The database won't accept reads or writes from the app until the rules in `firestore.rules` are deployed:

```bash
npx firebase login
npm run deploy:rules
```

### 4. Deploy the app to Firebase Hosting

```bash
npm run deploy     # builds, then deploys hosting + Firestore rules
```

Your app is now at `https://<project-id>.web.app`. On a phone, use your browser's **Add to Home Screen** to open it like an app.

### 4b. Or host on GitHub Pages instead

The workflow `.github/workflows/pages.yml` builds the app and publishes it to `https://<user>.github.io/<repo>/` on every push to the default branch. Firebase still provides login and the database; GitHub only serves the files.

1. **Repo → Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. The Firebase web config is read from the committed `.env.production`. It is not secret: Firebase web config is always visible in the site's JavaScript.
3. **Actions → Deploy to GitHub Pages → Run workflow** (or push a commit).
4. Firebase Console → **Authentication → Settings → Authorized domains → Add domain** `<user>.github.io`.
5. You still deploy the Firestore rules once from your computer with `npm run deploy:rules`.

Firebase Hosting's extra security headers from `firebase.json` don't apply on GitHub Pages; the app works the same either way.

### 5. Recommended hardening (optional)

- **Stop strangers from creating accounts.** The app has no sign-up screen, but anyone who has your public web config could still create an account through Firebase's API. They would only ever see their own empty vault, never your data. To close this completely, pick either option:
  - Upgrade Auth to *Firebase Authentication with Identity Platform* (free tier available), then **Authentication → Settings → User actions → uncheck "Enable create (sign-up)"**; or
  - Lock the rules to your own UID: copy your UID from **Authentication → Users**, uncomment the `request.auth.uid == 'YOUR_UID'` line in `firestore.rules`, and run `npm run deploy:rules`.
- **Restrict the API key** in Google Cloud Console → APIs & Services → Credentials to your hosting domains (`<project-id>.web.app`, `<project-id>.firebaseapp.com`, `<user>.github.io` if you use GitHub Pages, `localhost`).
- The **password reset email** template can be edited (including in Hebrew) under **Authentication → Templates**.

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server against your real Firebase project |
| `npm run dev:emulators` | Dev server against local Auth + Firestore emulators (needs Java 21+). Create a test user in the Emulator UI at http://127.0.0.1:4000 |
| `npm test` | Unit tests (placeholders, filtering/sorting, tags, export) |
| `npm run test:rules` | Security-rules tests against the Firestore emulator (needs Java) |
| `npm run build` | Type-check and production build into `dist/` |

### Project layout

```
src/
  firebase.ts            Firebase app + Auth (browserLocalPersistence)
  data/db.ts             Firestore with multi-tab IndexedDB cache (lazy-loaded chunk)
  data/vault.ts          Live subscriptions + all writes (CRUD, atomic usage counter)
  data/auth.ts           Sign in / out, password reset
  lib/placeholders.ts    {{variable}} extraction, highlighting, resolution
  lib/filter.ts          In-memory search / filter / pinned-first sort
  lib/export.ts          JSON + Markdown backup builders
  i18n/                  en + he dictionaries, <html lang/dir> switching
  theme.ts               Dark/light mode (class on <html>, saved in localStorage)
  components/            UI (VaultApp shell, Sidebar, TopBar, PromptCard, PromptForm, dialogs)
firestore.rules          Owner-only access + field validation
tests/                   Security-rules tests
```

### Data model

- `users/{uid}/categories/{id}`: `name`, `color`, `createdAt`
- `users/{uid}/prompts/{id}`: `title`, `content`, `categoryId`, `tags`, `usageNotes`, `isPinned`, `usageCount`, `createdAt`, `updatedAt`, `lastUsedAt`

The document ID is the record `id`; it is not also stored as a field.

## Implementation notes and deviations from the spec

- **Offline persistence** uses `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`. This is Firebase's current replacement for the deprecated `enableMultiTabIndexedDbPersistence()` and behaves the same way.
- **Bundle size.** The initial JavaScript (app shell, auth and sign-in screen) is about **124 KB gzipped**. The Firestore SDK and the signed-in UI (about **172 KB gzipped**) load as a second chunk that starts downloading in parallel at startup, so the total is about **296 KB**. The full Firestore SDK with offline persistence is roughly 160 KB on its own, so loading everything up front cannot meet the 250 KB budget.
- **Security rules** follow §6 (owner-only access, everything else denied) and add field validation for §7: length limits, at most 15 tags, no unknown fields, an immutable `createdAt`, and `usageCount` starting at 0.
- **Deleting a category** (an addition to the spec) moves its prompts to *Uncategorized*. Categories can also be renamed and recolored from the sidebar.
- **Clipboard fallback.** If the Clipboard API is blocked, a dialog shows the text in a read-only, pre-selected box so you can copy it by hand.
