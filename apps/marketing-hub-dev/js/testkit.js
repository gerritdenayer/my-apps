// Test kit (DEV only): packs the files of the connected test folder into one zip that a tester
// can unzip on their own computer and connect to from the dev link. Every password in the kit is
// set back to 1234, so testers can log in as any user and never get the real passwords.
// "Install test kit" does the unzipping for the tester: it reads the zip, creates the
// MarketingHub-TEST folder where they choose, writes the files, connects the app to it and
// replaces the data in this browser with the kit's data.
(function () {
  const S = window.MB_STATE;
  const SH = window.MB_SHARE;
  const KIT_FOLDER = "MarketingHub-TEST";
  const SETUP_FILE = "marketing-hub-setup.json";
  const PW_FILE = "marketing-hub-passwords.json";
  // Only the files the app itself reads. OneDrive conflict copies (with a computer name added)
  // and any other file in the folder are left out.
  const KEEP = /^marketing-hub-(setup|passwords|inbox|budget-events(-(\d{4}|undated))?)\.json$/;

  function isDev() { return !!(window.MB_CONFIG && window.MB_CONFIG.env === "dev"); }
  function canUse() {
    return isDev() && !!(window.MB_AUTH && window.MB_AUTH.canSeeSettings && window.MB_AUTH.canSeeSettings());
  }

  function cardHtml() {
    if (!canUse()) return "";
    return `
      <div class="card" id="tk-card">
        <h2>Test kit for testers (DEV only)</h2>
        <p class="muted small" style="margin-top:0">Makes one zip with a copy of the test data in your connected test folder, so a tester can try the dev version on their own computer. All passwords in the kit are set to 1234: testers log in as any user with 1234 and never get the real passwords. Your own folder and data are not changed.</p>
        <div id="tk-status" class="muted small" style="margin:6px 0 10px"></div>
        <div class="actions" style="justify-content:flex-start; flex-wrap:wrap; gap:8px;">
          <button class="primary" id="tk-make">Make test kit (zip)</button>
          <button class="secondary" id="tk-install">Install a test kit (zip)...</button>
        </div>
        <p class="muted small" style="margin:8px 0 0">Install reads a kit, creates the MarketingHub-TEST folder where you choose, connects to it and replaces the data in this browser with the kit's data. Testers find the same option on the login screen.</p>
      </div>`;
  }

  async function sha256(str) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function randomSalt() {
    const a = new Uint8Array(16); crypto.getRandomValues(a);
    return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // A new salt and the hash of 1234 for one user, the way the app checks passwords.
  async function defaultPw(stamp) {
    const salt = randomSalt();
    const appSalt = (window.MB_CONFIG && window.MB_CONFIG.pinSalt) || "";
    const pw = (window.MB_AUTH && window.MB_AUTH.DEFAULT_PASSWORD) || "1234";
    return { pwSalt: salt, pwHash: await sha256(appSalt + salt + pw), mustChangePassword: false, pwChangedAt: stamp };
  }

  function readme(files, by, when) {
    const link = location.origin + location.pathname;
    return [
      "Marketing Hub - test kit",
      "",
      "Made by " + (by || "an admin") + " on " + when + ".",
      "This is a copy of test data. It is not the team's real data, so you can change anything.",
      "",
      "Easiest way (no unzipping)",
      "1. Open the test version of the app in Chrome or Edge (Safari and Firefox do not work):",
      "   " + link,
      "2. On the login screen, click 'Install the test kit (zip)...' and pick this zip file.",
      "3. Pick where to put the test data, for example Documents. The app creates the",
      "   " + KIT_FOLDER + " folder there and connects to it.",
      "4. Pick any name and log in with password 1234.",
      "",
      "By hand (if you prefer)",
      "1. Unzip this file. You get a folder called " + KIT_FOLDER + ".",
      "   Put it anywhere on your computer, for example in Documents. Keep the name: the test",
      "   version only works with a folder whose name contains TEST.",
      "2. Open the test version of the app in Chrome or Edge (Safari and Firefox do not work):",
      "   " + link,
      "3. On the login screen, click 'Connect to shared folder...', pick the " + KIT_FOLDER,
      "   folder and allow the browser to view and edit files.",
      "4. Pick any name and log in with password 1234.",
      "",
      "Good to know",
      "- Everything you change is saved in that folder on your own computer only. Nobody else",
      "  sees it, and it never reaches the team's data.",
      "- To start again with clean data, or to use a newer kit: click 'Install the test kit",
      "  (zip)...' again and pick the same place. It replaces the old test data.",
      "",
      "Files in this kit: " + files.join(", "),
      "",
    ].join("\r\n");
  }

  async function makeKit(root) {
    const status = root.querySelector("#tk-status");
    const say = (t) => { if (status) status.textContent = t; };
    if (!window.JSZip) { S.toast("The zip library did not load. Check your internet connection and reload.", "error"); return; }
    const dir = SH && (await SH.savedFolder());
    if (!dir) { S.toast("Connect to the test folder first (Shared folder, above).", "error"); return; }
    if (!(await SH.ensurePerm(dir, "read"))) { S.toast("Access to the test folder was not granted.", "error"); return; }
    if (!/test/i.test(dir.name || "")) { S.toast(`"${dir.name}" is not a test folder. The test kit is only made from a folder whose name contains TEST.`, "error"); return; }

    say("Reading the test folder...");
    const names = (await SH.listFiles(dir)).filter((n) => KEEP.test(n)).sort();
    if (!names.includes(SETUP_FILE)) { S.toast("There is no setup file in the test folder. Publish the setup first.", "error"); say(""); return; }

    const stamp = new Date().toISOString();
    const files = {};
    for (const n of names) {
      const obj = await SH.readJson(dir, n);
      if (obj) files[n] = obj;
    }

    // Passwords: everyone 1234, in the setup and in the passwords file. The kit's stamp is newer
    // than anything a tester has, so 1234 wins on their computer.
    const setup = files[SETUP_FILE];
    const users = (setup.settings && setup.settings.users) || setup.users || [];
    const pwFile = { version: 1, users: {}, meta: { exportedAt: stamp, exportedBy: "test kit" } };
    for (const u of users) {
      Object.assign(u, await defaultPw(stamp));
      pwFile.users[u.id] = { name: u.name, pwSalt: u.pwSalt, pwHash: u.pwHash, mustChangePassword: false, pwChangedAt: stamp };
    }
    files[PW_FILE] = pwFile;

    const zip = new window.JSZip();
    const folder = zip.folder(KIT_FOLDER);
    const list = Object.keys(files).sort();
    list.forEach((n) => folder.file(n, JSON.stringify(files[n], null, 2)));
    const me = (S.state.data.settings.users || []).find((x) => x.id === S.actorId());
    const when = new Date().toLocaleString();
    zip.file("HOW-TO-TEST.txt", readme(list, me && me.name, when));

    say("Making the zip...");
    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
    const fname = "MarketingHub-test-kit-" + stamp.slice(0, 10) + ".zip";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    const nUsers = users.length;
    say(`Saved ${fname}: ${list.length} files, ${nUsers} users (all with password 1234). Send it with the instructions inside (HOW-TO-TEST.txt).`);
    S.toast("Test kit saved to your Downloads.", "success");
  }


  // ---- Install a kit (tester side) ----
  function pickZip() {
    return new Promise((resolve) => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = ".zip,application/zip"; inp.style.display = "none";
      inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); resolve(f || null); };
      inp.oncancel = () => { inp.remove(); resolve(null); };
      document.body.appendChild(inp); inp.click();
    });
  }
  // The kit's data files, by name, from wherever they sit in the zip.
  async function readKit(file) {
    const zip = await window.JSZip.loadAsync(file);
    const out = {};
    const entries = Object.values(zip.files).filter((f) => !f.dir);
    for (const f of entries) {
      const name = f.name.split("/").pop();
      if (!KEEP.test(name) || f.name.includes("__MACOSX")) continue;
      out[name] = JSON.parse(await f.async("string"));
    }
    return out;
  }
  async function hasKitFiles(dir) {
    try { return (await SH.listFiles(dir)).some((n) => KEEP.test(n)); } catch (e) { return false; }
  }

  // Returns { ok:true } when installed, null when cancelled, { error } on a problem.
  async function installKit() {
    if (!isDev()) return { error: "The test kit only works in the dev version." };
    if (!SH || !SH.supported()) return { error: "Installing a test kit needs Chrome or Edge on a computer." };
    if (!window.JSZip) return { error: "The zip library did not load. Check your internet connection and reload the page." };
    const file = await pickZip();
    if (!file) return null;
    let kit;
    try { kit = await readKit(file); }
    catch (e) { return { error: `"${file.name}" could not be read as a test kit: ${e.message}` }; }
    if (!kit[SETUP_FILE]) return { error: `"${file.name}" is not a Marketing Hub test kit (no ${SETUP_FILE} inside).` };

    const go = await S.confirmDialog(`Install the test kit "${file.name}"? Next, pick where to put the test data, for example your Documents folder. The app creates a folder called ${KIT_FOLDER} there, puts the test files in it and connects to it. The data in this browser is replaced by the kit's data. Nothing is sent anywhere.`);
    if (!go) return null;
    let parent;
    try { parent = await window.showDirectoryPicker({ id: "mbhub-kit", mode: "readwrite", startIn: "documents" }); }
    catch (e) { return (e && e.name === "AbortError") ? null : { error: "Could not open that folder: " + e.message }; }
    if (!(await SH.ensurePerm(parent, "readwrite"))) return { error: "The browser did not get permission to write in that folder." };

    // Picked the test folder itself (for example to reinstall): use it as it is.
    let target = parent;
    if (!/test/i.test(parent.name || "")) {
      try { target = await parent.getDirectoryHandle(KIT_FOLDER, { create: true }); }
      catch (e) { return { error: `Could not create the ${KIT_FOLDER} folder in "${parent.name}": ${e.message}. Pick another place, such as Documents.` }; }
    }
    if (await hasKitFiles(target)) {
      const again = await S.confirmDialog(`"${target.name}" already holds test data. Replace it with the data from the kit?`);
      if (!again) return null;
    }
    try {
      for (const name of Object.keys(kit).sort()) await SH.writeJson(target, name, kit[name]);
    } catch (e) { return { error: "Could not write the test files: " + e.message }; }

    // Start this browser clean, then load everything from the new folder.
    window.MB_API.clearAll();
    S.state.data = await window.MB_API.load();
    const res = await window.MB_DATA.connectShared(target);
    if (!res || res.error) return res || { error: "The test folder could not be connected." };
    await window.MB_API.save(S.state.data);
    return { ok: true, folder: target.name, where: target === parent ? "" : parent.name };
  }

  async function runInstall(onError) {
    const res = await installKit();
    if (!res) return;
    if (res.error) { onError ? onError(res.error) : S.toast(res.error, "error"); return; }
    S.toast(`Test kit installed in ${res.where ? res.where + " / " : ""}${res.folder}. Log in with any name and password 1234.`, "success");
    setTimeout(() => location.reload(), 1800);
  }

  // Login screen link (dev only).
  function wireLogin() {
    const wrap = document.getElementById("login-kit-wrap");
    const link = document.getElementById("login-kit");
    if (!wrap || !link || !isDev()) return;
    wrap.classList.remove("hidden");
    link.onclick = (e) => {
      e.preventDefault();
      const err = document.getElementById("login-error");
      runInstall((msg) => { if (err) { err.textContent = msg; err.classList.remove("hidden"); } else S.toast(msg, "error"); });
    };
  }

  function wire(root) {
    const b = root.querySelector("#tk-make");
    if (!b) return;
    b.onclick = async () => {
      b.disabled = true;
      try { await makeKit(root); }
      catch (e) { console.error(e); S.toast("Could not make the test kit: " + e.message, "error"); }
      finally { b.disabled = false; }
    };
    const i = root.querySelector("#tk-install");
    if (i) i.onclick = () => runInstall();
  }

  wireLogin();
  window.MB_TESTKIT = { cardHtml, wire, installKit };
})();
