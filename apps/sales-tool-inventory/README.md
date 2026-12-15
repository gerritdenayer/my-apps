# Sales Tool Inventory

Version is shown in the app header and set in `js/config.js`. Changes are in `CHANGELOG.md`.

A small HTML/JavaScript app to view and update the inventory of lead-to-order sales tools
(CRM, portals, CPQ, pricing, proposal, approval, resource management, order handover)
used across Digital & Data. It runs from GitHub Pages:

https://gerritdenayer.github.io/my-apps/apps/sales-tool-inventory/

## Where the data lives

The code is on GitHub; the data is not. The data is one file, `sales-tool-inventory.json`,
in the **FutureFit** Team, **Track 5** folder. People sync that folder to their computer
with OneDrive ("Sync" or "Add shortcut to My files" in Teams/SharePoint). The app reads and
writes the file through the browser's File System Access API, so it works in Chrome and Edge.

Every save re-reads the file, merges record by record (the newest change to a record wins)
and writes it back. The app checks the file every 20 seconds and reloads when someone else
saved. Deleted records are kept in the file with `"deleted": true`, so a delete also reaches
people who still had the record open.

## Getting started

1. Open the link above in Chrome or Edge.
2. Type your name (shown next to your changes).
3. Click **Connect to shared folder...** and pick the synced Track 5 folder.
4. Next visits: click **Open inventory** once to confirm access.

## File map

- `index.html` - app shell, tabs, start screen
- `css/styles.css` - styling
- `js/config.js` - version, data file name, refresh interval
- `js/share.js` - File System Access helpers (same approach as Marketing Hub)
- `js/app.js` - tabs, tables, filters, edit form, merge and save
