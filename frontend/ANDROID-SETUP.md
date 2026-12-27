# Fixing the FFSS Android app: Google sign-in and the school icon

## Why sign-in got stuck
Google does not allow its sign-in page inside an app's web view, so the app hands the login to Chrome. When Chrome finishes it ends on a Firebase page that has nothing to send the result back to the app, so Chrome shows a blank page and the app never learns you signed in. No `<intent-filter>` fixes this, because Firebase's web sign-in does not use a deep link.

The fix is to use the phone's own Google account picker inside the app (a small sheet that slides up, no Chrome) and hand the result to Firebase. The website keeps using the normal Google popup.

## Part A. Google sign-in

**1. Install the plugin.** Use the plugin version that matches your Capacitor major version (check with `npm ls @capacitor/core`).
```
npm install @capacitor-firebase/authentication firebase
```
If npm complains about the `firebase` version, accept the version it names. For Capacitor 8 the plugin (8.x) needs `firebase@^12.6`.
You no longer need `@capacitor/app` for this. Remove the `appUrlOpen` listener, the `signInWithRedirect` change and the `CapacitorApp` import from `AuthContext.jsx` (the file in this package already has them removed).

**2. Register the app in Firebase and add the fingerprint.**
- Firebase console, Authentication, Sign-in method: Google must be enabled (it already is for the website).
- Project settings, General, Your apps, Add app, Android. Package name: `com.futurefoundation.school`.
- Get the SHA-1 and SHA-256 of the key that signed `app-release.apk`:
  ```
  keytool -list -v -keystore "C:\path\to\your-release.keystore" -alias YOUR_ALIAS
  ```
  Copy the `SHA1:` and `SHA256:` lines into the app's "SHA certificate fingerprints" section.
- For debug builds from Android Studio, also add the debug key: in the `android` folder run `.\gradlew signingReport`.
- If you ever publish through Google Play with Play App Signing, also add Play's SHA-1 (Play Console, Setup, App signing).
- Download `google-services.json` **after** adding the fingerprints, and put it in `android/app/google-services.json`.

**3. Edit `android/variables.gradle`.** Add two lines inside the existing `ext { ... }` block:
```
rgcfaIncludeGoogle = true
androidxCredentialsVersion = '1.3.0'
```

**4. Replace two files** from this package: `capacitor.config.json` (project root) and `src/context/AuthContext.jsx`.

**5. Deploy the website.** The app loads your live site, so this is what puts the new sign-in code inside the app:
```
npm run build
firebase deploy --only hosting
```

**6. Rebuild the app.**
```
npx cap sync android
```
Then in Android Studio: Build, Generate Signed Bundle / APK, APK, release. **Use the same keystore** whose fingerprint you registered. Uninstall the old app from the phone first, then install the new APK.

**What you should see:** tap "Sign in with Google" and the phone's Google account sheet appears over the app. Pick an account and you land in the portal. No Chrome.

**If it fails:** the most common cause is a fingerprint that does not match the key that signed this APK, or a `google-services.json` downloaded before the fingerprints were added. Re-check step 2, download the file again, `npx cap sync android`, rebuild.

## AndroidManifest.xml
No change is needed for sign-in. If you added an `<intent-filter>` for OAuth, delete it. The manifest only needs the standard internet permission, and after Part B the icon lines:
```xml
<uses-permission android:name="android.permission.INTERNET" />
<application
    android:icon="@mipmap/ic_launcher"
    android:roundIcon="@mipmap/ic_launcher_round"
    ...>
```

## About capacitor.config.json
- `cleartext` is removed: it allows insecure http and your site is https.
- The Google addresses are removed from `allowNavigation`: nothing navigates to Google any more.
- With `server.url` the app is your website in a wrapper. Website updates reach the app instantly, but it needs internet, and Google Play may question apps that only wrap a website.

## Part B. The school icon
The tool looks for specific file names, so the images in `assets/` were prepared from your `logo.png`: a full icon for older phones, plus a logo layer and a white background layer for newer phones. The logo is kept inside the safe zone so no phone's icon shape cuts it.
```
npm install -D @capacitor/assets
```
Copy the `assets` folder next to your `package.json`, then:
```
npx @capacitor/assets generate --android
npx cap sync android
```
Rebuild the APK. Uninstall the old app first, because phones cache the old icon.
