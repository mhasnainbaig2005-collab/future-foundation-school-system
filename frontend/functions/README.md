# Phone alerts: one-time setup

These server functions send a phone or desktop alert the moment something is posted:
an **announcement**, new **homework or a test**, or a published **exam result**.
The app already contains the browser side (the "Turn on phone alerts" button in the bell).
Nothing arrives until you do the steps below once.

## What you need
1. **Pay-as-you-go plan.** Cloud Functions need the Firebase "Blaze" plan (Firebase console, bottom-left, Upgrade). It includes a free monthly allowance that a school this size should stay well inside, but the plan does need a card on file.
2. **Node.js 20** and the Firebase tools: `npm install -g firebase-tools`, then `firebase login`.

## Steps
1. **Web push key.** Firebase console, Project settings, **Cloud Messaging** tab, "Web configuration", **Generate key pair**. Copy the long key.
2. **Give the key to the app.** In `frontend/.env` add one line, then restart `npm run dev` (and rebuild before deploying the site):
   `VITE_FIREBASE_VAPID_KEY=paste-the-key-here`
3. **Put the functions in your project.** Copy this `functions` folder next to your `frontend` folder. In your `firebase.json` add:
   `"functions": { "source": "functions" }`
4. **Set the region.** Open `functions/index.js` and change `asia-south1` to your Firestore database's location (Firestore, Settings). It must match.
5. **Install and test.** From inside `functions`: `npm install`, then `npm test` (this checks the logic with a fake database and needs no internet).
6. **Deploy.** From your project folder: `firebase deploy --only functions`. Also `firebase deploy --only firestore:rules` for the new rules.
7. **Make sure `public/firebase-messaging-sw.js` is in the frontend's `public` folder** and rebuild/redeploy the site (`npm run build`, `firebase deploy --only hosting`).

## Trying it
Sign in as a parent on a phone, open the bell, tap **Turn on phone alerts**, allow notifications. Close the app. Post an announcement as the principal. The alert should arrive within a few seconds.

## Good to know
- **iPhones** only allow web alerts for apps added to the Home Screen (iOS 16.4 or newer): Share, then Add to Home Screen, open the app from the new icon, then turn alerts on.
- Alerts need **https** (your `web.app` address is fine; `localhost` works for testing).
- Each person can turn alerts on or off for their own device; signing out stops alerts for that person on that device.
- To change what an alert says or who gets it, edit `notify.js` and run `npm test`.
