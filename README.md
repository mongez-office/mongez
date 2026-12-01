# مُنجِز (Mongez)

Arabic-first office tools app: clean tables, read text from images (offline OCR), summarize PDFs, invoices and price quotes with your logo, tafqeet, calculators and more. Everything runs on the device: no server, no account, no ads, no tracking.

- Web app: https://mongez-office.github.io/mongez/
- Download page (APK + install steps): https://mongez-office.github.io/mongez/download.html
- Privacy policy: https://mongez-office.github.io/mongez/privacy.html
- Contact: ahmedr.pro111@gmail.com

## What is in this repo
- The repo root is the built web app served by GitHub Pages (`index.html`, `app.js`, `style.css`, `sw.js`, `ocr/`, `Mongez.apk`, ...).
- `download.html` + `version.json`: the download landing page; it reads the current version and highlights from `version.json`.
- `src/`: the readable web source (modules: `nav.js`, `tools.js`, `files.js`, `config.js`, `logic*.js`, `ui/`, `screens/`).
- `mongez-source.zip`: the full project (web source, OCR assets, Capacitor config, Android project, lock file, build script). No keystore and no passwords anywhere in this repo.

## Build
Unzip `mongez-source.zip`, then:
```
npm install
npm run build        # bundles src/ into www/app.js and copies ocr-assets/ into www/ocr/
npx cap sync android
cd android && ./gradlew assembleRelease bundleRelease
```
`version.json` is the single place for the version number, Android version code and release highlights; the web bundle and the Android build both read it. See the README inside the zip for signing and release steps.
