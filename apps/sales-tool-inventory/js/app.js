// Sales Tool Inventory: view and edit the lead-to-order tool inventory kept in one JSON file
// in the shared Teams folder. Every save reads the file again, merges record by record
// (newest change wins per record) and writes it back, so two people editing different
// records never lose each other's work.
(function () {
  const CFG = window.STI_CONFIG;
  const SH = window.STI_SHARE;
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- What each tab holds ----------
  // type: text | long | list:<listName> | date | bool. "table" marks the columns shown in the list.
  const SCHEMA = {
    tools: {
      title: "Tools", single: "tool", prefix: "T",
      fields: [
        { k: "id", l: "ID", table: true, w: 64 },
        { k: "tool", l: "Tool", table: true, req: true, w: 200 },
        { k: "status", l: "Status", t: "list:status", table: true },
        { k: "priority", l: "Priority", t: "list:priority", table: true },
        { k: "stage", l: "Sales stage", t: "list:stage", table: true },
        { k: "what", l: "What it does", t: "long", table: true, w: 280 },
        { k: "entity", l: "Entity / country", t: "multi:entity", table: true },
        { k: "businessOwner", l: "Business owner", table: true },
        { k: "itOwner", l: "IT owner" },
        { k: "vendor", l: "Vendor", table: true },
        { k: "dataSource", l: "Data source" },
        { k: "integration", l: "Integration", t: "list:integration" },
        { k: "overlaps", l: "Overlaps with", t: "long" },
        { k: "sources", l: "Sources", t: "long" },
        { k: "lastUpdated", l: "Last updated", t: "date" },
        { k: "notes", l: "Notes", t: "long" },
      ],
      filters: ["status", "stage", "priority"],
    },
    questions: {
      title: "Open questions", single: "question",
      fields: [
        { k: "question", l: "Question", t: "long", table: true, req: true, w: 380 },
        { k: "about", l: "About", table: true },
        { k: "askWho", l: "Ask who", table: true },
        { k: "status", l: "Status", t: "list:questionStatus", table: true },
        { k: "raisedOn", l: "Raised on", t: "date", table: true },
        { k: "answer", l: "Answer", t: "long", table: true, w: 280 },
      ],
      filters: ["status"],
    },
    contacts: {
      title: "Contacts", single: "contact",
      fields: [
        { k: "name", l: "Name", table: true, req: true },
        { k: "role", l: "Role / team", table: true },
        { k: "entity", l: "Entity / country", table: true },
        { k: "area", l: "Area they cover", table: true },
        { k: "status", l: "Status", t: "list:contactStatus", table: true },
        { k: "lastContact", l: "Last contact", t: "date", table: true },
        { k: "askedFor", l: "What we asked them for", t: "long" },
        { k: "notes", l: "Notes", t: "long" },
      ],
      filters: ["status"],
    },
    sources: {
      title: "Sources log", single: "source",
      fields: [
        { k: "date", l: "Date received", t: "date", table: true },
        { k: "from", l: "From", table: true },
        { k: "format", l: "Format", table: true },
        { k: "summary", l: "Summary", t: "long", table: true, req: true, w: 380 },
        { k: "toolsTouched", l: "Tools touched (IDs)", table: true },
        { k: "processed", l: "Processed", t: "bool", table: true },
      ],
      filters: [],
    },
  };
  const LIST_LABELS = { entity: "Entity / country", status: "Tool status", priority: "Priority", stage: "Sales stage", integration: "Integration", contactStatus: "Contact status", questionStatus: "Question status" };
  // Used when the data file has no list yet for a dropdown.
  const DEFAULT_LISTS = { entity: ["All D&D countries", "All DSE", "Belgium", "Netherlands", "Luxembourg", "Switzerland", "Spain", "Benelux", "Orange Business (group)"] };
  const listOf = (name) => (data.lists && data.lists[name]) || DEFAULT_LISTS[name] || [];
  // A multi-value field is stored as text, values separated by ", ".
  const splitMulti = (v) => String(v || "").split(",").map((x) => x.trim()).filter(Boolean);
  const PILL = { // colors for list values, by meaning
    Active: "green", "New initiative": "blue", "Under construction": "yellow", "Being replaced": "orange", "End of life": "red",
    High: "red", Medium: "orange", Low: "gray", Open: "red", Asked: "yellow", Answered: "green",
    Integrated: "green", "Partly integrated": "yellow", Manual: "orange", None: "red", "To investigate": "gray",
    Lead: "blue", Opportunity: "blue", "Design and pricing": "purple", "Proposal and approval": "purple", "Order handover": "orange",
    "Billing and contracting": "red", "Cross-cutting": "gray", Recruitement: "yellow", Reporting: "green",
    "To contact": "gray", Contacted: "blue", "Meeting booked": "purple", "Waiting for input": "yellow", Done: "green",
  };

  // ---------- State ----------
  let data = null;        // the merged dataset
  let dir = null;         // folder handle
  let fileStamp = 0;      // lastModified of the file as we last read or wrote it
  let readOnly = false;   // opened from a file, not the shared folder
  let tab = localStorage.getItem("sti:tab") || "overview";
  const filt = {};        // per tab: { q, <field>: value }
  let sortBy = {};        // per tab: { k, dir }
  let busy = false;

  const user = () => localStorage.getItem("sti:user") || "";
  const nowIso = () => new Date().toISOString();
  const today = () => new Date().toISOString().slice(0, 10);
  const live = (coll) => (data[coll] || []).filter((r) => !r.deleted);

  // ---------- Merge ----------
  const stampOf = (r) => Date.parse((r && r.updatedAt) || "") || 0;
  function mergeColl(a, b) {
    const map = new Map();
    for (const r of a || []) map.set(r.key, r);
    for (const r of b || []) {
      const o = map.get(r.key);
      if (!o || stampOf(r) > stampOf(o)) map.set(r.key, r);
    }
    return [...map.values()];
  }
  function merge(disk, mine) {
    if (!disk) return mine;
    const out = { ...disk };
    for (const c of Object.keys(SCHEMA)) out[c] = mergeColl(disk[c], mine[c]);
    const newer = (Date.parse(mine.listsUpdatedAt || "") || 0) > (Date.parse(disk.listsUpdatedAt || "") || 0);
    out.lists = newer ? mine.lists : disk.lists;
    out.listsUpdatedAt = newer ? mine.listsUpdatedAt : disk.listsUpdatedAt;
    return out;
  }

  // ---------- Load and save ----------
  async function load(quiet) {
    const r = await SH.readJson(dir, CFG.dataFile);
    if (!r.data) throw new Error(`"${CFG.dataFile}" was not found in the folder "${dir.name}". Pick the Track 5 folder that holds it.`);
    if (r.data.app !== "sales-tool-inventory") throw new Error(`"${CFG.dataFile}" does not look like an inventory file.`);
    data = r.data; fileStamp = r.lastModified;
    if (!quiet) toast("Loaded the latest inventory");
    render();
  }

  // Apply a change to one record, then merge with what is on disk and write.
  async function commit(mutate, msg) {
    if (readOnly || !dir) { toast("This copy is read only. Connect to the shared folder to make changes.", true); return false; }
    if (busy) { toast("Still saving, try again in a second.", true); return false; }
    busy = true; setSync("Saving...");
    try {
      const disk = (await SH.readJson(dir, CFG.dataFile)).data;
      const mine = JSON.parse(JSON.stringify(data));
      mutate(mine);
      const merged = merge(disk, mine);
      merged.savedAt = nowIso(); merged.savedBy = user();
      fileStamp = await SH.writeJson(dir, CFG.dataFile, merged);
      data = merged;
      toast(msg || "Saved");
      render();
      return true;
    } catch (e) {
      toast("Could not save: " + (e.message || e), true);
      return false;
    } finally { busy = false; setSync(); }
  }

  // Check now and then whether someone else saved; reload when nothing is open.
  setInterval(async () => {
    if (!dir || readOnly || busy || document.hidden || $("#modal:not(.hidden)")) return;
    try {
      const lm = await SH.lastModified(dir, CFG.dataFile);
      if (lm && lm !== fileStamp) {
        const r = await SH.readJson(dir, CFG.dataFile);
        data = r.data; fileStamp = r.lastModified;
        render();
        toast(`Updated by ${data.savedBy || "someone"}`);
      }
    } catch (e) { /* folder busy or offline, try next time */ }
  }, CFG.pollSeconds * 1000);

  // ---------- Startup ----------
  async function start() {
    $("#app-version").textContent = "v" + CFG.appVersion;
    $("#gate-version").textContent = "v" + CFG.appVersion;
    if (!user()) await askName();
    $("#user-name").textContent = user();
    if (!SH.supported()) { gate("unsupported"); return; }
    const saved = await SH.savedFolder();
    if (saved && (await SH.hasPerm(saved))) {
      dir = saved;
      try { await load(true); showApp(); return; } catch (e) { gate("error", e.message); return; }
    }
    gate(saved ? "reconnect" : "connect", saved && saved.name);
  }

  function gate(mode, info) {
    $("#gate").classList.remove("hidden");
    $("#app").classList.add("hidden");
    const t = $("#gate-text"), btn = $("#gate-connect"), other = $("#gate-other");
    btn.classList.remove("hidden"); other.classList.add("hidden");
    if (mode === "connect") {
      t.innerHTML = `First time on this computer? Click below and pick the synced Teams folder <b>FutureFit &gt; Track 5</b> that holds <code>${esc(CFG.dataFile)}</code>.`;
      btn.textContent = "Connect to shared folder...";
    } else if (mode === "reconnect") {
      t.innerHTML = `Click to give the app access to <b>${esc(info)}</b> again. Your browser asks this once per visit.`;
      btn.textContent = "Open inventory"; other.classList.remove("hidden");
    } else if (mode === "unsupported") {
      t.innerHTML = `This browser cannot open the shared folder. Please use <b>Chrome</b> or <b>Edge</b>. You can still view a copy of the file (read only).`;
      btn.classList.add("hidden");
    } else {
      t.innerHTML = `<span class="err">${esc(info)}</span>`;
      btn.textContent = "Pick another folder..."; btn.dataset.mode = "pick";
      return;
    }
    btn.dataset.mode = mode === "reconnect" ? "reconnect" : "pick";
  }

  $("#gate-connect").onclick = async () => {
    try {
      if ($("#gate-connect").dataset.mode === "reconnect") {
        const saved = await SH.savedFolder();
        if (!(await SH.ensurePerm(saved))) return;
        dir = saved;
      } else {
        dir = await SH.chooseFolder();
      }
      readOnly = false;
      await load(true); showApp();
    } catch (e) {
      if (e && e.name === "AbortError") return;
      gate("error", e.message || String(e));
    }
  };
  $("#gate-other").onclick = async () => { try { dir = await SH.chooseFolder(); await load(true); showApp(); } catch (e) { if (e.name !== "AbortError") gate("error", e.message); } };
  $("#gate-file").onclick = () => $("#file-input").click();
  $("#file-input").onchange = async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== "sales-tool-inventory") throw new Error("This is not an inventory file.");
      data = d; readOnly = true; dir = null; showApp(); render();
    } catch (e) { gate("error", e.message); }
  };

  function showApp() {
    $("#gate").classList.add("hidden");
    $("#app").classList.remove("hidden");
    setSync();
    render();
  }
  function setSync(text) {
    const p = $("#sync");
    if (text) { p.textContent = text; p.className = "pill pill-yellow"; return; }
    if (readOnly) { p.textContent = "Read only copy"; p.className = "pill pill-orange"; return; }
    p.textContent = dir ? `Shared: ${dir.name}` : "Not connected"; p.className = dir ? "pill pill-green" : "pill pill-red";
    p.title = data ? `Last saved ${fmtStamp(data.savedAt)} by ${data.savedBy || "?"}` : "";
  }
  const fmtStamp = (s) => (s ? new Date(s).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "-");

  // ---------- Rendering ----------
  document.querySelectorAll(".tab").forEach((b) => (b.onclick = () => { tab = b.dataset.tab; localStorage.setItem("sti:tab", tab); render(); }));

  function render() {
    if (!data) return;
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    const counts = { tools: live("tools").length, questions: live("questions").filter((q) => q.status !== "Answered").length, contacts: live("contacts").length, sources: live("sources").length };
    for (const k in counts) { const el = $(`.tab[data-tab="${k}"] .count`); if (el) el.textContent = counts[k]; }
    setSync();
    const main = $("#main");
    if (tab === "overview") main.innerHTML = overview();
    else if (tab === "settings") main.innerHTML = settings();
    else main.innerHTML = listView(tab);
    wire();
  }

  function pill(v) { return v ? `<span class="pill pill-${PILL[v] || "gray"}">${esc(v)}</span>` : ""; }

  function overview() {
    const t = live("tools");
    const groupCount = (k) => { const m = {}; t.forEach((r) => { const vals = k === "entity" ? splitMulti(r[k]) : [r[k]].filter(Boolean); (vals.length ? vals : ["(not set)"]).forEach((v) => (m[v] = (m[v] || 0) + 1)); }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const card = (title, k) => `<div class="card"><h3>${title}</h3>${groupCount(k).map(([v, n]) => `<div class="bar-row"><button class="link go" data-go="tools" data-f="${k}" data-v="${esc(v)}">${v === "(not set)" ? '<span class="muted">(not set)</span>' : esc(v)}</button><span class="bar"><span style="width:${(n / Math.max(1, t.length)) * 100}%"></span></span><b>${n}</b></div>`).join("")}</div>`;
    const openQ = live("questions").filter((q) => q.status !== "Answered");
    const high = t.filter((r) => r.priority === "High");
    const gaps = t.filter((r) => !r.stage || !r.what || !r.businessOwner || r.businessOwner === "?");
    return `
      <div class="kpis">
        <div class="kpi"><span>${t.length}</span>tools</div>
        <div class="kpi"><span>${t.filter((r) => r.status === "Active").length}</span>active</div>
        <div class="kpi"><span>${t.filter((r) => r.status === "New initiative").length}</span>new initiatives</div>
        <div class="kpi"><span>${openQ.length}</span>open questions</div>
        <div class="kpi"><span>${gaps.length}</span>tools missing basics</div>
      </div>
      <div class="grid">
        ${card("By sales stage", "stage")}
        ${card("By status", "status")}
        ${card("By entity / country", "entity")}
        <div class="card"><h3>High priority</h3>${high.length ? high.map((r) => `<div class="li"><button class="link edit" data-coll="tools" data-key="${r.key}">${esc(r.id)} ${esc(r.tool)}</button> ${pill(r.status)}</div>`).join("") : '<p class="muted">None yet.</p>'}
          <h3 style="margin-top:16px">Missing basics</h3><p class="muted small">No sales stage, description or business owner.</p>
          ${gaps.slice(0, 12).map((r) => `<div class="li"><button class="link edit" data-coll="tools" data-key="${r.key}">${esc(r.id)} ${esc(r.tool)}</button></div>`).join("")}${gaps.length > 12 ? `<p class="muted small">and ${gaps.length - 12} more</p>` : ""}
        </div>
      </div>
      <p class="muted small">Last saved ${fmtStamp(data.savedAt)} by ${esc(data.savedBy || "?")}.</p>`;
  }

  function cellHtml(f, v) {
    if (f.t === "bool") return v ? "&#10003;" : "";
    if (f.t && f.t.startsWith("list:")) return pill(v);
    if (f.t && f.t.startsWith("multi:")) return splitMulti(v).map((x) => `<span class="pill pill-gray">${esc(x)}</span>`).join(" ");
    return esc(v);
  }

  function rowsFor(coll) {
    const S = SCHEMA[coll], F = filt[coll] || {};
    let rows = live(coll);
    const q = (F.q || "").toLowerCase().trim();
    if (q) rows = rows.filter((r) => S.fields.some((f) => String(r[f.k] == null ? "" : r[f.k]).toLowerCase().includes(q)));
    for (const k of S.filters) if (F[k]) rows = rows.filter((r) => (F[k] === "(not set)" ? !r[k] : r[k] === F[k]));
    if (F.entity) rows = rows.filter((r) => (F.entity === "(not set)" ? !splitMulti(r.entity).length : splitMulti(r.entity).includes(F.entity)));
    const so = sortBy[coll];
    if (so) rows = rows.slice().sort((a, b) => String(a[so.k] == null ? "" : a[so.k]).localeCompare(String(b[so.k] == null ? "" : b[so.k]), "en", { numeric: true }) * so.dir);
    return rows;
  }

  function listView(coll) {
    const S = SCHEMA[coll], F = filt[coll] || (filt[coll] = {});
    const cols = S.fields.filter((f) => f.table);
    const rows = rowsFor(coll);
    const sel = (k, label, opts) => `<label class="flt">${label}<select data-filter="${k}"><option value="">All</option>${opts.map((o) => `<option ${F[k] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}<option ${F[k] === "(not set)" ? "selected" : ""}>(not set)</option></select></label>`;
    const filters = S.filters.map((k) => { const f = S.fields.find((x) => x.k === k); return sel(k, f.l, listOf(f.t.slice(5))); }).join("")
      + (coll === "tools" ? sel("entity", "Entity", [...new Set([...listOf("entity"), ...live("tools").flatMap((r) => splitMulti(r.entity))])]) : "");
    const so = sortBy[coll] || {};
    return `
      <div class="toolbar">
        <input type="search" id="q" placeholder="Search ${S.title.toLowerCase()}..." value="${esc(F.q || "")}" />
        ${filters}
        <span class="spacer"></span>
        <span class="muted small">${rows.length} shown</span>
        <button class="secondary" id="csv">Export CSV</button>
        <button class="primary" id="add" ${readOnly ? "disabled" : ""}>+ Add ${S.single}</button>
      </div>
      <div class="table-wrap"><table>
        <thead><tr>${cols.map((f) => `<th data-sort="${f.k}" style="${f.w ? `min-width:${f.w}px` : ""}">${esc(f.l)}${so.k === f.k ? (so.dir > 0 ? " &#9650;" : " &#9660;") : ""}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((r) => `<tr class="edit" data-coll="${coll}" data-key="${r.key}">${cols.map((f) => `<td class="${f.t === "long" ? "long" : ""}">${cellHtml(f, r[f.k])}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${cols.length}" class="muted">Nothing matches.</td></tr>`}</tbody>
      </table></div>`;
  }

  function settings() {
    return `<div class="card narrow"><h3>Your name</h3>
        <p class="muted small">Shown as "saved by" on your changes.</p>
        <div class="row"><input id="set-name" value="${esc(user())}" /><button class="secondary" id="save-name">Save name</button></div></div>
      <div class="card narrow"><h3>Dropdown lists</h3>
        <p class="muted small">One value per line. Renaming a value here does not change records that already use the old value.</p>
        ${Object.entries(LIST_LABELS).map(([k, l]) => `<label class="lbl">${l}</label><textarea data-list="${k}" rows="${listOf(k).length + 1}" ${readOnly ? "disabled" : ""}>${esc(listOf(k).join("\n"))}</textarea>`).join("")}
        <button class="primary" id="save-lists" ${readOnly ? "disabled" : ""}>Save lists</button></div>
      <div class="card narrow"><h3>Shared folder</h3>
        <p class="small">${dir ? `Connected to <b>${esc(dir.name)}</b>, file <code>${esc(CFG.dataFile)}</code>.` : "Not connected."}</p>
        <button class="secondary" id="change-folder">Connect to another folder...</button>
        <button class="secondary" id="backup">Download a backup copy</button></div>`;
  }

  // ---------- Events ----------
  function wire() {
    document.querySelectorAll(".edit").forEach((el) => (el.onclick = () => openForm(el.dataset.coll, el.dataset.key)));
    document.querySelectorAll(".go").forEach((el) => (el.onclick = () => { tab = el.dataset.go; filt[tab] = { [el.dataset.f]: el.dataset.v }; render(); }));
    const q = $("#q");
    if (q) q.oninput = () => { filt[tab].q = q.value; const pos = q.selectionStart; render(); const n = $("#q"); n.focus(); n.setSelectionRange(pos, pos); };
    document.querySelectorAll("[data-filter]").forEach((s) => (s.onchange = () => { filt[tab][s.dataset.filter] = s.value; render(); }));
    document.querySelectorAll("th[data-sort]").forEach((th) => (th.onclick = () => { const k = th.dataset.sort, cur = sortBy[tab]; sortBy[tab] = { k, dir: cur && cur.k === k ? -cur.dir : 1 }; render(); }));
    const add = $("#add"); if (add) add.onclick = () => openForm(tab, null);
    const csv = $("#csv"); if (csv) csv.onclick = () => exportCsv(tab);
    const sn = $("#save-name"); if (sn) sn.onclick = () => { const v = $("#set-name").value.trim(); if (!v) return; localStorage.setItem("sti:user", v); $("#user-name").textContent = v; toast("Name saved"); };
    const sl = $("#save-lists"); if (sl) sl.onclick = () => {
      const lists = {}; document.querySelectorAll("[data-list]").forEach((t) => (lists[t.dataset.list] = [...new Set(t.value.split("\n").map((s) => s.trim()).filter(Boolean))]));
      commit((d) => { d.lists = lists; d.listsUpdatedAt = nowIso(); }, "Lists saved");
    };
    const cf = $("#change-folder"); if (cf) cf.onclick = async () => { try { dir = await SH.chooseFolder(); readOnly = false; await load(); } catch (e) { if (e.name !== "AbortError") toast(e.message, true); } };
    const bk = $("#backup"); if (bk) bk.onclick = () => download(`sales-tool-inventory-backup-${today()}.json`, JSON.stringify(data, null, 2), "application/json");
  }

  // ---------- Edit form ----------
  function nextToolId() {
    const n = live("tools").map((r) => parseInt(String(r.id || "").replace(/\D/g, ""), 10)).filter((x) => !isNaN(x));
    return "T" + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0");
  }

  function openForm(coll, key) {
    const S = SCHEMA[coll];
    const rec = key ? data[coll].find((r) => r.key === key) : null;
    const v = rec ? { ...rec } : {};
    if (!rec) {
      if (coll === "tools") { v.id = nextToolId(); v.lastUpdated = today(); }
      if (coll === "questions") { v.status = "Open"; v.raisedOn = today(); }
      if (coll === "sources") { v.date = today(); v.from = user(); }
      if (coll === "contacts") v.status = "To contact";
    }
    const input = (f) => {
      const val = v[f.k] == null ? "" : v[f.k], dis = readOnly ? "disabled" : "";
      if (f.t === "long") return `<textarea name="${f.k}" rows="3" ${dis}>${esc(val)}</textarea>`;
      if (f.t === "date") return `<input type="date" name="${f.k}" value="${esc(val)}" ${dis} />`;
      if (f.t === "bool") return `<input type="checkbox" name="${f.k}" ${val ? "checked" : ""} ${dis} />`;
      if (f.t && f.t.startsWith("list:")) {
        const opts = listOf(f.t.slice(5)).slice();
        if (val && !opts.includes(val)) opts.push(val);
        return `<select name="${f.k}" ${dis}><option value=""></option>${opts.map((o) => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
      }
      if (f.t && f.t.startsWith("multi:")) {
        const cur = splitMulti(val), opts = listOf(f.t.slice(6)).slice();
        cur.forEach((x) => { if (!opts.includes(x)) opts.push(x); });
        return `<div class="checks" data-multi="${f.k}">${opts.map((o) => `<label class="chk"><input type="checkbox" value="${esc(o)}" ${cur.includes(o) ? "checked" : ""} ${dis} />${esc(o)}</label>`).join("")}</div>`;
      }
      return `<input name="${f.k}" value="${esc(val)}" ${dis} />`;
    };
    $("#modal-body").innerHTML = `
      <h2>${rec ? esc(rec.tool || rec.name || S.single) : "New " + S.single}</h2>
      ${rec && rec.updatedAt ? `<p class="muted small">Last changed ${fmtStamp(rec.updatedAt)} by ${esc(rec.updatedBy || "?")}</p>` : ""}
      <form id="frm">${S.fields.map((f) => { const tag = f.t && f.t.startsWith("multi:") ? "div" : "label"; return `<${tag} class="fld ${f.t === "long" || tag === "div" ? "full" : ""}"><span>${esc(f.l)}${f.req ? " *" : ""}</span>${input(f)}</${tag}>`; }).join("")}</form>
      <div class="form-actions">
        ${rec && !readOnly ? '<button class="danger" id="del">Delete</button>' : ""}
        <span class="spacer"></span>
        <button class="secondary" id="cancel">${readOnly ? "Close" : "Cancel"}</button>
        ${readOnly ? "" : '<button class="primary" id="ok">Save</button>'}
      </div>`;
    $("#modal").classList.remove("hidden");
    $("#cancel").onclick = closeForm;
    const del = $("#del");
    if (del) del.onclick = async () => {
      if (!confirm(`Delete this ${S.single}? Everyone using the inventory will no longer see it.`)) return;
      const ok = await commit((d) => { const r = d[coll].find((x) => x.key === key); r.deleted = true; r.updatedAt = nowIso(); r.updatedBy = user(); }, "Deleted");
      if (ok) closeForm();
    };
    const okb = $("#ok");
    if (okb) okb.onclick = async () => {
      const fd = {}; const frm = $("#frm");
      for (const f of S.fields) {
        if (f.t && f.t.startsWith("multi:")) { fd[f.k] = [...frm.querySelectorAll(`[data-multi="${f.k}"] input:checked`)].map((c) => c.value).join(", ") || null; continue; }
        const el = frm.elements[f.k];
        fd[f.k] = f.t === "bool" ? el.checked : (el.value.trim() || null);
      }
      const miss = S.fields.find((f) => f.req && !fd[f.k]);
      if (miss) { toast(`"${miss.l}" is required.`, true); return; }
      if (coll === "tools") {
        const dup = live("tools").find((r) => r.id && r.id === fd.id && r.key !== key);
        if (dup && !confirm(`${fd.id} is already used by "${dup.tool}". Save anyway?`)) return;
        if (rec) fd.lastUpdated = today();
      }
      const stamp = { updatedAt: nowIso(), updatedBy: user() };
      const ok = await commit((d) => {
        if (rec) { const i = d[coll].findIndex((x) => x.key === key); d[coll][i] = { ...d[coll][i], ...fd, ...stamp }; }
        else d[coll].push({ key: "k-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ...fd, ...stamp });
      }, rec ? "Saved" : "Added");
      if (ok) closeForm();
    };
  }
  function closeForm() { $("#modal").classList.add("hidden"); }
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeForm(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeForm(); });

  // ---------- Small helpers ----------
  function askName() {
    return new Promise((resolve) => {
      $("#name-modal").classList.remove("hidden");
      const go = () => { const v = $("#name-input").value.trim(); if (!v) return; localStorage.setItem("sti:user", v); $("#name-modal").classList.add("hidden"); resolve(); };
      $("#name-ok").onclick = go;
      $("#name-input").onkeydown = (e) => { if (e.key === "Enter") go(); };
      $("#name-input").focus();
    });
  }
  function exportCsv(coll) {
    const fields = SCHEMA[coll].fields;
    const q = (s) => `"${String(s == null ? "" : s).replace(/"/g, '""')}"`;
    const lines = [fields.map((f) => q(f.l)).join(",")].concat(rowsFor(coll).map((r) => fields.map((f) => q(f.t === "bool" ? (r[f.k] ? "Yes" : "") : r[f.k])).join(",")));
    download(`${coll}-${today()}.csv`, "﻿" + lines.join("\r\n"), "text/csv");
  }
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  let toastTimer;
  function toast(msg, bad) {
    const t = $("#toast"); t.textContent = msg; t.className = "toast" + (bad ? " bad" : "");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), bad ? 6000 : 2500);
  }
  $("#refresh").onclick = async () => { if (dir && !readOnly) { try { await load(); } catch (e) { toast(e.message, true); } } };

  window.STI_APP = { _merge: merge }; // exposed for tests
  start();
})();
