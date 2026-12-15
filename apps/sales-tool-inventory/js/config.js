// App configuration. Bump appVersion on every change set: it shows in the header and is
// added to the script and style links in index.html so browsers load the new files.
window.STI_CONFIG = {
  appVersion: "1.0.0",
  // The one shared data file, inside the synced Teams folder (FutureFit, Track 5).
  dataFile: "sales-tool-inventory.json",
  // How often (seconds) the app checks the shared file for changes made by others.
  pollSeconds: 20,
};
