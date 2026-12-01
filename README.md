# Mongez (مُنجِز) source code

Arabic-first office tools app. Everything runs on the device, no server, no ads, no tracking.
Contact: ahmedr.pro111@gmail.com

Live web app: https://mongez-office.github.io/mongez/ (APK: Mongez.apk in the same place).

## What is in this repo
- `mongez-source.zip`: the full project (web source, Capacitor config, Android project, lock file). Unzip it and follow the steps below.
- `src/`: the readable web source (`main.js` UI, `logic.js` and `logic2.js` pure logic).
- The files in the repo root (`index.html`, `app.js`, `style.css`, `sw.js`...) are the built web app served by GitHub Pages.
- No keystore and no passwords are in this repo.

## Build the web app
Needs Node 18+.
```
cd mongez-source
npm install
npx esbuild src/main.js --bundle --minify --outfile=www/app.js --define:process.env.NODE_ENV='"production"'
```
Open `www/index.html` through any static server to test in a browser.

## Build the Android APK
Needs JDK 17 and the Android SDK (platform 36, build-tools 36.0.0). Set `ANDROID_HOME` and `JAVA_HOME`.
```
npx cap sync android
cd android
./gradlew assembleRelease bundleRelease
```
Outputs: `android/app/build/outputs/apk/release/` and `.../bundle/release/`.
Without a signing key the release APK is unsigned. To sign it, create your own keystore and put `android/key.properties`:
```
storeFile=/path/to/your.jks
storePassword=...
keyAlias=...
keyPassword=...
```
Never commit that file or the keystore. Android only accepts updates signed with the same key, so keep your own key safe.

## Layout
- `src/logic.js`, `src/logic2.js`: tables, text summary, Arabic text, drafting, tafqeet, calculators, units, diff, invoice math, PDF writer.
- `src/main.js`: screens and Capacitor plugins (Filesystem, Share, App).
- `www/`: index.html, style.css, sw.js, manifest, icons, pdf.worker.min.js and the bundle.
- `android/`: Capacitor Android project (package com.mongez.tasks).
