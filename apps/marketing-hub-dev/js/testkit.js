// Test kit (DEV only): packs the files of the connected test folder into one zip that a tester
// can unzip on their own computer and connect to from the dev link. Every password in the kit is
// set back to 1234, so testers can log in as any user and never get the real passwords.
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
        </div>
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
      "How to install",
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
      "- To start again with clean data: in the app, Settings > Data & sharing > Clear all local",
      "  data, then unzip the kit again over the old folder and connect to it.",
      "- If you already tested before with another kit, clear the local data first (see above).",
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

  function wire(root) {
    const b = root.querySelector("#tk-make");
    if (!b) return;
    b.onclick = async () => {
      b.disabled = true;
      try { await makeKit(root); }
      catch (e) { console.error(e); S.toast("Could not make the test kit: " + e.message, "error"); }
      finally { b.disabled = false; }
    };
  }

  window.MB_TESTKIT = { cardHtml, wire };
})();
