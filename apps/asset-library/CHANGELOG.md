# Asset Library changelog

Version numbers: the first number changes for big changes that need extra steps, the second for new features, the third for fixes.

## 1.6.1 (8 Dec 2026)
- Fix: "online only" OneDrive files can now be downloaded and indexed by the background app
- Files that cannot be read now show up under "Untagged files" with the reason, instead of only in the log
- Safer clean-up: a file is only removed from the index after checking it is really gone from the disk
- The AI tries again with a shorter, cleaned-up text when its first answer fails
- Backup PDF reader for very large PDFs
- "Waiting for AI" is now "need attention"; click it to see those files

## 1.6.0 (8 Dec 2026)
- Settings panel: add and remove library folders, exclude subfolders, choose the upload folder
- Upload button and drag and drop: files are copied into the upload folder and indexed right away
- HTML files are indexed (shown as "Web pages"); image folders of saved web pages are skipped
- Version number shown in the page

## 1.5.0 (7 Dec 2026)
- "Untagged files" filter, with a "Try again now" button for files that had a problem

## 1.4.0 (7 Dec 2026)
- Created, Modified and Added dates on every file
- Sort by date and filter by period (last 7 days, 30 days, 12 months, older)

## 1.3.0 (4 Dec 2026)
- Move to Trash from the file panel (never a permanent delete)

## 1.2.0 (4 Dec 2026)
- Runs in the background and starts at login (install-background.sh)
- Excluded folders
- Folders that are temporarily offline keep their files in the index
- Fix: a restart no longer blocks the next indexing run

## 1.1.0 (4 Dec 2026)
- Previews of the first slide or page for PowerPoint, Word and PDF
- Backup PowerPoint reader for decks the normal reader cannot open

## 1.0.0 (4 Dec 2026)
- First version: indexes a folder, writes a synopsis and tags with a local AI model, keyword and meaning search
