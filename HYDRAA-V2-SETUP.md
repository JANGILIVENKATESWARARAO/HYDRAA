# Hydraa v2: how to install

Base: branch `ui-refresh`. Copy these files over the repo (same paths).

## 1. Update the code
- Replace `src/app/App.tsx`.
- Add the new folders `src/app/lib/` and `src/app/components/hydraa/`.
- Replace `src/styles/theme.css`, `index.html`, `public/hydraa-sw.js`.
- Add `public/manifest.webmanifest`, `public/favicon.svg`, `public/icons/`.
- Replace `scripts/apps_script.gs`.
- Run `npm i` and `npm run dev`. Check the browser console.

## 2. Update the Google save script
1. Open the Apps Script project and paste in `scripts/apps_script.gs`.
2. Project Settings > Script properties > add `HYDRAA_KEY` = a long random text.
3. Deploy > Manage deployments > Edit > Version: New version > Deploy (keep the same URL).
4. In Hydraa: Settings > Data > paste the same key > Save key.
5. Set the Google Sheet's sharing to "Restricted".

Until you redeploy, the app keeps changes on the device and shows "Redeploy the new save script".
