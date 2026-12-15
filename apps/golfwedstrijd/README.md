# Golfwedstrijd scoring

Static, installable web app. Serve this directory over HTTPS (GitHub Pages) or localhost. No build step is required.

## Install on a MacBook

After publishing v4.4, open the deployed app in your preferred browser while online.

- **Chrome or Edge:** use the browser's install-app action in the address bar/menu. Recommended for scoring, because these browsers support the app's direct folder access.
- **Safari (macOS Sonoma or later):** choose **File → Add to Dock**, then **Add**. Safari uses downloads and file imports instead of direct folder access.

Launch Golfwedstrijd from the Dock or Applications. Open it online once and let it finish loading before using it offline. JSONBin backup still requires a network connection.

Before switching browsers or installing, save the current competition as a JSON backup using **Bewaar wedstrijd**. If the installed app starts empty, import that file with **Laad wedstrijd**. Browser storage, folder permissions and JSONBin credentials may need to be configured again in the installed app.

## Development

From this directory, run `python3 -m http.server 8080`, then open `http://localhost:8080`. Use a separate browser profile for development to keep test data separate from real competitions.

`manifest.webmanifest` defines the app identity and standalone window. Icons live in `icons/`, with an SVG source, PNG installation icons and a multi-size `favicon.ico`. Paths are relative so deployment under a subdirectory works.

When releasing changes, update `APP_VERSIE`, the HTML asset query versions and `CACHE_NAAM` together. The service worker caches only this app's scope; offline navigation falls back to the app shell, while missing assets fail normally.
