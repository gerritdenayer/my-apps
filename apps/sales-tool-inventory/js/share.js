// Shared folder access with the browser File System Access API (Chrome and Edge only).
// Each person picks the synced Teams folder once. The folder handle is remembered in
// IndexedDB, so later visits only need one click to confirm access. Same approach as
// Marketing Hub (apps/marketing-hub/js/share.js).
(function () {
  const DB_NAME = "sti_share";
  const STORE = "handles";

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idb(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const rq = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(rq && rq.result);
      tx.onerror = () => reject(tx.error);
    });
  }

  const supported = () => typeof window.showDirectoryPicker === "function";

  async function chooseFolder() {
    const handle = await window.showDirectoryPicker({ id: "sti-shared", mode: "readwrite" });
    await idb("readwrite", (s) => s.put(handle, "dir"));
    return handle;
  }
  async function savedFolder() {
    try { return (await idb("readonly", (s) => s.get("dir"))) || null; } catch (e) { return null; }
  }
  async function forgetFolder() { return idb("readwrite", (s) => s.delete("dir")); }

  // Permission check without a prompt (safe on page load).
  async function hasPerm(handle) {
    if (!handle) return false;
    try { return (await handle.queryPermission({ mode: "readwrite" })) === "granted"; }
    catch (e) { return false; }
  }
  // Permission check that may prompt; needs a click from the user.
  async function ensurePerm(handle) {
    if (!handle) return false;
    if (await hasPerm(handle)) return true;
    return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
  }

  async function readJson(dir, name) {
    try {
      const file = await (await dir.getFileHandle(name)).getFile();
      const text = await file.text();
      return { data: text.trim() ? JSON.parse(text) : null, lastModified: file.lastModified };
    } catch (e) {
      if (e && e.name === "NotFoundError") return { data: null, lastModified: 0 };
      throw e;
    }
  }
  async function writeJson(dir, name, obj) {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(JSON.stringify(obj, null, 2));
    await w.close();
    return (await fh.getFile()).lastModified;
  }
  async function lastModified(dir, name) {
    try { return (await (await dir.getFileHandle(name)).getFile()).lastModified; }
    catch (e) { return 0; }
  }

  window.STI_SHARE = { supported, chooseFolder, savedFolder, forgetFolder, hasPerm, ensurePerm, readJson, writeJson, lastModified };
})();
