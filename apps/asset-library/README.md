# Asset Library

Indexes a folder of files (Word, PowerPoint, Excel, PDF, web pages, images), writes a short synopsis and tags for each one with a local AI model, and gives you a search page to find them back. New and changed files are picked up automatically.

The current version is in the `VERSION` file and shown next to the title in the page. Click it to see what changed in each version (`CHANGELOG.md`).

Everything runs on your own computer. No file content goes to an outside AI service.

## How it works

1. Every 15 minutes (or when you click **Index now**) it checks the library folder.
2. Unchanged files are skipped. Copies of files that are already indexed reuse the existing summary.
3. For new or changed files it reads the text (no AI needed), then asks the local AI model for a title, synopsis and tags. Images are described by the same model.
4. A second small model turns each file into "meaning" data, so a search for "clients leaving" also finds a file about "churn".
5. Files that are deleted from the folder are removed from the index (the index only, never your files).

## First-time setup on a Mac

1. Install Ollama from https://ollama.com/download and start it once.
2. In Terminal, download the models:
   ```
   ollama pull gemma3:12b
   ollama pull bge-m3
   ```
3. Go to this folder and run the setup:
   ```
   cd ~/Documents/GitHub/my-apps/apps/asset-library
   ./setup.sh
   ```
4. Open `.env` in a text editor and set `LIBRARY_PATHS` to the folder you want to index.
5. Start the app:
   ```
   ./start.sh
   ```
6. Open http://localhost:8765 in your browser.

Optional, for slide and page previews: install LibreOffice (free) from https://www.libreoffice.org/download. PDFs get a preview without it.

Stop the app with Ctrl+C in the Terminal window.

## Run it in the background

```
./install-background.sh
```
After this, the app starts on its own when you log in and restarts if it ever crashes. You no longer need a Terminal window. Open http://localhost:8765 whenever you want.

| What | Command |
|---|---|
| Restart after an update | `./restart.sh` |
| See what it is doing | `tail -f ~/Library/Logs/AssetLibrary/app.log` (Ctrl+C to stop watching) |
| Stop and remove the automatic start | `./uninstall-background.sh` |

## Adding folders and files from the page

- **Settings** (top right): add or remove library folders, exclude subfolders, and choose the upload folder. Use **Browse** to pick a folder on your Mac, or paste a path (in Finder, hold Option and right-click a folder, then "Copy as Pathname"). Changes are saved in `data/settings.json` and take priority over `LIBRARY_PATHS`, `EXCLUDE_PATHS` and `UPLOAD_PATH` in `.env`.
- **Upload** (or drag files onto the page): files are copied into the upload folder and indexed right away. By default that is `Asset Library Uploads` inside the first library folder.
- Removing a library folder only removes its files from the index. The files stay on your disk.

## Useful commands

| What | Command |
|---|---|
| Start the app (includes automatic indexing) | `./start.sh` |
| Quick test on 10 files only | `source .venv/bin/activate && python -m app.indexer --limit 10` |
| Index once without the web page | `source .venv/bin/activate && python -m app.indexer` |
| Start over with an empty index | stop the app, then delete the `data` folder |

## Settings (.env)

| Setting | Meaning |
|---|---|
| `LIBRARY_PATHS` | Folder(s) to index, separated by `;` |
| `EXCLUDE_PATHS` | Folders to leave out, separated by `;` |
| `LLM_MODEL` | Model for summaries and images. `gemma3:4b` is faster, `gemma3:12b` writes better summaries |
| `EMBED_MODEL` | Model for meaning search (`bge-m3` handles Dutch, French and English) |
| `SUMMARY_LANGUAGE` | Language of synopses and tags |
| `AI_EXCERPT_CHARS` | How much of each file the AI reads. More is better but slower |
| `SCAN_INTERVAL_MINUTES` | How often to check for new files |
| `PREVIEWS_ENABLED` | `true` to make pictures of the first slide or page |
| `SOFFICE_PATH` | Where LibreOffice is, if it is not in the usual place |
| `ALLOW_UPLOAD` | `true` shows the Upload button and allows drag and drop |
| `MAX_UPLOAD_MB` | Largest file you can upload |
| `ALLOW_DELETE` | `true` shows a Move to Trash button. Files go to the Trash, never deleted permanently |
| `HOST` / `PORT` | Who can open the page. `127.0.0.1` means only this Mac |

Changing the model or language only affects files indexed after the change. Delete the `data` folder to redo everything.

## What is not on GitHub

`.env`, the `data` folder (the index contains text from your files) and `.venv` are excluded by `.gitignore`. Only the code is in the repo.

## Known limits (version 1)

- Old Office formats (`.doc`, `.ppt`) are listed and searchable by name, but their content is not read. Save them as `.docx` or `.pptx` to include the content.
- Scanned PDFs without a text layer get no summary.
- PowerPoint and Word previews need LibreOffice. Without it, they show a type badge. Excel files always show a badge.
- Move to Trash on a OneDrive file also removes it from OneDrive (it goes to the OneDrive recycle bin).
- "Show in Finder" only works when the app runs on your own Mac.

## Later: running it for the team

The code is set up so this needs settings changes, not a rewrite:

- Run it on a Linux server (ideally with a GPU for speed) with Ollama installed next to it.
- Set `HOST=0.0.0.0` and put it behind the company's login (Microsoft Entra ID) and HTTPS. **Do not open it to a network without a login in front of it.**
- Point `LIBRARY_PATHS` at a synced copy of the SharePoint library, or add a SharePoint sync step using Microsoft Graph.
- For many users, the database can move from SQLite to PostgreSQL (only `app/db.py` changes).
- Package it with Docker so IT can deploy it with one command.

## Files

```
VERSION          current version number
CHANGELOG.md     what changed in each version
app/config.py    settings
app/extract.py   reads text and makes thumbnails and slide previews (no AI)
app/ai.py        talks to the local AI (Ollama)
app/indexer.py   finds new, changed and removed files
app/search.py    keyword search plus meaning search
app/db.py        the index database (SQLite)
app/server.py    web server and API
static/index.html  the search page
```
