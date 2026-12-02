# Marketing Hub

The current version is shown in the app header and set in `js/config.js`. What changed in each
version is in `CHANGELOG.md` (the app shows it under Help > What's new).

Marketing Hub is a small HTML/JavaScript web app for the marketing team: plan campaigns and events,
forecast and track the marketing budget, record results, and report on all of it. It runs in the
browser, from GitHub Pages:

- Production (the team): https://gerritdenayer.github.io/my-apps/apps/marketing-hub/
- Dev (testing): https://gerritdenayer.github.io/my-apps/apps/marketing-hub-dev/

## Where the data lives

The code is on GitHub; the data is not. Every browser keeps a working copy in its local storage,
and the team shares one dataset through a folder on OneDrive or Teams ("the team folder",
for example `MarketingHub`). The app reads and writes JSON files there with the browser's File
System Access API, so sharing works in Chrome and Edge.

Files in the team folder:

- `marketing-hub-setup.json` - users, roles, entities and clusters, SVPs, verticals, event types,
  A&P categories, statuses, countries, yearly budgets and budget codes. Only admins publish it.
- `marketing-hub-budget-events-<year>.json` - budget lines and campaigns / events, one file per year.
- `marketing-hub-passwords.json` - login passwords (hashed).
- `marketing-hub-inbox.json` - event proposals made from emails (see Email inbox below).

On opening, the app loads the shared files. **Publish** in the top bar sends your changes; the
**Shared** status pulls the latest. When this computer has unpublished changes, the app asks first.
If the folder does not answer (OneDrive not running, files online only), the login screen waits at
most 8 seconds, then lets you log in with a warning.

OneDrive sometimes keeps a conflict copy with the computer name added (for example
`marketing-hub-budget-events-2026-EQ-EQ6407445.json`). The app ignores those files.

## Getting started

1. Open the production link in Chrome or Edge.
2. The first time on a computer, click **Connect to shared folder...** and pick the team folder.
3. Pick your name and log in. New accounts start with password 1234 and must set their own.
4. Work in the tabs below. Changes save in the browser right away; **Publish** shares them.

Roles: super admin, admin, budget owner, marketing user, viewer. Admins can "View as" another role.

## Tabs

- **Budget:** every budget line (one cost, one date, one entity). Year buttons, cluster, entity,
  search, Excel-style column filters and a column chooser. The card on top shows the yearly budget,
  planned, spent and what is left, per budget code too. A line can be split evenly across months,
  new or existing. **A&P planning file** fills the finance template (OBI EUR) for a year.
- **Campaigns & events:** the timeline. Filters for year, quarter, cluster, SVP and vertical (these
  three take several values), entity, kind, month, country and search; group by and color by.
  Badges: green euro = our budget, purple = paid in full by a partner, another entity or global
  marketing. Items not confirmed yet (TBC) are shaded. Click an item for its card, with Duplicate
  and Edit. **Download** gives the agenda slide (PowerPoint) or the events viewer (one HTML file
  with the events built in, for anyone, without amounts).
- **Reporting:** monthly matrix per entity with forecast, actual and difference rows, yearly
  budget and variance; charts with labels (amount and/or percentage); Excel export.
- **Outcomes:** the six results per item (registrations, attendees, leads, contacts, customer
  accounts invited and attending) with spend and efficiency KPIs, cards, chart, Excel export.
- **Settings:** budget structure (M1 zone > cluster > entity, yearly budgets, budget codes, who may
  see each year's budget), lists (SVPs, verticals, event types, A&P categories, statuses,
  countries), users and roles, data and sharing, deleted items, Excel import.

Each year's budget can be hidden until an admin releases it (Everyone, Admins and budget owners,
or Admins only). Lists have Active from / Until years, and forms only offer what is active in the
item's year. Totals only count entities active in the year.

## File map

- `index.html` - app shell, tabs, login screen, script tags (cache-busted with `?v=<version>`)
- `css/styles.css` - all styling, with the light and dark color variables at the top
- `js/config.js` - version; `js/env.js` - "dev" or "prod" (the only file that differs)
- `js/theme.js` - light / dark / system theme
- `js/api.js` - local storage, export / import helpers
- `js/state.js` - shared state, lookups, formatters, modal helpers, budget visibility
- `js/share.js` - File System Access helpers for the team folder
- `js/data.js` - publish / pull, setup sync, passwords sync, Data & sharing
- `js/auth.js`, `js/users.js` - login, roles, passwords, users
- `js/budget.js` - Budget tab and budget line form
- `js/apfile.js` - A&P planning file (fills `templates/TEMPLATE_OBI_EUR_AP.xlsx`)
- `js/timeline.js` - Campaigns & events tab, event form, card, events viewer download
- `js/pptexport.js` - agenda slide (PowerPoint)
- `js/reporting.js`, `js/repcharts.js` - Reporting tab and its charts
- `js/outcomes.js` - Outcomes tab
- `js/structure.js` - Settings > Budget structure
- `js/settings.js` - other Settings sections
- `js/inbox.js` - email inbox; `js/import.js` - Excel import; `js/cleanup.js` - one-time cleanups
- `js/trash.js` - deleted items
- `js/help.js` - online help
- `js/app.js` - start-up, login, tab routing
- `templates/` - the finance A&P template and the events viewer page

Libraries from CDNs: SheetJS (Excel), Chart.js, PptxGenJS, JSZip.

## Hosting and privacy

The app is static files on GitHub Pages. The repository is public, so the code (including the
hashed admin pin) can be read by anyone; the data never goes to GitHub, because it lives in the team
folder and the browser. Never commit exported JSON files. `.gitignore` keeps the local CLAUDE.md
files out of the repository. Treat roles and the pin as a
convenience, not as security: what really protects the data is access to the team folder.

## Email inbox

Events can be proposed from emails. Claude reads the email and adds a proposal to
`marketing-hub-inbox.json` in the shared folder. The app shows "Inbox N" in the header for anyone
who can edit campaigns. "Review & add" opens the normal event form, pre-filled; saving it adds the
event and publishes it. "Reject" drops it. Nothing reaches the real data without a person saving it.

File format (names, not ids: the app matches them to entities, users, SVPs, verticals, countries and campaigns,
and warns when a name is not found):

```json
{
  "version": 1,
  "items": [
    {
      "id": "unique-id",
      "receivedAt": "2026-10-26T09:00:00Z",
      "status": "pending",
      "source": { "subject": "Invitation: Cloud Expo", "from": "Jane Doe", "date": "2026-10-25" },
      "proposal": {
        "kind": "Event",
        "name": "Cloud Expo Brussels",
        "start": "2026-11-18",
        "end": "2026-11-19",
        "entity": "Belgium",
        "owner": "Gerrit Denayer",
        "svp": "Data & AI",
        "vertical": "BFSI",
        "campaign": "",
        "countries": ["Belgium"],
        "partners": [{ "name": "Microsoft", "role": "Co-host", "coFunding": 0 }],
        "links": [{ "label": "Event page", "url": "https://..." }],
        "notes": "Short summary of the email"
      }
    }
  ]
}
```

`svp` and `vertical` are separate (both optional). Older proposals with only `svp` still work:
when that name is a vertical, the app uses it as the vertical.

Status becomes `accepted` (with `eventId`) or `rejected`, with `decidedBy` and `decidedAt`.

## Colors and dark mode

All colors in `css/styles.css` and in the inline styles of the JS files go through CSS variables,
named after their light value (`--bg-fff3eb`, `--fg-6b7280`, `--bd-e5e7eb`). The top of
`styles.css` defines them twice: `:root` (light) and `html[data-theme="dark"]`. `js/theme.js`
(loaded in `<head>`) sets `data-theme` from the user's choice (`mb_theme`: light, dark or system).
When you add a new color, use a variable and add it to both blocks.

## Online help

The help window (the "?" button in the header) lives in `js/help.js`. Update it whenever a change
affects what users see or do. "What's new" is read from CHANGELOG.md. See CLAUDE.md for the full
release routine.

## Dev and production

The app has two copies in this repo: `apps/marketing-hub-dev` (dev, for building and testing) and
`apps/marketing-hub` (production, used by the team). Changes are made in dev, tested at the dev link
on the MarketingHub-TEST folder, and released with `python3 tools/mh-release.py <version> "<title>"`,
which copies dev over production (except `js/env.js`). The dev copy keeps separate browser storage
and only writes to a folder whose name contains "TEST".
