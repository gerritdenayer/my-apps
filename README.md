# My Apps

My personal collection of HTML apps, hosted for free on GitHub Pages.

## How this works

- Every app lives in its own folder under `apps/`
- `index.html` in the root is the landing page that lists all apps
- GitHub Pages turns this repo into a live website automatically

## Adding a new app

1. Create a new folder under `apps/`, for example `apps/my-new-app/`
2. Put an `index.html` file in it (plus any other files the app needs)
3. Add an entry for it in `apps.json` in the root: folder, name, category and a one-line description
4. Commit and push, the site updates within a minute or two

If you forget step 3, the app still shows on the landing page under "New, not described yet",
because the page asks GitHub which folders exist under `apps/`.

## The landing page (app hub)

- `index.html` shows every app as a card, grouped by category, with search and a "Recently opened" row.
- `apps.json` holds the names, categories and descriptions. Optional fields per app:
  - `status`: `dev` (test copy), `old` (older version), `hidden`, or `local` (runs on your own
    computer; the card opens its README instead). Dev, old and hidden apps only show when you tick
    "Show old, test and hidden apps".
  - `versionFile`: the file that holds the app's version, when it's not `js/config.js`, `index.html`
    or `VERSION`.
- Each card shows the app's version, read from the app's own files (`appVersion`, `APP_VERSION` or a
  `VERSION` file).
- The hub's own version is `HUB_VERSION` at the top of the script in `index.html`.

## Folder structure

```
my-apps/
├── index.html          <- landing page listing all apps
├── apps.json           <- names, categories and descriptions for the landing page
├── README.md           <- this file
└── apps/
    └── hello-world/    <- one folder per app
        └── index.html
```
