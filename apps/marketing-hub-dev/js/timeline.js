// Campaigns & Timeline tab.
// Visual Gantt of campaigns/events from the shared data model (data.events).
// Each item links to its budget lines (data.activities with matching eventId),
// its partners, sponsorships, and content. Add/edit campaigns here; money is
// added as linked budget lines on the Budget tab.
(function () {
  const S = window.MB_STATE;
  const API = window.MB_API;

  const PALETTE = ["#ff7900", "#4bb4e6", "#50be87", "#a885d8", "#ffb000",
                   "#ff5e8a", "#00c1b2", "#9ad14b", "#e8762b", "#7d8fff"];
  // LABELW: the left column (item name, then entity and dates). PXDAY: day width when several
  // years are shown; one year (or less) is stretched to fill the screen width instead.
  const LABELW = 280, PXDAY = 3.6, ROWH = 38;

  // Where item names show: "chart" next to the bars (the classic look used in presentations),
  // "list" in the left column (name, entity and dates), or "both". Remembered per browser.
  const NAMES_KEY = "mb_tl_names";
  const loadNames = () => { try { const v = localStorage.getItem(NAMES_KEY); return ["chart", "list", "both"].includes(v) ? v : "chart"; } catch (e) { return "chart"; } };
  const view = { names: loadNames(), groupBy: "cluster", colorBy: "kind", kind: "all", scope: { m1: "", cluster: "", entityId: "" }, q: "", year: "", quarters: [], month: "", country: "", svp: [], vertical: [] };

  function ensureStyles() {
    if (document.getElementById("tl-styles")) return;
    const css = `
    #tab-timeline .tl-toolbar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;margin-bottom:12px}
    #tab-timeline .tl-toolbar{gap:10px 10px}
    #tab-timeline .tl-toolbar > div{min-width:0}
    #tab-timeline .tl-toolbar .grow{flex:1 1 140px;min-width:130px;max-width:260px}
    #tab-timeline .tl-toolbar #tl-group, #tab-timeline .tl-toolbar #tl-color{width:132px}
    #tab-timeline .tl-toolbar .grow{max-width:190px}
    #tab-timeline .tl-rowlabel{flex-direction:column;align-items:flex-start !important;justify-content:center;cursor:pointer;line-height:1.25}
    #tab-timeline .tl-rl-name{font-size:12.5px;font-weight:500;color:var(--fg-1f2937);max-width:100%;overflow:hidden;text-overflow:ellipsis}
    #tab-timeline .tl-rl-sub{font-size:11px;color:var(--fg-6b7280);max-width:100%;overflow:hidden;text-overflow:ellipsis}
    #tab-timeline .tl-rowlabel:hover .tl-rl-name{color:var(--fg-c2410c);text-decoration:underline}
    #tab-timeline .tl-rowlabel:hover .tl-rl-plain{color:var(--fg-1f2937);text-decoration:none}
    #tab-timeline .tl-rl-plain{font-weight:400;font-size:12px}
    #tab-timeline .tl-names{gap:4px;margin-left:8px}
    #tab-timeline .tl-nm{border:1px solid var(--bd-d1d5db);background:var(--bg-ffffff);border-radius:999px;padding:2px 10px;font:inherit;font-size:12px;color:var(--fg-374151);cursor:pointer}
    #tab-timeline .tl-nm.on{background:var(--bg-1f2937);border-color:var(--bd-1f2937);color:var(--fg-ffffff)}
    #tab-timeline.tl-compact .tl-row{height:30px}
    #tab-timeline.tl-compact .tl-bar,#tab-timeline.tl-compact .tl-barlabel,#tab-timeline.tl-compact .tl-diflabel{top:6px}
    #tab-timeline.tl-compact .tl-diamond{top:7px}
    #tab-timeline .tl-bar,#tab-timeline .tl-barlabel{top:10px}
    #tab-timeline .tl-diamond{top:11px}
    #tab-timeline .tl-diflabel{top:10px}
    #tab-timeline .tl-legend{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:4px 0 10px;font-size:12px;color:var(--fg-555555)}
    #tab-timeline .tl-legend .k{display:flex;align-items:center;gap:6px}
    #tab-timeline .tl-swatch{width:13px;height:13px;border-radius:3px;display:inline-block}
    #tab-timeline .tl-scroll{overflow:auto;border:1px solid var(--bd-e3e6ea);border-radius:10px;background:var(--bg-ffffff);max-height:calc(100vh - 260px);position:relative}
    #tab-timeline .tl-chart{position:relative}
    #tab-timeline .tl-months{position:sticky;top:0;z-index:6;display:flex;background:var(--bg-f6f7f9);border-bottom:1px solid var(--bd-e3e6ea);height:30px}
    #tab-timeline .tl-lblspace{position:sticky;left:0;z-index:7;background:var(--bg-f6f7f9);border-right:1px solid var(--bd-e3e6ea)}
    #tab-timeline .tl-month{border-right:1px solid var(--bd-eef0f3);font-size:11px;color:var(--fg-777777);display:flex;align-items:center;padding-left:6px;flex:0 0 auto}
    #tab-timeline .tl-month.q{background:var(--bg-fbfcfd)}
    #tab-timeline .tl-month.jan{border-left:2px solid var(--bd-d7dbe0)}
    #tab-timeline .tl-grouphdr{position:sticky;left:0;z-index:5;display:flex;align-items:center;gap:8px;background:var(--bg-eef1f4);border-bottom:1px solid var(--bd-e3e6ea);border-top:1px solid var(--bd-e3e6ea);padding:6px 12px;cursor:pointer;font-weight:600;font-size:12px;color:var(--fg-333333)}
    #tab-timeline .tl-grouphdr .gcount{color:var(--fg-888888);font-weight:400}
    #tab-timeline .tl-row{position:relative;height:${ROWH}px;border-bottom:1px solid var(--bd-f1f3f5)}
    #tab-timeline .tl-row:hover{background:var(--bg-fafbfc)}
    #tab-timeline .tl-rowlabel{position:sticky;left:0;z-index:4;height:100%;display:flex;align-items:center;padding:0 10px;background:var(--bg-ffffff);border-right:1px solid var(--bd-e3e6ea);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--fg-222222)}
    #tab-timeline .tl-row:hover .tl-rowlabel{background:var(--bg-fafbfc)}
    #tab-timeline .tl-track{position:absolute;top:0;height:100%}
    #tab-timeline .tl-bar{position:absolute;top:6px;height:18px;border-radius:5px;cursor:pointer;display:flex;align-items:center;padding:0 7px;font-size:11px;color:var(--fg-11130f);overflow:hidden;white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,.18)}
    #tab-timeline .tl-bar:hover{filter:brightness(1.08);outline:2px solid var(--bd-333333)}
    #tab-timeline .tl-tbc{opacity:.85;outline:1.5px dashed var(--bd-555555);outline-offset:1px;isolation:isolate}
    #tab-timeline .tl-tbc::after{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--bg-ffffff) 60%,transparent) 0 4px,transparent 4px 8px)}
    #tab-timeline .tl-bar.tl-on-dark{color:var(--fg-ffffff);text-shadow:0 0 2px color-mix(in srgb,var(--fg-141414) 55%,transparent)}
    #tab-timeline .tl-bar.tl-on-light{color:var(--fg-141414)}
    #tab-timeline .tl-bar.tl-tbc.tl-on-dark::after{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--fg-141414) 22%,transparent) 0 4px,transparent 4px 8px)}
    #tab-timeline .tl-dlmenu{background:var(--bg-ffffff);border:1px solid var(--bd-d1d5db);border-radius:8px;box-shadow:0 8px 22px rgba(0,0,0,.18);padding:4px;z-index:300;min-width:190px}
    #tab-timeline .tl-dlmenu button{display:block;width:100%;text-align:left;background:none;border:0;padding:7px 10px;font-size:13px;cursor:pointer;border-radius:6px;color:var(--fg-1a1a1a)}
    #tab-timeline .tl-dlmenu button:hover{background:var(--bg-f0f1f4)}
    #tab-timeline .tl-paid{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;min-width:14px;border-radius:50%;background:var(--bg-534ab7);color:var(--fg-ffffff);margin-right:5px}
    #tab-timeline .tl-paid svg{width:10px;height:10px}
    #tab-timeline .tl-eur{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;min-width:14px;border-radius:50%;background:var(--bg-3b6d11);color:var(--fg-ffffff);font-weight:700;font-size:10px;margin-right:5px}
    #tab-timeline .tl-bar.open-left{border-top-left-radius:0;border-bottom-left-radius:0;border-left:3px dashed rgba(0,0,0,.55)}
    #tab-timeline .tl-bar.open-right{border-top-right-radius:0;border-bottom-right-radius:0;border-right:3px dashed rgba(0,0,0,.55)}
    #tab-timeline .tl-barlabel{position:absolute;top:6px;display:flex;align-items:center;font-size:11px;color:var(--fg-333333);white-space:nowrap;cursor:pointer}
    #tab-timeline .tl-barlabel:hover{text-decoration:underline}
    #tab-timeline .tl-diamond{position:absolute;top:7px;width:16px;height:16px;transform:rotate(45deg);border-radius:3px;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.2)}
    #tab-timeline .tl-diamond:hover{filter:brightness(1.1);outline:2px solid var(--bd-333333)}
    #tab-timeline .tl-diflabel{position:absolute;top:6px;display:flex;align-items:center;font-size:11px;color:var(--fg-333333);white-space:nowrap;pointer-events:none}
    #tab-timeline .tl-today{position:absolute;top:30px;bottom:0;width:2px;background:var(--bg-ff4d6d);z-index:3;pointer-events:none}
    #tab-timeline .tl-todayflag{position:absolute;top:30px;transform:translateX(-50%);background:var(--bg-ff4d6d);color:var(--fg-ffffff);font-size:10px;padding:1px 6px;border-radius:0 0 6px 6px;z-index:6}
    #tab-timeline .tl-empty{padding:36px;text-align:center;color:var(--fg-888888)}
    #tab-timeline .tl-sub{display:flex;gap:8px;align-items:center;margin:2px 0 14px;color:var(--fg-666666);font-size:12px}
    .tl-detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin-bottom:8px}
    .tl-detail-grid .lab{color:var(--fg-888888);font-size:11px;text-transform:uppercase;letter-spacing:.03em}
    .tl-chips{display:flex;flex-wrap:wrap;gap:5px}
    .tl-chip{background:var(--bg-eef1f4);border-radius:20px;padding:2px 9px;font-size:11px;color:var(--fg-444444)}
    .tl-rollup{display:flex;gap:18px;flex-wrap:wrap;background:var(--bg-f6f7f9);border:1px solid var(--bd-e3e6ea);border-radius:8px;padding:10px 14px;margin:8px 0}
    .tl-rollup .n{font-size:11px;color:var(--fg-888888);text-transform:uppercase;letter-spacing:.03em}
    .tl-rollup .v{font-size:16px;font-weight:650}
    .tl-mini{width:100%;border-collapse:collapse;font-size:12px;margin-top:6px}
    .tl-mini th,.tl-mini td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--bd-eef0f3)}
    .tl-mini td.num,.tl-mini th.num{text-align:right}
    .tl-rowset{display:flex;flex-direction:column;gap:6px}
    .tl-rowset .line{display:grid;grid-template-columns:1fr 1fr 130px 30px;gap:8px;align-items:center}
    .tl-rowset .line.content{grid-template-columns:1fr 2fr 30px}
    .tl-iconbtn{background:none;border:1px solid var(--bd-d7dbe0);border-radius:6px;cursor:pointer;color:var(--fg-aa0000);font-size:14px;line-height:1;padding:4px 8px}
    `;
    const s = document.createElement("style");
    s.id = "tl-styles"; s.textContent = css;
    document.head.appendChild(s);
  }

  // ---- date helpers ----
  function parseISO(s){ if(!s) return null; const [a,b,c]=s.split("-").map(Number); return new Date(a,b-1,c); }
  function dayDiff(a,b){ return Math.round((b-a)/86400000); }
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
  function yearBounds(events){
    let minY=2026,maxY=2026;
    const ys=events.map(e=>parseISO(e.start)).filter(Boolean).map(d=>d.getFullYear());
    const ye=events.map(e=>parseISO(e.end||e.start)).filter(Boolean).map(d=>d.getFullYear());
    const all=ys.concat(ye);
    if(all.length){ minY=Math.min(...all); maxY=Math.max(...all); }
    return { start:new Date(minY,0,1), end:new Date(maxY,11,31) };
  }
  function uniq(arr){ return [...new Set(arr.filter(x=>x!==undefined&&x!==null&&x!==""))].sort(); }

  // The cluster a timeline item belongs to comes from its organising entity (authoritative),
  // falling back to its stored cluster only when it has no entity. This keeps the overview
  // grouping in step with the cluster filter, which matches on the entity's cluster.
  function clusterOf(e){
    const ent = e.entityId ? S.entityById(e.entityId) : null;
    return (ent && (ent.group||"").trim()) || (e.cluster||"").trim() || "Unspecified";
  }
  // Scope match for events, using the same entity-derived cluster as the grouping above.
  function matchesScope(e){
    const sc = view.scope || {};
    if(!sc.m1 && !sc.cluster && !sc.entityId) return true;
    const ent = e.entityId ? S.entityById(e.entityId) : null;
    if(sc.entityId) return !!ent && S.canonicalEntityId(e.entityId) === S.canonicalEntityId(sc.entityId);
    if(sc.cluster){
      if(clusterOf(e) !== sc.cluster) return false;
      if(sc.m1 && ent && (ent.m1||"") !== sc.m1) return false;
      return true;
    }
    if(sc.m1) return !!ent && (ent.m1||"") === sc.m1;
    return true;
  }

  function dimValue(e,dim){
    if(dim==="kind") return e.kind||"Event";
    if(dim==="none") return "All items";
    if(dim==="entity") return S.eventEntityName(e)||"Unspecified";
    if(dim==="owner") return S.eventOwnerName(e)||"Unspecified";
    if(dim==="type"){ const t=e.activityTypeId?S.actTypeById(e.activityTypeId):null; return t?t.name:"Unspecified"; }
    if(dim==="cluster") return clusterOf(e);
    if(dim==="campaign") return campaignNameOf(e);
    if(dim==="goal") return S.goalLabel(e.goal)||"No goal";
    if(dim==="svp"){ const v=e.svpId?S.svpById(e.svpId):null; return (v&&v.name)||"No SVP"; }
    if(dim==="vertical"){ const v=e.verticalId?S.verticalById(e.verticalId):null; return (v&&v.name)||"No vertical"; }
    return e[dim]||"Unspecified";
  }
  // The campaign an item belongs to: a campaign is itself; an event uses its linked campaign.
  function campaignNameOf(e){
    if((e.kind||"Event")==="Campaign") return e.name||"(unnamed campaign)";
    const c=e.campaignId?S.eventById(e.campaignId):null;
    return c?(c.name||"(unnamed campaign)"):"No campaign";
  }
  function catList(events,dim){ return uniq(events.map(e=>dimValue(e,dim))); }
  // Text color on a bar: white on orange and darker colors, near-black on light ones (yellow, light
  // green, light blue). Both stay the same in dark mode, because the bar colors do too.
  function textOn(hex){
    const m=/^#?([0-9a-f]{6})$/i.exec(hex||""); if(!m) return "";
    const lin=c=>{ c/=255; return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4); };
    const n=parseInt(m[1],16), L=0.2126*lin(n>>16)+0.7152*lin((n>>8)&255)+0.0722*lin(n&255);
    return L<=0.36 ? "light" : "dark";
  }
  function colorFor(events,e){
    const cats=catList(events,view.colorBy);
    const idx=cats.indexOf(dimValue(e,view.colorBy));
    return PALETTE[(idx<0?0:idx)%PALETTE.length];
  }

  function linkedActivities(eventId){
    return (S.state.data.activities||[]).filter(a=>(a.eventIds||[]).includes(eventId));
  }
  // Even-split allocation: a line shared across N campaigns counts 1/N toward each.
  function lineShare(a){ const n=(a.eventIds||[]).length; return n>0?1/n:1; }
  function eventBudget(eventId){
    const lines=linkedActivities(eventId);
    const sum=k=>lines.reduce((s,a)=>s+((a[k]||0)*lineShare(a)),0);
    const fG=sum("forecastGross"),fP=sum("forecastPartner"),aG=sum("actualGross"),aP=sum("actualPartner");
    return { count:lines.length, fG,fP,fNet:fG-fP, aG,aP,aNet:aG-aP, lines };
  }
  function defaultStatusId(){
    const list=(S.state.data.settings.statuses||[]);
    const p=list.find(s=>(s.name||"").toLowerCase()==="planned");
    return p?p.id:(list[0]&&list[0].id)||"";
  }
  // Compact outcomes block for the campaign detail modal.
  function outcomesSummary(e){
    const oc=e.outcomes||{};
    const mine=S.outcomeMetricsFor(e.goal).map(m=>m.key);
    const ordered=S.OUTCOME_METRICS.slice().sort((a,b)=>(mine.includes(a.key)?0:1)-(mine.includes(b.key)?0:1));
    const cells=ordered.filter(m=>oc[m.key]).map(m=>{
      const o=oc[m.key]||{};
      const subT=m.kind==="pa"?"p":"t";
      const tgt=+o[subT]||0, act=+o.a||0;
      const fmt=m.money?S.fmtMoney:S.fmtNum;
      const tgtLbl=m.kind==="pa"?"potential":"target";
      return `<div><div class="n">${m.label}</div><div class="v">${fmt(act)}</div><div class="muted small">${fmt(tgt)} ${tgtLbl}</div></div>`;
    });
    if(!cells.length) return "";
    return `<h3 style="margin:12px 0 2px">Outcomes</h3><div class="tl-rollup">${cells.join("")}</div>`;
  }

  let tlResize=null;
  window.addEventListener("resize",()=>{ clearTimeout(tlResize); tlResize=setTimeout(()=>{ const t=document.getElementById("tab-timeline"); if(t&&t.classList.contains("active")&&S.state.data) render(); },200); });
  // ---------- render ----------
  function render(){
    ensureStyles();
    const root=document.getElementById("tab-timeline");
    const data=S.state.data;
    if(!data){ root.innerHTML=""; return; }
    // On a new login, open on the user's home cluster (set in Users), like the Budget tab.
    // No country filter by default, so they see everything in their cluster.
    if(view._forUser !== S.state.currentUserId){
      view._forUser = S.state.currentUserId;
      const u = S.state.currentUserId ? S.userById(S.state.currentUserId) : null;
      const hc = (u && u.homeCluster) || "";
      const known = S.clusterList ? S.clusterList("").includes(hc) : !!hc;
      view.country = "";
      view.scope.m1 = ""; view.scope.entityId = "";
      view.scope.cluster = known ? hc : "";
      // Open on one year (this year if it has items, else the latest), so the timeline fits the screen.
      if (!view.year) {
        const ys = tlYears(data.events || []), now = new Date().getFullYear();
        view.year = ys.includes(now) ? String(now) : (ys.length ? String(ys[ys.length - 1]) : "");
      }
    }
    const events=data.events||[];

    root.innerHTML=`
      <div class="tl-toolbar filter-bar">
        <div><label>Year</label>
          <select id="tl-year">${tlYears(events).map(y=>`<option ${String(view.year)===String(y)?"selected":""} value="${y}">${y}</option>`).join("")}<option value="" ${!view.year?"selected":""}>All</option></select></div>
        <div class="tl-q"><label>Quarter</label>${multiHtml("tl-quarter",QUARTERS,view.quarters,{none:false,cls:"ms-narrow"})}</div>
        ${S.scopeFilterHtml("tl", view.scope, null, view.year?+view.year:0)}
        <div class="grow tl-searchbox"><label>Search</label>
          <input id="tl-search" type="text" value="${S.escapeHtml(view.q)}" placeholder="Name, owner, type" /></div>
        <div class="tl-more-kind"><label>Kind</label>
          <select id="tl-kind">${opt([["all","All"],["Event","Events"],["Campaign","Campaigns"]],view.kind)}</select></div>
        <div class="tl-more-month"><label>Month</label><select id="tl-month">${S.monthOptions(view.month)}</select></div>
        <div class="tl-more-svp"><label>SVP</label>${multiHtml("tl-svp",data.settings.svps,view.svp)}</div>
        <div class="tl-more-vertical"><label>Vertical</label>${multiHtml("tl-vertical",data.settings.verticals,view.vertical)}</div>
        ${(data.settings.countries||[]).length ? `<div><label>Country</label>
          <select id="tl-country">
            <option value="">All countries</option>
            ${(data.settings.countries||[]).slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"",undefined,{sensitivity:"base"})).map(c=>`<option ${view.country===c.id?"selected":""} value="${c.id}">${S.escapeHtml(c.name)}</option>`).join("")}
            <option value="__untagged" ${view.country==="__untagged"?"selected":""}>(untagged)</option>
          </select></div>` : ""}
        <div class="bar-divider" aria-hidden="true"></div>
        <div><label>Group by</label>
          <select id="tl-group">
            ${opt([["cluster","Cluster"],["campaign","Campaign"],["entity","Organising entity"],["type","Event type"],["kind","Event / Campaign"],["owner","Owner"],["goal","Goal"],["svp","SVP"],["vertical","Vertical"],["none","None"]],view.groupBy)}
          </select></div>
        <div><label>Color by</label>
          <select id="tl-color">
            ${opt([["kind","Event / Campaign"],["goal","Goal"],["campaign","Campaign"],["cluster","Cluster"],["entity","Organising entity"],["type","Event type"],["svp","SVP"],["vertical","Vertical"]],view.colorBy)}
          </select></div>
        <div class="bar-spacer"></div>
        <div><label>&nbsp;</label><div><div style="position:relative"><button id="tl-dl" class="secondary" aria-haspopup="true" title="Download the agenda slide or a viewer file to share">Download ▾</button><div id="tl-dlmenu" class="tl-dlmenu" style="position:absolute;right:0;top:calc(100% + 4px);display:none"><button type="button" id="tl-ppt" title="The current filtered view as a roadmap slide">Agenda (PowerPoint)</button><button type="button" id="tl-viewer" title="One HTML file with all campaigns and events built in, to share with anyone. No budget amounts.">Events viewer (HTML)</button></div></div></div></div>
        <div><label>&nbsp;</label><div><button id="tl-add" class="primary" title="New campaign or event">+ New</button></div></div>
      </div>
      <div class="tl-sub">
        <span id="tl-count">${events.length} campaigns &amp; events</span>
      </div>
      <div class="tl-legend" id="tl-legend"></div>
      <div class="tl-scroll"><div class="tl-chart" id="tl-chart">
        <div class="tl-today" id="tl-today"></div><div class="tl-todayflag" id="tl-todayflag">Today</div>
        <div class="tl-months" id="tl-months"></div>
        <div id="tl-rows"></div>
      </div></div>
    `;

    root.querySelector("#tl-group").onchange=e=>{view.groupBy=e.target.value;render();};
    root.querySelector("#tl-color").onchange=e=>{view.colorBy=e.target.value;render();};
    root.querySelector("#tl-kind").onchange=e=>{view.kind=e.target.value;render();};
    root.querySelector("#tl-year").onchange=e=>{view.year=e.target.value;render();};
    // Quarters change the zoom of the timeline, so they redraw the whole tab.
    wireMulti(root.querySelector("#tl-quarter"),QUARTERS,view.quarters,render);
    root.querySelector("#tl-month").onchange=e=>{view.month=e.target.value;render();};
    wireMulti(root.querySelector("#tl-svp"),data.settings.svps,view.svp);
    wireMulti(root.querySelector("#tl-vertical"),data.settings.verticals,view.vertical);
    const tlCountry=root.querySelector("#tl-country");
    if(tlCountry) tlCountry.onchange=e=>{view.country=e.target.value;render();};
    S.wireScopeFilter(root,"tl",view.scope,render,null,view.year?+view.year:0);
    root.querySelector("#tl-search").oninput=e=>{view.q=e.target.value;drawRows();};
    const canEdit=!window.MB_AUTH||window.MB_AUTH.can("editCampaign");
    const addBtn=root.querySelector("#tl-add");
    if(canEdit) addBtn.onclick=()=>openCampaignModal(null);
    else addBtn.style.display="none";
    // Compact toolbar: year as buttons; the less-used filters under "More filters".
    S.yearButtons(root.querySelector("#tl-year"));
    const pick=(sel)=>{ const el=root.querySelector(sel); return el?el.closest("div"):null; };
    S.moreFilters("timeline", root.querySelector(".tl-searchbox"), [
      root.querySelector(".tl-more-kind"), root.querySelector(".tl-more-month"),
      pick("#tl-m1"), pick("#tl-entity"), pick("#tl-country")]);
    const dlBtn=root.querySelector("#tl-dl"), dlMenu=root.querySelector("#tl-dlmenu");
    if(dlBtn){
      dlBtn.onclick=(ev)=>{ ev.stopPropagation(); dlMenu.style.display = dlMenu.style.display==="none" ? "block" : "none"; };
      document.addEventListener("click",()=>{ if(dlMenu) dlMenu.style.display="none"; });
    }
    const vBtn=root.querySelector("#tl-viewer");
    if(vBtn) vBtn.onclick=()=>{ dlMenu.style.display="none"; downloadViewer(); };
    const pptBtn=root.querySelector("#tl-ppt");
    if(pptBtn) pptBtn.onclick=()=>{
      dlMenu.style.display="none";
      if(!window.MB_PPT) return S.toast("Export not available.","error");
      openAgendaOptions();
    };

    buildMonths(events);
    drawRows();
    fitHeight();
  }
  // Let the timeline use the full height of the window: from its top down to just above the bottom edge.
  function fitHeight(){
    const sc=document.querySelector("#tab-timeline .tl-scroll");
    if(!sc || !sc.offsetParent) return;
    const top=sc.getBoundingClientRect().top+window.scrollY;
    sc.style.maxHeight=Math.max(260, Math.floor(window.innerHeight-top-24))+"px";
  }

  // Multi-select filter (SVP, Vertical): a button that opens a list of checkboxes. Nothing ticked
  // means All. "(not set)" (__none) matches items without a value. sel is the view array, changed in place.
  function multiLabel(list,sel){
    if(!sel.length) return "All";
    if(sel.length>1){
      // Short names (like Q1, Q3) are listed in full; longer ones are counted.
      const names=(list||[]).filter(x=>sel.includes(x.id)).map(x=>x.name).concat(sel.includes("__none")?["(not set)"]:[]);
      const txt=names.join(", ");
      return txt.length<=12 ? txt : sel.length+" selected";
    }
    return sel[0]==="__none"?"(not set)":(((list||[]).find(x=>x.id===sel[0])||{}).name||sel[0]);
  }
  const QUARTERS=[{id:"1",name:"Q1"},{id:"2",name:"Q2"},{id:"3",name:"Q3"},{id:"4",name:"Q4"}];
  function multiHtml(id,list,sel,o){
    o=o||{};
    const box=(v,l)=>`<label class="ms-opt"><input type="checkbox" value="${v}" ${sel.includes(v)?"checked":""}/> ${S.escapeHtml(l)}</label>`;
    return `<div class="ms" id="${id}"><button type="button" class="ms-btn ${o.cls||""}" aria-expanded="false">${S.escapeHtml(multiLabel(list,sel))}</button>
      <div class="ms-panel hidden">${(list||[]).map(x=>box(x.id,x.name)).join("")}${o.none===false?"":box("__none","(not set)")}
      <button type="button" class="ms-clear secondary">Clear</button></div></div>`;
  }
  let msListening=false, msOpen="";
  function wireMulti(el,list,sel,onChange){
    if(!el) return;
    const btn=el.querySelector(".ms-btn"), panel=el.querySelector(".ms-panel");
    const sync=()=>{
      sel.splice(0,sel.length,...[...panel.querySelectorAll("input:checked")].map(c=>c.value));
      btn.textContent=multiLabel(list,sel); btn.classList.toggle("ms-on",sel.length>0);
      if(onChange) onChange(); else drawRows();
    };
    btn.classList.toggle("ms-on",sel.length>0);
    // Stay open after a full redraw, so several values can be ticked in a row.
    if(msOpen===el.id){ panel.classList.remove("hidden"); btn.setAttribute("aria-expanded","true"); }
    btn.onclick=e=>{ e.stopPropagation(); const open=panel.classList.contains("hidden");
      document.querySelectorAll("#tab-timeline .ms-panel").forEach(p=>p.classList.add("hidden"));
      panel.classList.toggle("hidden",!open); btn.setAttribute("aria-expanded",open?"true":"false"); msOpen=open?el.id:""; };
    panel.addEventListener("click",e=>e.stopPropagation());
    panel.querySelectorAll("input").forEach(c=>c.onchange=sync);
    panel.querySelector(".ms-clear").onclick=()=>{ panel.querySelectorAll("input").forEach(c=>c.checked=false); sync(); };
    if(!msListening){ msListening=true; document.addEventListener("click",()=>{ msOpen=""; document.querySelectorAll("#tab-timeline .ms-panel").forEach(p=>p.classList.add("hidden")); }); }
  }
  // Events viewer: a copy of templates/events-viewer.html with a snapshot of all campaigns and
  // events built in, so the file works on its own for anyone. Only what the viewer shows goes in:
  // no budget lines, amounts, outcomes or co-funding, and from users only their names.
  async function downloadViewer(){
    try{
      const res=await fetch("templates/events-viewer.html",{cache:"no-store"});
      if(!res.ok) throw new Error("the viewer template is missing");
      const html=await res.text();
      const st=S.state.data.settings||{};
      const pick=(list,keys)=>(list||[]).map(x=>{ const o={}; keys.forEach(k=>{ if(x[k]!==undefined) o[k]=x[k]; }); return o; });
      const settings={
        entities:pick(st.entities,["id","name","group","m1"]),
        users:pick(st.users,["id","name"]),
        svps:pick(st.svps,["id","name"]), svpAliases:st.svpAliases||{},
        verticals:pick(st.verticals,["id","name"]),
        countries:pick(st.countries,["id","name"]),
        activityTypes:pick(st.activityTypes,["id","name"]),
      };
      const KEEP=["id","name","kind","start","end","entityId","cluster","entity","ownerId","owner","svpId","verticalId","campaignId","activityTypeId","goal","countryIds","info","content","tbc","paidBy","paidByName","fullyPartnerFunded"];
      const events=(S.state.data.events||[]).map(e=>{
        const o={}; KEEP.forEach(k=>{ if(e[k]!==undefined && e[k]!=="") o[k]=e[k]; });
        o.partners=(e.partners||[]).map(p=>({name:p.name, role:p.role||""}));
        return o;
      });
      const by=(S.userById(S.state.currentUserId)||{}).name||"";
      const embed={meta:{createdAt:new Date().toISOString(), by}, settings, events};
      const tag=`<script>window.MB_EMBED=${JSON.stringify(embed).replace(/</g,"\\u003c")};<\/script>\n<script>`;
      const at=html.lastIndexOf("<script>");
      if(at<0) throw new Error("the viewer template is not valid");
      const out=html.slice(0,at)+tag+html.slice(at+"<script>".length);
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([out],{type:"text/html"}));
      a.download=`Marketing-events-${new Date().toISOString().slice(0,10)}.html`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
      S.toast(`Events viewer downloaded (${events.length} campaigns and events). Share the file; it opens in any browser.`,"success");
    }catch(err){ console.error(err); S.toast("Could not create the viewer: "+err.message,"error"); }
  }
  function opt(pairs,sel){ return pairs.map(([v,l])=>`<option ${sel===v?"selected":""} value="${v}">${l}</option>`).join(""); }

  // The zoom window from the Year/Quarter/Month filters, or null (whole timeline).
  // Bounding window for drawing the timeline (min start to max end of the selection).
  function periodWindow(){
    const y=view.year?+view.year:null;
    const qs=(view.quarters||[]).map(Number).filter(Boolean);
    const mo=view.month!==""?+view.month:null;
    if(!y && !qs.length && mo===null) return null;
    const year=y||new Date().getFullYear();
    let sM=0,eM=11;
    if(mo!==null){ sM=mo; eM=mo; }
    else if(qs.length){ sM=Math.min(...qs.map(q=>(q-1)*3)); eM=Math.max(...qs.map(q=>(q-1)*3+2)); }
    return { start:new Date(year,sM,1), end:new Date(year,eM+1,0) };
  }
  // Exact allowed date ranges for filtering: each selected quarter (or month, or whole year).
  function periodRanges(){
    const y=view.year?+view.year:null;
    const qs=(view.quarters||[]).map(Number).filter(Boolean);
    const mo=view.month!==""?+view.month:null;
    if(!y && !qs.length && mo===null) return null; // no period filter
    const year=y||new Date().getFullYear();
    if(mo!==null) return [{start:new Date(year,mo,1), end:new Date(year,mo+1,0)}];
    if(qs.length) return qs.map(q=>({start:new Date(year,(q-1)*3,1), end:new Date(year,(q-1)*3+3,0)}));
    return [{start:new Date(year,0,1), end:new Date(year,11,31)}];
  }
  function geom(events){
    const yb=periodWindow()||yearBounds(events);
    const totalDays=dayDiff(yb.start,yb.end)+1;
    // One year or less: stretch the days so the whole period fits the width, nothing off-screen.
    let px=PXDAY;
    const sc=document.querySelector("#tab-timeline .tl-scroll");
    const avail=sc?sc.clientWidth-LABELW-2:0;
    if(totalDays<=366 && avail>300) px=avail/totalDays;
    return { yb, totalDays, px, trackW:Math.floor(totalDays*px) };
  }
  function xOf(date,g){ return clamp(dayDiff(g.yb.start,date),0,g.totalDays)*g.px; }

  function buildMonths(events){
    const g=geom(events);
    const m=document.getElementById("tl-months");
    document.getElementById("tl-chart").style.width=(LABELW+g.trackW)+"px";
    m.style.width=(LABELW+g.trackW)+"px";
    let html=`<div class="tl-lblspace" style="flex:0 0 ${LABELW}px"></div>`;
    let d=new Date(g.yb.start);
    while(d<=g.yb.end){
      const next=new Date(d.getFullYear(),d.getMonth()+1,1);
      const w=dayDiff(d,next)*g.px;
      const q=Math.floor(d.getMonth()/3)%2===1;
      const jan=d.getMonth()===0;
      const lbl=jan?`${d.toLocaleDateString("en-GB",{month:"short"})} ${d.getFullYear()}`:d.toLocaleDateString("en-GB",{month:"short"});
      html+=`<div class="tl-month ${q?"q":""} ${jan?"jan":""}" style="flex:0 0 ${w}px">${lbl}</div>`;
      d=next;
    }
    m.innerHTML=html;
    const now=new Date();
    const t=document.getElementById("tl-today"), tf=document.getElementById("tl-todayflag");
    if(now>=g.yb.start&&now<=g.yb.end){ const tx=LABELW+xOf(now,g); t.style.left=tx+"px"; tf.style.left=tx+"px"; t.style.display=""; tf.style.display=""; }
    else { t.style.display="none"; tf.style.display="none"; }
  }

  function buildLegend(events){
    const leg=document.getElementById("tl-legend");
    if(!leg) return;
    const cats=catList(events,view.colorBy);
    const colorLabel={kind:"Event / Campaign",goal:"Goal",campaign:"Campaign",cluster:"Cluster",entity:"Organising entity",type:"Event type",svp:"SVP",vertical:"Vertical"}[view.colorBy];
    leg.innerHTML=`<span>Color by ${colorLabel}:</span>`+
      cats.map((c,i)=>`<span class="k"><span class="tl-swatch" style="background:${PALETTE[i%PALETTE.length]}"></span>${S.escapeHtml(c)}</span>`).join("")+
      `<span class="k" style="margin-left:auto"><span class="tl-swatch" style="transform:rotate(45deg);background:var(--bg-999999)"></span>single-day</span>`+
      `<span class="k"><span style="display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;background:var(--bg-3b6d11);color:var(--fg-ffffff);font-weight:700;font-size:10px">€</span> has budget</span>`+
      `<span class="k"><span class="tl-paid" style="margin:0">${paidIcon("partner")}</span><span class="tl-paid" style="margin:0">${paidIcon("entity")}</span><span class="tl-paid" style="margin:0">${paidIcon("global")}</span> paid by partner, other entity or global marketing</span>`+
      `<span class="k"><span class="tl-swatch tl-tbc" style="position:relative;background:var(--bg-999999)"></span>not confirmed (TBC)</span>`+
      (periodWindow()?`<span class="k"><span style="display:inline-block;width:13px;height:13px;border-left:3px dashed var(--bd-555555)"></span> spans beyond period</span>`:"")+
      `<span class="k tl-names" role="group" aria-label="Show names"><span>Names:</span>${[["chart","On the timeline"],["list","In the list"],["both","Both"]].map(([v,l])=>`<button type="button" class="tl-nm${view.names===v?" on":""}" data-v="${v}" aria-pressed="${view.names===v}">${l}</button>`).join("")}</span>`;
    leg.querySelectorAll(".tl-nm").forEach(b=>b.onclick=()=>{ view.names=b.dataset.v; try{ localStorage.setItem(NAMES_KEY,view.names); }catch(e){} drawRows(); });
    const tab=document.getElementById("tab-timeline");
    if(tab) tab.classList.toggle("tl-compact", view.names==="chart");
  }

  function tlYears(events){
    const ys=new Set();
    (events||[]).forEach(e=>{ const d=parseISO(e.start); if(d) ys.add(d.getFullYear()); });
    return Array.from(ys).sort();
  }
  // Country filter: a specific country shows events tagged with it, plus any event tagged with a
  // "global" country (like Pan-European). Untagged events show only under "All countries".
  // SVP and Vertical filters (More filters). "__none" = items with no value set.
  function matchesSvpVertical(e){
    // Several values can be ticked: the item matches when its value is one of them.
    if(view.svp.length && !view.svp.includes(S.canonicalSvpId(e.svpId)||"__none")) return false;
    if(view.vertical.length && !view.vertical.includes(e.verticalId||"__none")) return false;
    return true;
  }
  function matchesCountry(e){
    if(!view.country) return true;
    const ids=e.countryIds||[];
    if(view.country==="__untagged") return ids.length===0;
    if(ids.includes(view.country)) return true;
    const globalIds=new Set((S.state.data.settings.countries||[]).filter(c=>c.global).map(c=>c.id));
    return ids.some(id=>globalIds.has(id));
  }
  // ---- Agenda (PowerPoint) export options ----
  // Only non-financial, structured fields can go on the slide. Free-text notes and amounts are
  // deliberately not offered, so no budget figure can ever appear on an exported agenda.
  const MON3=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function fmtRange(a,b){
    const d1=parseISO(a), d2=parseISO(b||a);
    if(!d1) return "";
    const f=d=>d.getDate()+" "+MON3[d.getMonth()];
    if(!d2 || +d1===+d2) return f(d1);
    if(d1.getMonth()===d2.getMonth() && d1.getFullYear()===d2.getFullYear()) return d1.getDate()+"-"+f(d2);
    return f(d1)+" - "+f(d2);
  }
  const AGENDA_FIELDS=[
    {key:"dates",    label:"Dates",             get:e=>fmtRange(e.start,e.end)},
    {key:"goal",     label:"Goal",              get:e=>S.goalLabel(e.goal)},
    {key:"type",     label:"Event type",        get:e=>e.activityTypeId?((S.actTypeById(e.activityTypeId)||{}).name||""):""},
    {key:"owner",    label:"Owner",             get:e=>S.eventOwnerName(e)||""},
    {key:"entity",   label:"Organising entity", get:e=>S.eventEntityName(e)||""},
    {key:"cluster",  label:"Cluster",           get:e=>{const c=clusterOf(e);return c==="Unspecified"?"":c;}},
    {key:"countries",label:"Countries",         get:e=>shortList(S.countryNamesOf(e.countryIds||[]))},
    {key:"campaign", label:"Campaign",          get:e=>{ if((e.kind||"Event")==="Campaign") return ""; const n=campaignNameOf(e); return n==="No campaign"?"":n; }},
    {key:"partners", label:"Partners",          get:e=>shortList((e.partners||[]).map(p=>p.name).filter(Boolean))},
    {key:"svp",      label:"SVP",               get:e=>{ const v=e.svpId?S.svpById(e.svpId):null; return v?v.name:""; }},
    {key:"vertical", label:"Vertical",          get:e=>{ const v=e.verticalId?S.verticalById(e.verticalId):null; return v?v.name:""; }},
  ];
  // Long lists would not fit in a slide box: show the first three and count the rest.
  function shortList(arr){ return arr.length>3 ? arr.slice(0,3).join(", ")+" +"+(arr.length-3)+" more" : arr.join(", "); }
  const AGENDA_KEY="mb-agenda-opts";
  const AGENDA_DEFAULTS={kind:"",groupBy:"",laneSort:"az",itemSort:"start",fields:["type","owner"],legend:true,quarters:true};
  function loadAgendaOpts(){
    try{ const o=JSON.parse(localStorage.getItem(AGENDA_KEY)||"null"); if(o&&typeof o==="object") return Object.assign({},AGENDA_DEFAULTS,o); }catch(_){}
    return Object.assign({},AGENDA_DEFAULTS);
  }
  function saveAgendaOpts(o){ try{ localStorage.setItem(AGENDA_KEY,JSON.stringify(o)); }catch(_){} }

  function agendaYears(events){
    const ys=new Set();
    events.forEach(e=>{ const a=parseISO(e.start), b=parseISO(e.end||e.start); if(!a||!b) return; for(let y=a.getFullYear();y<=b.getFullYear();y++) ys.add(y); });
    return [...ys].sort();
  }
  function defaultAgendaYear(events){
    if(view.year) return +view.year;
    const ys=events.map(e=>{const d=parseISO(e.start);return d?d.getFullYear():null;}).filter(Boolean).sort();
    return ys.length?ys[0]:new Date().getFullYear();
  }
  function defaultAgendaTitle(year){
    let scope="";
    if(view.country && view.country!=="__untagged"){ const c=S.countryById(view.country); if(c) scope=c.name; }
    else if(view.scope && view.scope.cluster) scope=view.scope.cluster;
    else if(view.scope && view.scope.entityId){ const en=S.entityById(view.scope.entityId); if(en) scope=en.name; }
    return "Campaign roadmap"+(scope?" - "+scope:"")+" ("+year+")";
  }

  // A short line in the export pop-up naming the SVP / Vertical filters in use, so it is clear
  // that the slide only shows those items.
  function agendaFilterNote(){
    const st=S.state.data.settings, parts=[];
    const nm=(list,id)=>id==="__none"?"(not set)":((list||[]).find(x=>x.id===id)||{}).name||id;
    if(view.svp.length) parts.push("SVP: "+view.svp.map(id=>nm(st.svps,id)).join(", "));
    if(view.vertical.length) parts.push("Vertical: "+view.vertical.map(id=>nm(st.verticals,id)).join(", "));
    return parts.length?`<p class="small" style="margin:0 0 8px"><b>Filtered on</b> ${S.escapeHtml(parts.join("; "))}</p>`:"";
  }
  function openAgendaOptions(){
    const base=filtered(S.state.data.events||[], {ignoreKind:true});
    if(!base.length) return S.toast("No campaigns or events in the current view.","error");
    const o=loadAgendaOpts();
    const kind=o.kind||(view.kind==="all"?"all":view.kind);
    const groupBy=o.groupBy||view.groupBy;
    const years=agendaYears(base); let year=defaultAgendaYear(base); if(!years.includes(year)) years.push(year), years.sort();
    const opt=(list,cur)=>list.map(([v,l])=>`<option value="${v}" ${String(v)===String(cur)?"selected":""}>${S.escapeHtml(l)}</option>`).join("");
    const ordered=[...o.fields.filter(k=>AGENDA_FIELDS.some(f=>f.key===k)), ...AGENDA_FIELDS.map(f=>f.key).filter(k=>!o.fields.includes(k))];
    const m=S.openModal(`
      <h2>Download agenda</h2>
      <p class="muted small" style="margin:0 0 8px">Choose what goes on the slide. It uses the filters you set on this page (scope, SVP, vertical, country, period, search). Amounts and notes are never included.</p>
      ${agendaFilterNote()}
      <label>Title</label><input id="ag-title" type="text" value="${S.escapeHtml(defaultAgendaTitle(year))}" />
      <div class="row">
        <div><label>Year</label><select id="ag-year">${opt(years.map(y=>[y,y]),year)}</select></div>
        <div><label>Include</label><select id="ag-kind">${opt([["all","Campaigns and events"],["Campaign","Campaigns only"],["Event","Events only"]],kind)}</select></div>
      </div>
      <div class="row">
        <div><label>Rows (lanes) by</label><select id="ag-group">${opt([["cluster","Cluster"],["campaign","Campaign"],["entity","Organising entity"],["type","Event type"],["kind","Event / Campaign"],["owner","Owner"],["svp","SVP"],["vertical","Vertical"],["goal","Goal"],["none","None (one lane)"]],groupBy)}</select></div>
        <div><label>Order of the lanes</label><select id="ag-lanesort">${opt([["az","A to Z"],["count","Most items first"],["start","Earliest start first"]],o.laneSort)}</select></div>
      </div>
      <div class="row">
        <div><label>Order of the items in a lane</label><select id="ag-itemsort">${opt([["start","By start date"],["name","By name (A to Z)"],["campaigns","Campaigns first, then by date"]],o.itemSort)}</select></div>
        <div></div>
      </div>
      <label>Details under each name <span class="muted small">(pick up to 3, shown in this order)</span></label>
      <div id="ag-fields" style="display:flex;flex-wrap:wrap;gap:6px 16px;margin:4px 0 6px">
        ${ordered.map(k=>{const f=AGENDA_FIELDS.find(x=>x.key===k);return `<label style="display:flex;align-items:center;gap:6px;margin:0;font-weight:normal"><input type="checkbox" value="${k}" ${o.fields.includes(k)?"checked":""}/> ${S.escapeHtml(f.label)}</label>`;}).join("")}
      </div>
      <div style="display:flex;gap:18px;margin-top:8px">
        <label style="display:flex;align-items:center;gap:6px;margin:0;font-weight:normal"><input type="checkbox" id="ag-legend" ${o.legend?"checked":""}/> Show legend</label>
        <label style="display:flex;align-items:center;gap:6px;margin:0;font-weight:normal"><input type="checkbox" id="ag-quarters" ${o.quarters?"checked":""}/> Show quarter labels</label>
      </div>
      <div id="ag-count" class="muted small" style="margin-top:10px"></div>
      <div class="actions">
        <button class="secondary" id="ag-reset">Reset to defaults</button>
        <span style="flex:1"></span>
        <button class="secondary" id="ag-cancel">Cancel</button>
        <button class="primary" id="ag-go">Download</button>
      </div>`, {cls:"modal-agenda"});
    // Keep the order in which boxes were ticked, so the user decides the line order.
    let picked=o.fields.filter(k=>AGENDA_FIELDS.some(f=>f.key===k)).slice(0,3);
    const boxes=[...m.querySelectorAll("#ag-fields input")];
    let titleTouched=false;
    const read=()=>({
      kind:m.querySelector("#ag-kind").value, groupBy:m.querySelector("#ag-group").value,
      laneSort:m.querySelector("#ag-lanesort").value, itemSort:m.querySelector("#ag-itemsort").value,
      fields:picked.slice(), legend:m.querySelector("#ag-legend").checked, quarters:m.querySelector("#ag-quarters").checked,
      year:+m.querySelector("#ag-year").value, title:m.querySelector("#ag-title").value.trim()
    });
    const refresh=()=>{
      boxes.forEach(b=>{ b.disabled=!b.checked && picked.length>=3; });
      const model=buildRoadmapModel(read());
      const n=model.lanes.reduce((t,l)=>t+l.items.length,0);
      const slides=(n&&window.MB_PPT.slideCount)?window.MB_PPT.slideCount(model):1;
      m.querySelector("#ag-count").textContent=n?`${n} item${n===1?"":"s"} in ${model.lanes.length} lane${model.lanes.length===1?"":"s"}, on ${slides} slide${slides===1?"":"s"}${slides>1?" (lanes are kept together; a lane too big for one slide continues on the next)":""}.`:"Nothing matches these choices.";
      m.querySelector("#ag-go").disabled=!n;
    };
    boxes.forEach(b=>b.onchange=()=>{ if(b.checked){ if(!picked.includes(b.value)) picked.push(b.value); } else picked=picked.filter(k=>k!==b.value); refresh(); });
    m.querySelector("#ag-title").oninput=()=>{ titleTouched=true; };
    m.querySelector("#ag-year").onchange=e=>{ if(!titleTouched) m.querySelector("#ag-title").value=defaultAgendaTitle(+e.target.value); refresh(); };
    ["#ag-kind","#ag-group","#ag-lanesort","#ag-itemsort"].forEach(id=>m.querySelector(id).onchange=refresh);
    m.querySelector("#ag-reset").onclick=()=>{ try{localStorage.removeItem(AGENDA_KEY);}catch(_){} S.closeModal(); openAgendaOptions(); };
    m.querySelector("#ag-cancel").onclick=S.closeModal;
    m.querySelector("#ag-go").onclick=()=>{
      const r=read();
      saveAgendaOpts({kind:r.kind,groupBy:r.groupBy,laneSort:r.laneSort,itemSort:r.itemSort,fields:r.fields,legend:r.legend,quarters:r.quarters});
      const model=buildRoadmapModel(r);
      if(!model.lanes.length) return S.toast("Nothing matches these choices.","error");
      S.closeModal();
      window.MB_PPT.exportRoadmap(model);
    };
    refresh();
  }

  // Build the roadmap model (lanes + dated items) from the current filtered view and the
  // options chosen in the export pop-up.
  function buildRoadmapModel(opts){
    opts=Object.assign({},AGENDA_DEFAULTS,opts||{});
    const kind=opts.kind||view.kind, groupBy=opts.groupBy||view.groupBy;
    let events=filtered(S.state.data.events||[], {ignoreKind:true});
    if(kind && kind!=="all") events=events.filter(e=>(e.kind||"Event")===kind);
    const year=opts.year||defaultAgendaYear(events);
    const inYear=events.filter(e=>{ const s=parseISO(e.start), en=parseISO(e.end||e.start); return s&&en&&s.getFullYear()<=year&&en.getFullYear()>=year; });
    const fields=(opts.fields||[]).map(k=>AGENDA_FIELDS.find(f=>f.key===k)).filter(Boolean).slice(0,3);
    const map={};
    inYear.forEach(e=>{ const k=dimValue(e,groupBy); (map[k]=map[k]||[]).push(e); });
    const byName=(a,b)=>(a.name||"").localeCompare(b.name||"",undefined,{sensitivity:"base"});
    const byStart=(a,b)=>(a.start||"").localeCompare(b.start||"")||byName(a,b);
    const itemCmp = opts.itemSort==="name" ? byName
      : opts.itemSort==="campaigns" ? ((a,b)=>((a.kind||"Event")==="Campaign"?0:1)-((b.kind||"Event")==="Campaign"?0:1)||byStart(a,b))
      : byStart;
    let keys=Object.keys(map);
    const az=(a,b)=>a.localeCompare(b,undefined,{sensitivity:"base"});
    if(opts.laneSort==="count") keys.sort((a,b)=>map[b].length-map[a].length||az(a,b));
    else if(opts.laneSort==="start") keys.sort((a,b)=>{ const m=k=>map[k].map(e=>e.start||"9999").sort()[0]; return m(a).localeCompare(m(b))||az(a,b); });
    else keys.sort(az);
    const lanes=keys.map(k=>({
      label: groupBy==="none" ? "" : k,
      items: map[k].slice().sort(itemCmp).map(e=>({
        name:(e.tbc && !/\bTBC\b/i.test(e.name||"")) ? (e.name||"")+" (TBC)" : e.name, lines:fields.map(f=>f.get(e)).filter(Boolean),
        start:e.start, end:e.end||e.start, kind:e.kind||"Event"
      }))
    }));
    const title=(opts.title||"").trim()||defaultAgendaTitle(year);
    return { title, year, lanes, detailLabels:fields.map(f=>f.label), showLegend:opts.legend!==false, showQuarters:opts.quarters!==false, keepOrder:true };
  }
  function filtered(events, fopts){
    const q=view.q.trim().toLowerCase();
    const ranges=periodRanges();
    const ignoreKind=!!(fopts&&fopts.ignoreKind);
    return events.filter(e=>{
      if(!ignoreKind&&view.kind!=="all"&&(e.kind||"Event")!==view.kind) return false;
      if(!matchesScope(e)) return false;
      if(!matchesCountry(e)) return false;
      if(!matchesSvpVertical(e)) return false;
      if(ranges){
        // Show anything ACTIVE in any selected quarter/month: it may start before or end after it.
        const es=parseISO(e.start), ee=parseISO(e.end||e.start);
        if(!(es && ee && ranges.some(r=>es<=r.end && ee>=r.start))) return false;
      }
      if(q){
        const tname=e.activityTypeId?((S.actTypeById(e.activityTypeId)||{}).name||""):"";
        const hay=[e.name,S.eventOwnerName(e),tname,S.eventEntityName(e),clusterOf(e),(e.domains||[]).join(" ")].filter(Boolean).join(" ").toLowerCase();
        if(!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function drawRows(){
    const data=S.state.data, events=data.events||[];
    buildLegend(events);
    const g=geom(events);
    const rowsEl=document.getElementById("tl-rows");
    if(!rowsEl) return;
    const list=filtered(events);
    rowsEl.innerHTML="";
    const cnt=document.getElementById("tl-count");
    if(cnt) cnt.textContent=`${list.length} campaign${list.length===1?"":"s"} & event${list.length===1?"":"s"}${view.year?` in ${view.year}`:""}${list.length!==events.length?` (of ${events.length})`:""}`;
    if(!list.length){ rowsEl.innerHTML=`<div class="tl-empty">Nothing matches these filters. ${events.length===0?'Click "+ New campaign or event" to add one.':''}</div>`; return; }

    let groups;
    if(view.groupBy==="none") groups=[["All items",list]];
    else {
      const map={};
      list.forEach(e=>{ const k=dimValue(e,view.groupBy); (map[k]=map[k]||[]).push(e); });
      groups=Object.keys(map).sort().map(k=>[k,map[k]]);
    }

    groups.forEach(([gname,gitems])=>{
      const gh=document.createElement("div");
      gh.className="tl-grouphdr"; gh.style.width=(LABELW+g.trackW)+"px";
      gh.innerHTML=`${S.escapeHtml(gname)} <span class="gcount">${gitems.length}</span>`;
      rowsEl.appendChild(gh);
      gitems.sort((a,b)=>(a.start||"").localeCompare(b.start||""));
      gitems.forEach(e=>rowsEl.appendChild(rowEl(e,g,events)));
    });
  }

  // Rich hover text shown on the timeline (name + key details).
  function tooltipFor(e){
    const at=e.activityTypeId?((S.actTypeById(e.activityTypeId)||{}).name||""):"";
    const svp=e.svpId?((S.svpById(e.svpId)||{}).name||""):"";
    const vert=e.verticalId?((S.verticalById(e.verticalId)||{}).name||""):"";
    const dates=(e.end&&e.end!==e.start)?`${S.fmtDate(e.start)} - ${S.fmtDate(e.end)}`:`${S.fmtDate(e.start)} (single day)`;
    return [
      e.name,
      `Kind: ${e.kind||"Event"}`,
      `Goal: ${S.goalLabel(e.goal)||"-"}`,
      `Dates: ${dates}`,
      ...(e.tbc?["Not confirmed yet (TBC)"]:[]),
      ...(paidText(e)?[paidText(e)]:[]),
      `Activity type: ${at||"-"}`,
      `Cluster: ${clusterOf(e)}`,
      `Entity: ${S.eventEntityName(e)||"-"}`,
      `Owner: ${S.eventOwnerName(e)||"-"}`,
      `SVP: ${svp||"-"}`,
      `Vertical: ${vert||"-"}`,
      ((e.kind||"Event")==="Event"?`Campaign: ${campaignNameOf(e)}`:null),
      `Countries: ${S.countryNamesOf(e.countryIds).join(", ")||"-"}`,
    ].filter(Boolean).join("\n");
  }

  // The bar/diamond shows the event name. The left row label shows the next level down from the
  // current grouping (see subLabelFor), so the name is not repeated on both sides.
  function markerText(e){ return e.name||""; }
  function subLabelFor(e){
    if(view.groupBy==="entity") return S.eventOwnerName(e)||"";
    if(view.groupBy==="m1") return clusterOf(e);
    if(view.groupBy==="owner") return S.eventEntityName(e)||"";
    if(view.groupBy==="none") return clusterOf(e);
    // cluster, type, kind -> show the entity as the deeper structural level
    return S.eventEntityName(e)||"";
  }

  // Shared "has budget" marker: a small green euro badge used on bars and diamonds alike.
  function makeEur(){ const b=document.createElement("span"); b.className="tl-eur"; b.textContent="€"; b.title="Has an allocated budget"; return b; }
  // Who pays, when someone else pays for an item in full: partner, other entity or global marketing.
  // Older items only have fullyPartnerFunded, which means a partner.
  const PAID_BY={ partner:"Partner", entity:"Other entity", global:"Global marketing" };
  const PAID_ICON={
    partner:'<path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"/><path d="M12 6l-3.293 3.293a1 1 0 0 0 0 1.414l.543 .543c.69 .69 1.81 .69 2.5 0l1 -1a3.182 3.182 0 0 1 4.5 0l2.25 2.25"/><path d="M12.5 15.5l2 2"/><path d="M15 13l2 2"/>',
    entity:'<path d="M3 21h18"/><path d="M9 8h1"/><path d="M9 12h1"/><path d="M9 16h1"/><path d="M14 8h1"/><path d="M14 12h1"/><path d="M14 16h1"/><path d="M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16"/>',
    global:'<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M11.5 3a17 17 0 0 0 0 18"/><path d="M12.5 3a17 17 0 0 1 0 18"/>'
  };
  function paidByOf(e){ return e.paidBy && PAID_BY[e.paidBy] ? e.paidBy : (e.fullyPartnerFunded ? "partner" : ""); }
  function paidText(e){ const k=paidByOf(e); return k ? `Paid in full by ${PAID_BY[k].toLowerCase()}${e.paidByName?": "+e.paidByName:""}` : ""; }
  function paidIcon(k){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PAID_ICON[k]}</svg>`; }
  function makePaid(k,title){ const b=document.createElement("span"); b.className="tl-paid"; b.innerHTML=paidIcon(k); b.title=title; return b; }
  // The badges for one item: green euro when it has our budget, purple when someone else pays,
  // and both when our budget line is partly paid by a partner.
  function badgesFor(e){
    const out=[], k=paidByOf(e), b=eventBudget(e.id);
    if(b.count>0) out.push(makeEur());
    if(k) out.push(makePaid(k, paidText(e)));
    else if(b.count>0 && (b.fP>0 || b.aP>0)) out.push(makePaid("partner","Partly paid by a partner"));
    return out;
  }

  function rowEl(e,g,events){
    const tip=tooltipFor(e);
    const row=document.createElement("div");
    row.className="tl-row"; row.style.width=(LABELW+g.trackW)+"px";
    const label=document.createElement("div");
    label.className="tl-rowlabel"; label.style.width=LABELW+"px"; label.title=tip;
    const dTxt=(e.end&&e.end!==e.start)?`${S.fmtDate(e.start)} - ${S.fmtDate(e.end)}`:S.fmtDate(e.start);
    const sub=[subLabelFor(e), dTxt].filter(Boolean).join(" \u00b7 ");
    if(view.names==="chart") label.innerHTML=`<span class="tl-rl-name tl-rl-plain">${S.escapeHtml(subLabelFor(e))}</span>`;
    else label.innerHTML=`<span class="tl-rl-name">${S.escapeHtml(e.name||"(no name)")}</span><span class="tl-rl-sub">${S.escapeHtml(sub)}</span>`;
    const onChart=view.names!=="list";
    label.onclick=()=>openCampaignDetail(e.id);
    row.appendChild(label);

    const track=document.createElement("div");
    track.className="tl-track"; track.style.left=LABELW+"px"; track.style.width=g.trackW+"px";
    const col=colorFor(events,e);
    const s=parseISO(e.start), end=parseISO(e.end||e.start);
    const badges=badgesFor(e), hasBudget=badges.length>0, bw=badges.length*19;
    const single=!e.end||e.start===e.end;
    if(single){
      const dm=document.createElement("div");
      dm.className="tl-diamond"+(e.tbc?" tl-tbc":""); dm.style.left=(xOf(s,g)-8)+"px"; dm.style.background=col; dm.title=tip;
      dm.onclick=()=>openCampaignDetail(e.id);
      track.appendChild(dm);
      if(hasBudget||onChart){
        const lbl=document.createElement("div"); lbl.className="tl-diflabel"; lbl.style.left=(xOf(s,g)+12)+"px"; lbl.title=tip;
        badges.forEach(x=>lbl.appendChild(x));
        if(onChart) lbl.appendChild(document.createTextNode(markerText(e)));
        // Near the end of the period the name goes to the left of the marker, so it stays in view.
        const estW=(onChart?markerText(e).length*6.6:0)+bw;
        if(xOf(s,g)+12+estW>g.trackW){ lbl.style.left=Math.max(0,xOf(s,g)-12-estW)+"px"; }
        track.appendChild(lbl);
      }
    } else {
      const bar=document.createElement("div");
      const openLeft = s < g.yb.start;   // starts before the visible window
      const openRight = end > g.yb.end;  // ends after the visible window
      bar.className="tl-bar"+(openLeft?" open-left":"")+(openRight?" open-right":"")+(e.tbc?" tl-tbc":"");
      const left=xOf(s,g), w=Math.max(10,xOf(end,g)-left+g.px);
      bar.style.left=left+"px"; bar.style.width=w+"px"; bar.style.background=col; bar.classList.add(textOn(col)==="light"?"tl-on-dark":"tl-on-light");
      bar.title=tip + (openLeft||openRight ? "\n(spans beyond the selected period)" : "");
      bar.onclick=()=>openCampaignDetail(e.id);
      track.appendChild(bar);
      // Names on the timeline: inside the bar when it fits, otherwise just after it.
      const mtxt = onChart ? markerText(e) : "";
      const fits = !!mtxt && (mtxt.length * 6.6 + 14 + bw) <= w;
      if (fits) {
        badges.forEach(x=>bar.appendChild(x));
        bar.appendChild(document.createTextNode(mtxt));
      } else if (hasBudget || mtxt) {
        const lbl=document.createElement("div");
        lbl.className="tl-barlabel";
        lbl.style.left=(left+w+6)+"px";
        lbl.title=tip;
        badges.forEach(x=>lbl.appendChild(x));
        if(mtxt) lbl.appendChild(document.createTextNode(mtxt));
        const estW=(mtxt?mtxt.length*6.6:0)+bw;
        if(left+w+6+estW>g.trackW){ lbl.style.left=Math.max(0,left-6-estW)+"px"; }
        lbl.onclick=()=>openCampaignDetail(e.id);
        track.appendChild(lbl);
      }
    }
    row.appendChild(track);
    return row;
  }

  // "Created 16 Jun 2026, 10:47 by Gerrit Denayer · Updated ..." leaving out what is unknown.
  function auditLine(e){
    const who=(id)=>{ const u=id?S.userById(id):null; return u?u.name:""; };
    const part=(label,at,by)=>{ if(!at&&!by) return ""; return label+(at?" "+tlFmtDT(at):"")+(who(by)?" by "+S.escapeHtml(who(by)):""); };
    return [part("Created",e.createdAt,e.createdBy), part("Last updated",e.updatedAt,e.updatedBy)].filter(Boolean).join(" &middot; ");
  }
  // ---------- campaign detail ----------
  function openCampaignDetail(id){
    const data=S.state.data;
    const e=data.events.find(x=>x.id===id);
    if(!e) return;
    const b=eventBudget(id);
    const dates=e.end&&e.end!==e.start
      ? `${S.fmtDate(e.start)} &rarr; ${S.fmtDate(e.end)}`
      : `${S.fmtDate(e.start)} (single day)`;

    const partners=(e.partners||[]);
    const content=(e.content||[]);
    const coFund=partners.reduce((s,p)=>s+(+p.coFunding||0),0);

    const typeName=e.activityTypeId?((S.actTypeById(e.activityTypeId)||{}).name||"-"):"-";
    const modal=S.openModal(`
      <h2 style="margin-bottom:2px">${S.escapeHtml(e.name)}</h2>
      <div class="muted" style="margin-bottom:10px">${S.escapeHtml(e.kind||"Event")} &middot; ${S.escapeHtml(typeName)} &middot; ${dates}</div>

      <div class="tl-detail-grid">
        <div><div class="lab">Organising entity</div>${S.escapeHtml(S.eventEntityName(e)||"-")}</div>
        <div><div class="lab">Cluster</div>${S.escapeHtml(clusterOf(e))}</div>
        <div><div class="lab">Owner</div>${S.escapeHtml(S.eventOwnerName(e)||"-")}</div>
        <div><div class="lab">Campaign code</div>${S.escapeHtml(e.campaignCode||"-")}</div>
        <div><div class="lab">Goal</div>${S.escapeHtml(S.goalLabel(e.goal)||"-")}</div>
        <div><div class="lab">CustomerLink Campaign</div>${S.customerLinkOfEvent(e)?`<a href="${S.escapeHtml(S.customerLinkOfEvent(e))}" target="_blank" rel="noopener">Open in CLinks &#8599;</a>`:"-"}</div>
        <div><div class="lab">Countries</div>${S.escapeHtml(S.countryNamesOf(e.countryIds).join(", ")||"-")}</div>
      </div>
      ${false?`<div style="margin:6px 0"><div class="lab" style="color:var(--fg-888888);font-size:11px;text-transform:uppercase">Domains</div><div class="tl-chips">${e.domains.map(d=>`<span class="tl-chip">${S.escapeHtml(d)}</span>`).join("")}</div></div>`:""}
      ${e.info?`<div style="margin:6px 0;color:var(--fg-555555)">${S.escapeHtml(e.info)}</div>`:""}

      <div class="tl-rollup">
        <div><div class="n">Budget lines</div><div class="v">${b.count}</div></div>
        <div><div class="n">Forecast net</div><div class="v">${S.fmtMoney(b.fNet)}</div></div>
        <div><div class="n">Actual net</div><div class="v">${S.fmtMoney(b.aNet)}</div></div>
        <div><div class="n">Partner co-funding</div><div class="v">${S.fmtMoney(coFund)}</div></div>
      </div>

      ${outcomesSummary(e)}

      <h3 style="margin:12px 0 2px">Partners (${partners.length})</h3>
      ${partners.length?`<div class="tl-chips">${partners.map(p=>`<span class="tl-chip">${S.escapeHtml(p.name)}${p.role?" · "+S.escapeHtml(p.role):""}${p.coFunding?" · "+S.fmtMoney(+p.coFunding):""}</span>`).join("")}</div>`:`<div class="muted">No partners yet.</div>`}

      <h3 style="margin:12px 0 2px">Content &amp; assets (${content.length})</h3>
      ${content.length?`<ul style="margin:4px 0 0;padding-left:18px">${content.map(c=>`<li>${c.url?`<a href="${S.escapeHtml(c.url)}" target="_blank" rel="noopener">${S.escapeHtml(c.label||c.url)} &#8599;</a>`:S.escapeHtml(c.label||"")}</li>`).join("")}</ul>`:`<div class="muted">No content linked yet.</div>`}

      ${e.tbc?`<div class="tl-pf-note"><b>Not confirmed yet (TBC).</b> Shown shaded on the timeline.</div>`:""}
      ${paidByOf(e)?`<div class="tl-pf-note"><b>${S.escapeHtml(paidText(e))}.</b> No impact on our budget.</div>`:""}
      <h3 style="margin:14px 0 2px">Linked budget lines</h3>
      ${b.count?`<table class="tl-mini"><thead><tr><th>Date</th><th>Name</th><th>Cluster</th><th>Entity</th><th>Type</th><th>Status</th><th class="num">Forecast net</th><th class="num">Actual net</th></tr></thead><tbody>
        ${b.lines.slice().sort((x,y)=>(x.date||"").localeCompare(y.date||"")).map(a=>{
          const t=S.actTypeById(a.activityTypeId), st=S.statusById(a.statusId), ent=a.entityId?S.entityById(a.entityId):null;
          return `<tr><td>${a.date?S.fmtDate(a.date):"-"}</td><td>${S.escapeHtml(a.name||"")}</td><td>${ent?S.escapeHtml(ent.group||"-"):"-"}</td><td>${ent?S.escapeHtml(ent.name):"-"}</td><td>${t?S.escapeHtml(t.name):"-"}</td><td>${st?S.escapeHtml(st.name):"-"}</td><td class="num">${S.fmtMoney((a.forecastGross||0)-(a.forecastPartner||0))}</td><td class="num">${S.fmtMoney((a.actualGross||0)-(a.actualPartner||0))}</td></tr>`;
        }).join("")}
      </tbody></table>`:`<div class="muted">No budget lines linked. Add sponsorships, content production, or other costs as budget lines tied to this campaign.</div>`}

      <div class="actions" style="margin-top:16px">
        <button class="secondary" id="d-close">Close</button>
        ${(!window.MB_AUTH||window.MB_AUTH.can("editCampaign"))?'<button class="secondary" id="d-dup" title="Open a new item with the same details, to adjust and create">Duplicate</button>':''}
        ${(!window.MB_AUTH||window.MB_AUTH.can("editCampaign"))?'<button class="secondary" id="d-edit">Edit</button>':''}
        ${(!window.MB_AUTH||window.MB_AUTH.can("editCampaign"))?'<button class="primary" id="d-addline">+ Add budget line</button>':''}
      </div>
    `);
    modal.querySelector("#d-close").onclick=S.closeModal;
    const dEdit=modal.querySelector("#d-edit");
    if(dEdit) dEdit.onclick=()=>openCampaignModal(id);
    const dDup=modal.querySelector("#d-dup");
    if(dDup) dDup.onclick=()=>duplicateItem(e);
    const dAdd=modal.querySelector("#d-addline");
    if(dAdd) dAdd.onclick=()=>{
      S.closeModal();
      window.MB_APP.switchTab("budget");
      // Inherit the campaign's entity, SVP and vertical so a new line matches its campaign by default (still editable).
      window.MB_BUDGET.newActivity({
        eventIds:[id], name:e.name, date:e.start,
        apCategoryId:S.apCategoryForGoal(e.goal)||((S.actTypeById(e.activityTypeId)||{}).apCategoryId)||"",
        entityId:e.entityId||"", svpId:e.svpId||"", verticalId:e.verticalId||"",
      });
    };
  }

  function tlFmtDT(iso){ if(!iso) return "-"; const d=new Date(iso); if(isNaN(d)) return "-"; return d.toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}); }

  // ---------- add / edit campaign ----------
  // opts.preset: fields to pre-fill a new item (used by the email inbox); opts.onSaved(event)
  // is called after a successful save.
  // Duplicate: a new item with the same details, opened in the form to adjust and create.
  // Not copied: outcomes, budget lines, the CustomerLink and the created/updated history.
  function duplicateItem(e){
    const src=JSON.parse(JSON.stringify(e));
    ["id","createdBy","createdAt","updatedBy","updatedAt","primaryActivityId","customerLinkUrl"].forEach(k=>delete src[k]);
    src.name=(src.name||"")+" (copy)";
    src.outcomes={};
    src.content=(src.content||[]).filter(c=>c.label!==S.CLINK_LABEL);
    src._bmode=paidByOf(e)?"partner":"none";
    S.closeModal();
    openCampaignModal(null,{preset:src});
    S.toast("Copy opened. Change what you need and click Create.","success");
  }
  function openCampaignModal(id, opts){
    opts=opts||{};
    const data=S.state.data;
    const isEdit=!!id;
    const presetBmode=(opts.preset&&opts.preset._bmode)||"";
    const e=isEdit ? data.events.find(x=>x.id===id) : {
      id:API.uid(), name:"", kind:"Event", activityTypeId:"",
      start:new Date().toISOString().slice(0,10), end:"",
      entityId:"", cluster:"", ownerId:"", campaignCode:"", svpId:"", verticalId:"", campaignId:"",
      domains:[], scope:[], info:"",
      partners:[], content:[], outcomes:{},
      createdBy:S.actorId(), createdAt:new Date().toISOString(),
      ...(opts.preset||{}),
    };
    if(!isEdit) delete e._bmode;
    const partnerNames=(data.settings.partners||[]).map(p=>p.name);

    // Budget link: the campaign manages one "primary" budget line. Prefill from it if present.
    const uniqueEnts=S.uniqueEntities();
    const managed=(isEdit && e.primaryActivityId) ? (data.activities||[]).find(x=>x.id===e.primaryActivityId) : null;
    const otherLines=linkedActivities(e.id).filter(a=>!managed||a.id!==managed.id).length;
    // Organising entity (by id) and its cluster
    const orgEntId=e.entityId||"";
    const orgEnt=orgEntId?S.entityById(orgEntId):null;
    // A new item without an entity starts on the user's home cluster.
    const initialCluster=(orgEnt?(orgEnt.group||""):"")||e.cluster||(!isEdit?S.homeCluster():"");
    // Budget entity defaults to the organising entity, else the managed line's entity
    const presetEntityId=orgEntId||(managed?managed.entityId:"")||"";
    const presetTypeId=e.activityTypeId||(managed?managed.activityTypeId:"")||"";
    // An older item whose type is really a goal gets that goal filled in (its type stays until changed).
    const presetGoal=e.goal||S.goalOfType(presetTypeId)||"";
    const presetStatusId=managed?managed.statusId:defaultStatusId();
    const bFG=managed?(managed.forecastGross||0):0, bFP=managed?(managed.forecastPartner||0):0;
    const bAG=managed?(managed.actualGross||0):0, bAP=managed?(managed.actualPartner||0):0;
    const bPO=managed?(managed.poNumber||""):"";
    const presetApCatId=(managed&&managed.apCategoryId)||((S.actTypeById(presetTypeId)||{}).apCategoryId)||"";
    const presetVendor=managed?(managed.vendor||""):"";

    // Outcomes prefill
    const oc=e.outcomes||{};
    const ov=(key,sub)=>{ const o=oc[key]||{}; return (o[sub]!==undefined&&o[sub]!=="")?o[sub]:""; };
    // One row per metric. The goal's metrics go on top, the rest under "Other results"; changing
    // the goal on Details moves the rows (typed numbers stay).
    const ocRow=(m)=>{
      const subT=m.kind==="pa"?"p":"t";
      const ph=m.money?"EUR":"#";
      const step=m.money?"0.01":(m.agg==="avg"?"0.1":"1");
      const max=m.max?` max="${m.max}"`:"";
      return `<div class="oc-row" data-oc="${m.key}"><label class="oc-lab" for="c-oc-${m.key}-a">${m.label}${m.money?' <span class="muted small">(EUR)</span>':''}${m.hint?`<span class="oc-hint">${S.escapeHtml(m.hint)}</span>`:""}</label>
        <input id="c-oc-${m.key}-t" type="number" step="${step}" min="0"${max} placeholder="${ph}" value="${ov(m.key,subT)}" />
        <input id="c-oc-${m.key}-a" type="number" step="${step}" min="0"${max} placeholder="${ph}" value="${ov(m.key,'a')}" /></div>`;
    };
    const ocHead=`<div class="oc-row oc-headrow"><div class="oc-head">Metric</div><div class="oc-head">Target</div><div class="oc-head">Actual</div></div>`;
    const outcomesHtml=`
      <h3 style="margin:14px 0 4px" id="c-oc-title">Results</h3>
      <p class="muted small" style="margin:0 0 8px" id="c-oc-intro"></p>
      <div class="oc-grid" id="c-oc-main">${ocHead}</div>
      <details class="oc-other" id="c-oc-otherbox"><summary id="c-oc-othersum">Other results</summary><div class="oc-grid" id="c-oc-other">${ocHead}</div></details>
      <div class="oc-hidden hidden">${S.OUTCOME_METRICS.map(ocRow).join("")}</div>
    `;

    // Cluster + organising entity come from the entities hierarchy (Cluster > Entity).
    // Cluster filters the entity list; picking an entity sets the cluster.
    // Only clusters in use in the event's year are offered (from the entities active that year);
    // the current cluster is always kept so an existing item is never emptied.
    const clustersFor=(yr,keep)=>{ const l=S.clusterList("",yr); if(keep&&!l.includes(keep)) l.push(keep); return l.sort(); };
    const clusters=clustersFor(e.start?new Date(e.start).getFullYear():new Date().getFullYear(), initialCluster);
    const optByName=(arr,sel)=>'<option value="">Select...</option>'+arr.map(n=>`<option ${sel===n?"selected":""} value="${S.escapeHtml(n)}">${S.escapeHtml(n)}</option>`).join("");
    // Organising entity options (value = entity id), filtered by cluster and by the event's year
    // so only entities in use that year show. The current selection is always kept.
    const evYear=()=>{ const el=document.getElementById("c-start"); const v=(el&&el.value)||e.start||""; return v?new Date(v).getFullYear():new Date().getFullYear(); };
    const entOptions=(cluster,selId)=>{
      const yr=evYear();
      let list=cluster ? uniqueEnts.filter(x=>(x.group||"")===cluster) : uniqueEnts;
      list=list.filter(x=>S.entityActiveInYear(x,yr) || x.id===selId);
      return '<option value="">Select...</option>'+list.map(x=>`<option ${selId===x.id?"selected":""} value="${x.id}">${S.escapeHtml(x.name)}</option>`).join("");
    };
    // Owner options (value = user id).
    const ownerOptions=(selId)=>'<option value="">Select...</option>'+S.activeOwnerOptions(selId);

    // Existing budget lines (for linking) and the budget-section mode
    const linkedExisting=(data.activities||[]).filter(a=>(a.eventIds||[]).includes(e.id));
    const bMode = presetBmode || (e.fullyPartnerFunded ? "partner" : (managed ? "new" : (linkedExisting.length>0 ? "existing" : "none")));  // a new item starts as agenda only
    const existingLinesHtml=(data.activities||[]).slice()
      .sort((x,y)=>(x.name||"").localeCompare(y.name||""))
      .map(a=>{
        const ent=a.entityId?S.entityById(a.entityId):null;
        const net=((a.actualGross||0)-(a.actualPartner||0))||((a.forecastGross||0)-(a.forecastPartner||0));
        const sel=(a.eventIds||[]).includes(e.id);
        const lbl=`${a.name||"(no name)"} - ${ent?ent.name:"no entity"} - ${S.fmtMoney(net)}`;
        return `<label class="bx-item" data-id="${a.id}" data-name="${S.escapeHtml(lbl.toLowerCase())}" style="display:flex; align-items:center; gap:8px; padding:3px 4px; font-size:13px; cursor:pointer; border-radius:4px;"><input type="checkbox" class="bx-chk" value="${a.id}" ${sel?"checked":""}/> <span>${S.escapeHtml(lbl)}</span></label>`;
      }).join("");

    const modal=S.openModal(`
      <h2>${isEdit?"Edit campaign / event":"New campaign / event"}</h2>
      <div class="modal-tabs">
        <button type="button" class="active" data-pane="details">Details</button>
        <button type="button" data-pane="partners">Partners &amp; content</button>
        <button type="button" data-pane="budget">Budget</button>
        <button type="button" data-pane="outcomes">Outcomes</button>
      </div>
      <div class="modal-panes">
      <div class="modal-pane" data-pane="details">
        <div class="form-cols">
          <div>
            <div class="row-3">
              <div class="span-2"><label>Name *</label><input id="c-name" type="text" value="${S.escapeHtml(e.name)}" /></div>
              <div><label>Kind</label><select id="c-kind">${opt([["Event","Event"],["Campaign","Campaign"]],e.kind||"Event")}</select></div>
            </div>
            <div class="row-3">
              <div><label>Start *</label><input id="c-start" type="date" value="${e.start||""}" /></div>
              <div><label>End</label><input id="c-end" type="date" value="${e.end||""}" /></div>
              <div><label>Owner</label><select id="c-owner">${ownerOptions(e.ownerId||"")}</select></div>
            </div>
            <label class="chk-line" title="Shown shaded on the timeline until you untick it"><input type="checkbox" id="c-tbc" ${e.tbc?"checked":""} /> Not confirmed yet (TBC) <span class="muted small">(shown shaded on the timeline)</span></label>
            <div class="row-3">
              <div><label>Cluster</label><select id="c-cluster">${optByName(clusters,initialCluster)}</select></div>
              <div class="span-2"><label>Organising entity</label><select id="c-entity">${entOptions(initialCluster, orgEntId)}</select></div>
            </div>
            <div class="row-3">
              <div><label>SVP</label>
                <select id="c-svp"><option value="">Select...</option>${(data.settings.svps||[]).map(s=>`<option ${S.canonicalSvpId(e.svpId)===s.id?"selected":""} value="${s.id}">${S.escapeHtml(s.name)}</option>`).join("")}</select></div>
              <div><label>Vertical</label>
                <select id="c-vertical"><option value="">Select...</option>${(data.settings.verticals||[]).map(s=>`<option ${e.verticalId===s.id?"selected":""} value="${s.id}">${S.escapeHtml(s.name)}</option>`).join("")}</select></div>
              <div><label>Campaign code</label><input id="c-code" type="text" value="${S.escapeHtml(e.campaignCode||"")}" /></div>
            </div>
            <div class="row-3">
              <div><label>Goal</label>
                <select id="c-goal"><option value="">Select...</option>${S.GOALS.map(g=>`<option ${presetGoal===g.key?"selected":""} value="${g.key}">${S.escapeHtml(g.label)}</option>`).join("")}</select></div>
              <div><label>Event type</label>
                <select id="c-type"><option value="">Select...</option>${(data.settings.activityTypes||[]).filter(t=>!S.hiddenEventType(t.id)||t.id===presetTypeId).map(t=>`<option ${presetTypeId===t.id?"selected":""} value="${t.id}">${S.escapeHtml(t.name)}${S.goalOfType(t.id)?" (a goal: pick an event type)":S.hiddenEventType(t.id)?" (no longer used for events)":""}</option>`).join("")}</select></div>
              <div id="c-campaign-wrap"${e.kind==="Campaign"?' style="display:none"':''}><label>Part of campaign</label>
                <select id="c-campaign"><option value="">(none)</option>${(data.events||[]).filter(x=>x.kind==="Campaign" && x.id!==e.id).slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"")).map(c=>`<option ${e.campaignId===c.id?"selected":""} value="${c.id}">${S.escapeHtml(c.name||"(unnamed)")}</option>`).join("")}</select></div>
            </div>
            <div class="row-3">
              <div style="grid-column: span 3"><label>CustomerLink Campaign <span class="muted small">(link to the campaign in CLinks)</span></label><input id="c-clink" type="text" inputmode="url" placeholder="https://..." value="${S.escapeHtml(S.customerLinkOfEvent(e))}" /></div>
            </div>
            <label>Notes</label>
            <textarea id="c-info" rows="4">${S.escapeHtml(e.info||"")}</textarea>
          </div>
          <div>
            ${countriesPickerHtml(data, e.countryIds)}
          </div>
        </div>
      </div>
      <div class="modal-pane hidden" data-pane="partners">
      <h3 style="margin:12px 0 4px">Partners</h3>
      <div class="tl-rowset" id="c-partners"></div>
      <button class="link" id="c-addpartner" type="button">+ Add partner</button>

      <h3 style="margin:12px 0 4px">Content &amp; assets</h3>
      <div class="tl-rowset" id="c-content"></div>
      <button class="link" id="c-addcontent" type="button">+ Add content link</button>

      <datalist id="c-partnerlist">${partnerNames.map(n=>`<option value="${S.escapeHtml(n)}"></option>`).join("")}</datalist>
      </div>
      <div class="modal-pane hidden" data-pane="budget">
      <p class="muted small" style="margin:0 0 8px">Link existing budget line(s), create a new one, or leave it out for an agenda-only item. A new line uses the same fields as a normal budget line; name, dates, event type, organising entity, owner, SVP and vertical are taken from the Details tab.</p>
      <label>Budget line</label>
      <select id="c-bmode">
        <option value="new" ${bMode==="new"?"selected":""}>Create a new budget line from this campaign</option>
        <option value="existing" ${bMode==="existing"?"selected":""}>Link existing budget line(s)</option>
        <option value="partner" ${bMode==="partner"?"selected":""}>Paid in full by someone else (no impact on our budget)</option>
        <option value="none" ${bMode==="none"?"selected":""}>No budget line (agenda only)</option>
      </select>
      <div id="c-bpartner" ${bMode==="partner"?"":"hidden"}>
        <div class="row">
          <div><label>Paid by</label><select id="c-paidby">${Object.entries(PAID_BY).map(([k,l])=>`<option value="${k}" ${(paidByOf(e)||"partner")===k?"selected":""}>${l}</option>`).join("")}</select></div>
          <div><label>Who</label><input id="c-paidname" type="text" value="${S.escapeHtml(e.paidByName||"")}" placeholder="Fortinet, OCD, Global marketing" /></div>
        </div>
        <p class="muted small" style="margin:6px 0 0">Someone else pays for this ${S.escapeHtml((e.kind||"event").toLowerCase())} in full, so no budget line is needed and nothing counts against our budget. It shows with a purple badge on the timeline.</p>
      </div>
      <div id="c-bnew" ${bMode==="new"?"":"hidden"}>
        <div class="row-3">
          <div><label>A&amp;P category</label>
            <select id="c-bapcat"><option value="">Select...</option>${(data.settings.apCategories||[]).map(c=>`<option ${presetApCatId===c.id?"selected":""} value="${c.id}">${S.escapeHtml(c.name)}</option>`).join("")}</select></div>
          <div><label>Status</label>
            <select id="c-bstatus"><option value="">Select...</option>${(data.settings.statuses||[]).map(s=>`<option ${presetStatusId===s.id?"selected":""} value="${s.id}">${S.escapeHtml(s.name)}</option>`).join("")}</select></div>
          <div></div>
        </div>
        <div class="row-3">
          <div><label>Vendor / Partner</label><input id="c-bvendor" type="text" value="${S.escapeHtml(presetVendor)}" /></div>
          <div><label>PO number</label><input id="c-bpo" type="text" value="${S.escapeHtml(bPO)}" /></div>
          <div></div>
        </div>
        <div class="row-3">
          <div><label>Forecast gross (EUR)</label><input id="c-bfg" type="number" step="0.01" value="${bFG}" /></div>
          <div><label>Forecast partner (EUR)</label><input id="c-bfp" type="number" step="0.01" value="${bFP}" title="Auto-filled from the partner co-funding amounts below" /></div>
          <div><label>&nbsp;</label><div class="muted small" style="padding-top:8px">Net = gross - partner</div></div>
        </div>
        <div class="row-3">
          <div><label>Actual gross (EUR)</label><input id="c-bag" type="number" step="0.01" value="${bAG}" /></div>
          <div><label>Actual partner (EUR)</label><input id="c-bap" type="number" step="0.01" value="${bAP}" /></div>
          <div></div>
        </div>
      </div>
      <div id="c-bexisting" ${bMode==="existing"?"":"hidden"}>
        <label>Existing budget lines</label>
        <div id="c-bexsel" class="chip-list" style="margin:4px 0 6px"></div>
        <input id="c-bexfilter" type="text" placeholder="Type to filter budget lines..." style="margin-bottom:6px" />
        <div id="c-bexlist" style="max-height:180px; overflow:auto; border:1px solid var(--bd-eef0f3); border-radius:6px; padding:4px 6px;">${existingLinesHtml}</div>
        <p class="muted small">Tick the lines this campaign belongs to. A line can serve several campaigns.</p>
      </div>
      </div>
      <div class="modal-pane hidden" data-pane="outcomes">
      ${outcomesHtml}
      </div>
      </div>

      <div class="actions sticky-actions">
        ${isEdit ? `<div class="muted small audit">${auditLine(e)}</div>` : ""}
        <button class="secondary" id="c-cancel">Cancel</button>
        ${isEdit?'<button class="secondary" id="c-delete" style="color:var(--fg-aa0000)">Delete</button>':''}
        <button class="primary" id="c-save">${isEdit?"Save":"Create"}</button>
      </div>
    `, { closeOnBackdrop:false, cls:"modal-form modal-tabbed" });

    // Tabs: show one pane at a time. All fields stay in the form, so Save reads every tab.
    const showPane=(name)=>{
      modal.querySelectorAll(".modal-tabs button").forEach(b=>b.classList.toggle("active", b.dataset.pane===name));
      modal.querySelectorAll(".modal-pane").forEach(p=>p.classList.toggle("hidden", p.dataset.pane!==name));
    };
    modal.querySelectorAll(".modal-tabs button").forEach(b=>{ b.onclick=()=>showPane(b.dataset.pane); });
    // Small counters on the tabs, so filled-in tabs are visible at a glance.
    const updBadges=()=>{
      const set=(pane,n)=>{ const b=modal.querySelector(`.modal-tabs button[data-pane="${pane}"]`); if(!b) return;
        let s=b.querySelector(".tab-badge"); if(!n){ if(s) s.remove(); return; }
        if(!s){ s=document.createElement("span"); s.className="tab-badge"; b.appendChild(s); } s.textContent=n; };
      set("partners", modal.querySelectorAll("#c-partners > *").length + modal.querySelectorAll("#c-content > *").length);
      set("outcomes", [...modal.querySelectorAll('[data-pane="outcomes"] input[type=number]')].filter(i=>i.value!=="" && +i.value!==0).length);
    };
    modal.addEventListener("input", updBadges); modal.addEventListener("click", ()=>setTimeout(updBadges,0));
    setTimeout(updBadges,0);
    // On Save, jump to the tab that holds a missing or wrong field (the toast explains what).
    modal.querySelector("#c-save").addEventListener("click", ()=>{
      const v=(sel)=>{ const el=modal.querySelector(sel); return el?el.value:""; };
      const bm=v("#c-bmode");
      if(!v("#c-name").trim() || !v("#c-start") || (v("#c-end") && v("#c-end")<v("#c-start"))) return showPane("details");
      if(bm==="new" && !v("#c-entity")) return showPane("details");
      if(bm==="new" && !v("#c-type")) return showPane("details");
      if(bm==="existing" && !modal.querySelector("#c-bexlist .bx-chk:checked")) return showPane("budget");
    });

    // Cluster <-> organising entity cascade (entity value = id), budget entity follows it.
    const clusterSel=modal.querySelector("#c-cluster");
    const entitySel=modal.querySelector("#c-entity");
    function syncBudgetEntity(){
      const bclu=modal.querySelector("#c-bcluster");
      const bsel=modal.querySelector("#c-bentity");
      if(!bsel || !entitySel.value) return;
      // By default the budget line follows the campaign's organising entity and its cluster.
      const ent=uniqueEnts.find(x=>x.id===entitySel.value);
      const g=ent?(ent.group||""):"";
      if(bclu) bclu.value=g;
      bsel.innerHTML=entOptions(g, entitySel.value);
    }
    // Budget cluster filters the budget entity list, the same cascade as the campaign part above.
    const bClusterSel=modal.querySelector("#c-bcluster");
    const bEntitySel=modal.querySelector("#c-bentity");
    if(bClusterSel) bClusterSel.onchange=()=>{
      const curId=bEntitySel.value;
      const ent=curId?uniqueEnts.find(x=>x.id===curId):null;
      const keep=!bClusterSel.value || (ent && (ent.group||"")===bClusterSel.value);
      bEntitySel.innerHTML=entOptions(bClusterSel.value, keep?curId:"");
    };
    if(bEntitySel) bEntitySel.onchange=()=>{
      const ent=bEntitySel.value?uniqueEnts.find(x=>x.id===bEntitySel.value):null;
      if(bClusterSel) bClusterSel.value=ent?(ent.group||""):"";
    };
    clusterSel.onchange=()=>{
      const curId=entitySel.value;
      const ent=curId?uniqueEnts.find(x=>x.id===curId):null;
      const keep=!clusterSel.value || (ent && (ent.group||"")===clusterSel.value);
      entitySel.innerHTML=entOptions(clusterSel.value, keep?curId:"");
      syncBudgetEntity();
    };
    entitySel.onchange=()=>{
      const ent=entitySel.value?uniqueEnts.find(x=>x.id===entitySel.value):null;
      clusterSel.value=ent?(ent.group||""):"";
      // Default the campaign owner to the organising entity's default owner (still editable).
      if(ent && ent.defaultOwnerId){ const o=modal.querySelector("#c-owner"); if(o) o.value=ent.defaultOwnerId; }
      syncBudgetEntity();
    };

    // End date can never be before the start. Picking a start fills the end with the same day
    // (when empty or earlier) and blocks earlier dates, while staying editable for multi-day items.
    // SVP, vertical, event type, A&P category and status: only those used in the item's year.
    const yearLists=()=>{
      const st=S.state.data.settings, yr=evYear();
      S.yearFilterSelect(modal.querySelector("#c-svp"), st.svps, yr);
      S.yearFilterSelect(modal.querySelector("#c-vertical"), st.verticals, yr);
      S.yearFilterSelect(modal.querySelector("#c-type"), st.activityTypes, yr);
      S.yearFilterSelect(modal.querySelector("#c-bapcat"), st.apCategories, yr);
      S.yearFilterSelect(modal.querySelector("#c-bstatus"), st.statuses, yr);
      // Part of campaign: only campaigns that run in the item's year (start year to end year).
      // The campaign it is already linked to always stays.
      const cs=modal.querySelector("#c-campaign");
      if(cs && yr){
        [...cs.options].forEach(o=>{
          if(!o.value) return;
          const c=(S.state.data.events||[]).find(x=>x.id===o.value);
          const y1=c&&c.start?+c.start.slice(0,4):null, y2=c&&c.end?+c.end.slice(0,4):y1;
          const off=!!y1 && (yr<y1 || yr>y2) && o.value!==cs.value;
          o.hidden=off; o.disabled=off;
        });
      }
    };
    yearLists();
    modal.querySelector("#c-start").addEventListener("change", yearLists);
    const startEl=modal.querySelector("#c-start"), endEl=modal.querySelector("#c-end");
    if(startEl&&endEl){
      const syncEnd=()=>{
        if(startEl.value) endEl.min=startEl.value;
        if(startEl.value && (!endEl.value || endEl.value<startEl.value)) endEl.value=startEl.value;
      };
      if(startEl.value) endEl.min=startEl.value;
      startEl.onchange=()=>{
        syncEnd();
        // The event's year may have changed: refresh which entities are offered, keeping selections.
        const curEnt=entitySel.value, curCl=clusterSel.value;
        clusterSel.innerHTML=optByName(clustersFor(evYear(), curCl), curCl);
        entitySel.innerHTML=entOptions(clusterSel.value, curEnt);
        if(bEntitySel){ const curB=bEntitySel.value; bEntitySel.innerHTML=entOptions((bClusterSel&&bClusterSel.value)||"", curB); }
      };
    }

    // Kind drives a default event type: Event -> "Event"; Campaign -> "Campaign" (or, if the list
    // has no such type, "Digital campaign"; otherwise the type is left for the user to pick). Still editable.
    const kindSel=modal.querySelector("#c-kind"), typeSelEl=modal.querySelector("#c-type");
    if(kindSel && typeSelEl){
      const typeIdBy=(names)=>{ for(const n of names){ const t=(data.settings.activityTypes||[]).find(x=>(x.name||"").trim().toLowerCase()===n); if(t) return t.id; } return ""; };
      kindSel.onchange=()=>{
        const id = kindSel.value==="Campaign"
          ? typeIdBy(["campaign", "digital campaign"])
          : typeIdBy(["event"]);
        if(id) typeSelEl.value=id;
        // A campaign is not "part of" another campaign, so hide that field for campaigns.
        const cw=modal.querySelector("#c-campaign-wrap"); if(cw) cw.style.display=(kindSel.value==="Campaign")?"none":"";
      };
    }

    const bexFilter=modal.querySelector("#c-bexfilter");
    if(bexFilter) bexFilter.oninput=()=>{
      const q=bexFilter.value.trim().toLowerCase();
      modal.querySelectorAll("#c-bexlist .bx-item").forEach((el)=>{
        el.style.display = (!q || (el.dataset.name||"").includes(q)) ? "flex" : "none";
      });
    };
    // Existing budget lines: checkbox list with a "selected on top" chip bar for a clear overview
    // and easy removal. Ticking updates the chips; a chip's x unticks its line.
    const bexListBox=modal.querySelector("#c-bexlist");
    const bexSel=modal.querySelector("#c-bexsel");
    function renderBexSel(){
      if(!bexSel||!bexListBox) return;
      const chosen=[...bexListBox.querySelectorAll("input.bx-chk:checked")].map(cb=>{
        const item=cb.closest(".bx-item");
        return { id:cb.value, label:(item?item.querySelector("span").textContent:cb.value) };
      });
      if(!chosen.length){ bexSel.innerHTML=`<span class="muted small">None selected yet. Tick lines below.</span>`; return; }
      bexSel.innerHTML=`<span class="muted small" style="width:100%">Selected (${chosen.length}):</span>`+chosen.map(c=>
        `<span class="chip" data-id="${c.id}" style="background:var(--bg-e8f0fe)">${S.escapeHtml(c.label)}<button type="button" class="bx-remove" data-id="${c.id}" title="Remove">×</button></span>`).join("");
      bexSel.querySelectorAll(".bx-remove").forEach(btn=>{
        btn.onclick=()=>{ const cb=bexListBox.querySelector(`input.bx-chk[value="${btn.dataset.id}"]`); if(cb){ cb.checked=false; renderBexSel(); } };
      });
    }
    if(bexListBox){
      bexListBox.querySelectorAll("input.bx-chk").forEach(cb=>{ cb.onchange=renderBexSel; });
      renderBexSel();
    }
    // Budget mode toggle
    modal.querySelector("#c-bmode").onchange=(ev)=>{
      const m=ev.target.value;
      modal.querySelector("#c-bnew").hidden = (m!=="new");
      modal.querySelector("#c-bexisting").hidden = (m!=="existing");
      modal.querySelector("#c-bpartner").hidden = (m!=="partner");
      if(m==="new") recomputePartnerBudget();
    };
    // Default the A&P category to the chosen type's category (still editable).
    const cTypeSel=modal.querySelector("#c-type"), cApcatSel=modal.querySelector("#c-bapcat");
    const cGoalSel=modal.querySelector("#c-goal");
    // Outcomes follow the goal: its metrics on top, the others folded under "Other results".
    function arrangeOutcomes(){
      const g=cGoalSel?cGoalSel.value:"";
      const main=modal.querySelector("#c-oc-main"), other=modal.querySelector("#c-oc-other"), box=modal.querySelector("#c-oc-otherbox");
      if(!main||!other) return;
      const mine=new Set(S.outcomeMetricsFor(g).map(m=>m.key));
      S.OUTCOME_METRICS.forEach(m=>{
        const row=modal.querySelector(`.oc-row[data-oc="${m.key}"]`); if(!row) return;
        (g ? (mine.has(m.key)?main:other) : main).appendChild(row);
      });
      const filled=[...other.querySelectorAll("input")].some(i=>i.value!==""&&+i.value!==0);
      box.classList.toggle("hidden", !g || !other.querySelector(".oc-row[data-oc]"));
      if(filled) box.open=true;
      modal.querySelector("#c-oc-othersum").textContent=filled?"Other results (some filled in)":"Other results";
      modal.querySelector("#c-oc-title").textContent="Results";
      modal.querySelector("#c-oc-intro").textContent=g
        ? "Enter the target when you plan, the actual when it is done. They feed the Outcomes report."
        : "Enter the target when you plan, the actual when it is done. They feed the Outcomes report. Pick a goal on Details so the item is counted under it.";
    }
    arrangeOutcomes();
    if(cGoalSel) cGoalSel.addEventListener("change", arrangeOutcomes);
    if(cTypeSel && cApcatSel) cTypeSel.addEventListener("change", ()=>{
      if(cGoalSel && cGoalSel.value && S.apCategoryForGoal(cGoalSel.value)) return; // the goal decides
      const t=S.actTypeById(cTypeSel.value); if(t && t.apCategoryId) cApcatSel.value=t.apCategoryId;
    });
    // Goal -> A&P category on the Budget tab (Lead Generation, Awareness, Customer Intimacy).
    if(cGoalSel && cApcatSel){
      const applyGoal=()=>{ const ap=S.apCategoryForGoal(cGoalSel.value); if(ap) cApcatSel.value=ap; };
      cGoalSel.addEventListener("change", applyGoal);
      if(cGoalSel.value && !cApcatSel.value) applyGoal();
    }

    // Live: entering an actual value flips a Planned (or blank) budget status to Committed.
    const cbStatus=modal.querySelector("#c-bstatus"), cbAg=modal.querySelector("#c-bag"), cbAp=modal.querySelector("#c-bap");
    if(cbStatus && cbAg && cbAp){
      const syncCbStatus=()=>{ const next=S.autoCommitStatus(cbStatus.value, parseFloat(cbAg.value)||0, parseFloat(cbAp.value)||0); if(next!==cbStatus.value) cbStatus.value=next; };
      cbAg.addEventListener("input", syncCbStatus);
      cbAp.addEventListener("input", syncCbStatus);
    }

    // Countries picker: group chips tick their members, search filters the list, clear/copy helpers.
    const coListBox=modal.querySelector("#c-country-list");
    if(coListBox){
      const setChecked=(ids,on)=>{ (ids||[]).forEach(id=>{ const cb=coListBox.querySelector(`input.cco[value="${id}"]`); if(cb) cb.checked=on; }); };
      modal.querySelectorAll(".cco-group").forEach(btn=>{
        btn.onclick=()=>setChecked((btn.dataset.ids||"").split(",").filter(Boolean), true);
      });
      const clearBtn=modal.querySelector(".cco-clear");
      if(clearBtn) clearBtn.onclick=()=>coListBox.querySelectorAll("input.cco").forEach(cb=>cb.checked=false);
      const lastBtn=modal.querySelector(".cco-last");
      if(lastBtn) lastBtn.onclick=()=>setChecked(lastCountryIds, true);
      const coSearch=modal.querySelector("#c-country-search");
      if(coSearch) coSearch.oninput=()=>{
        const q=coSearch.value.trim().toLowerCase();
        coListBox.querySelectorAll(".cco-item").forEach(el=>{ el.style.display=(!q||(el.dataset.name||"").includes(q))?"":"none"; });
      };
    }

    const partnersBox=modal.querySelector("#c-partners");
    const contentBox=modal.querySelector("#c-content");
    function partnerRow(p){
      p=p||{name:"",role:"",coFunding:""};
      const div=document.createElement("div"); div.className="line";
      div.innerHTML=`
        <input type="text" list="c-partnerlist" placeholder="Partner name" value="${S.escapeHtml(p.name||"")}" />
        <input type="text" placeholder="Role (e.g. co-host, sponsor)" value="${S.escapeHtml(p.role||"")}" />
        <input type="number" step="0.01" class="pf-cof" placeholder="Co-funding EUR" value="${p.coFunding!==undefined&&p.coFunding!==""?p.coFunding:""}" />
        <button class="tl-iconbtn" type="button" title="Remove">&times;</button>`;
      div.querySelector(".pf-cof").oninput=recomputePartnerBudget;
      div.querySelector(".tl-iconbtn").onclick=()=>{ div.remove(); recomputePartnerBudget(); };
      partnersBox.appendChild(div);
    }
    // Total partner co-funding drives the budget line's Forecast partner, so it is not typed twice.
    function recomputePartnerBudget(){
      const bfp=modal.querySelector("#c-bfp");
      if(!bfp) return; // only when creating a new budget line
      let sum=0, any=false;
      partnersBox.querySelectorAll("input.pf-cof").forEach(inp=>{
        const t=(inp.value||"").trim();
        if(t!==""){ const v=parseFloat(t); if(!isNaN(v)){ sum+=v; any=true; } }
      });
      if(any) bfp.value=sum;
    }
    function contentRow(c){
      c=c||{label:"",url:""};
      const div=document.createElement("div"); div.className="line content";
      div.innerHTML=`
        <input type="text" placeholder="Label (e.g. Brochure)" value="${S.escapeHtml(c.label||"")}" />
        <input type="text" placeholder="URL or path" value="${S.escapeHtml(c.url||"")}" />
        <button class="tl-iconbtn" type="button" title="Remove">&times;</button>`;
      div.querySelector(".tl-iconbtn").onclick=()=>div.remove();
      contentBox.appendChild(div);
    }
    (e.partners||[]).forEach(partnerRow);
    (e.content||[]).forEach(contentRow);
    recomputePartnerBudget();
    modal.querySelector("#c-addpartner").onclick=()=>partnerRow();
    modal.querySelector("#c-addcontent").onclick=()=>contentRow();

    modal.querySelector("#c-cancel").onclick=S.closeModal;
    if(isEdit){
      modal.querySelector("#c-delete").onclick=async()=>{
        const linked=linkedActivities(id).length;
        const msg=(linked?`Delete "${e.name}"? ${linked} linked budget line(s) will stay but lose their link.`:`Delete "${e.name}"?`)+" An admin can restore it from Settings > Deleted items.";
        const ok=await S.confirmDialog(msg);
        if(!ok) return;
        // Remember the linked budget lines, so a restore can link them again.
        const links=linkedActivities(id).map(a=>a.id);
        S.softDelete("events", id, { _links: links });
        linkedActivities(id).forEach(a=>{ a.eventIds=(a.eventIds||[]).filter(x=>x!==id); stampUpdated(a); });
        S.scheduleSave(); S.notify(); S.closeModal(); S.toast("Campaign deleted","success");
      };
    }
    modal.querySelector("#c-save").onclick=async()=>{
      const name=modal.querySelector("#c-name").value.trim();
      const start=modal.querySelector("#c-start").value;
      const bmode=modal.querySelector("#c-bmode").value;
      const orgEntityId=modal.querySelector("#c-entity").value;
      const typeFromField=modal.querySelector("#c-type").value;
      const selectedExisting=[...modal.querySelectorAll("#c-bexlist input.bx-chk:checked")].map(cb=>cb.value);
      // Event type: from the Details tab. When it is left empty and existing budget lines are
      // linked, the event takes the type of the first linked line.
      let activityTypeId=typeFromField;
      if(!activityTypeId && bmode==="existing"){
        const fl=(data.activities||[]).find(x=>x.id===selectedExisting[0]);
        activityTypeId = fl ? (fl.activityTypeId||"") : (e.activityTypeId||"");
      }
      if(!name) return S.toast("Name is required","error");
      if(!start) return S.toast("Start date is required","error");
      if(bmode==="new" && !typeFromField) return S.toast("Pick the event type on the Details tab: the new budget line needs it.","error");
      if(bmode==="new" && !orgEntityId) return S.toast("Set the organising entity above to create a budget line.","error");
      if(bmode==="existing" && selectedExisting.length===0) return S.toast("Pick at least one existing budget line, or switch to create a new one.","error");
      const end=modal.querySelector("#c-end").value;
      if(end && end<start) return S.toast("End date cannot be before the start date","error");

      const partners=[...partnersBox.querySelectorAll(".line")].map(div=>{
        const i=div.querySelectorAll("input");
        return { name:i[0].value.trim(), role:i[1].value.trim(), coFunding:parseFloat(i[2].value)||0 };
      }).filter(p=>p.name);
      const content=[...contentBox.querySelectorAll(".line")].map(div=>{
        const i=div.querySelectorAll("input");
        return { label:i[0].value.trim(), url:i[1].value.trim() };
      }).filter(c=>c.label||c.url);

      // grow partner master list with any new names
      const master=data.settings.partners=data.settings.partners||[];
      partners.forEach(p=>{
        if(!master.some(m=>(m.name||"").trim().toLowerCase()===p.name.toLowerCase()))
          master.push({id:API.uid(),name:p.name});
      });

      // ---- Budget link ----
      const at=S.actTypeById(activityTypeId);
      const typeCatId=(at&&at.apCategoryId)||"";
      const svpId=modal.querySelector("#c-svp").value;
      const verticalId=modal.querySelector("#c-vertical").value;
      const kindVal=modal.querySelector("#c-kind").value;
      const campaignId=(kindVal==="Campaign")?"":((modal.querySelector("#c-campaign")||{}).value||"");
      let primaryId=e.primaryActivityId||"";
      if(bmode==="new"){
        // Create or update the campaign's dedicated line from this campaign's details.
        const bStatus=modal.querySelector("#c-bstatus").value;
        const fg=parseFloat(modal.querySelector("#c-bfg").value)||0;
        const fp=parseFloat(modal.querySelector("#c-bfp").value)||0;
        const ag=parseFloat(modal.querySelector("#c-bag").value)||0;
        const ap=parseFloat(modal.querySelector("#c-bap").value)||0;
        const bpo=modal.querySelector("#c-bpo").value.trim();
        const bapc=modal.querySelector("#c-bapcat").value;
        const bvendor=modal.querySelector("#c-bvendor").value.trim();
        let line=primaryId ? (data.activities||[]).find(x=>x.id===primaryId) : null;
        const isNewLine=!line;
        if(isNewLine){
          line={ id:API.uid(), eventIds:[], svpId:"", verticalId:"", apCategoryId:"", vendor:"", poNumber:"", notes:"",
                 createdBy:S.actorId(), createdAt:new Date().toISOString() };
          (data.activities=data.activities||[]).push(line);
          primaryId=line.id;
        }
        const beforeSig=isNewLine?null:contentSig(line);
        const links=new Set(line.eventIds||[]); links.add(e.id);
        Object.assign(line,{
          name, date:start, eventIds:Array.from(links), entityId:orgEntityId, svpId, verticalId,
          apCategoryId:(bapc||typeCatId), statusId:bStatus,
          ownerId:(modal.querySelector("#c-owner").value||line.ownerId||S.state.currentUserId||""),
          vendor:bvendor, poNumber:bpo,
          forecastGross:fg, forecastPartner:fp, actualGross:ag, actualPartner:ap,
        });
        // A line with an actual value cannot stay "Planned": bump it to "Committed".
        line.statusId=S.autoCommitStatus(line.statusId, line.actualGross, line.actualPartner);
        // Stamp the managed line's update only if it already existed and its content changed.
        delete line.activityTypeId; // budget lines carry the A&P category, not a type
        if(!isNewLine && contentSig(line)!==beforeSig){
          line.updatedBy=S.actorId(); line.updatedAt=new Date().toISOString();
        }
      } else if(bmode==="existing"){
        // Link this campaign into the selected existing lines; unlink from any deselected.
        const sel=new Set(selectedExisting);
        (data.activities||[]).forEach(a=>{
          const has=(a.eventIds||[]).includes(e.id);
          if(sel.has(a.id) && !has){ a.eventIds=[...(a.eventIds||[]), e.id]; stampUpdated(a); }
          else if(!sel.has(a.id) && has){ a.eventIds=(a.eventIds||[]).filter(x=>x!==e.id); stampUpdated(a); }
        });
        primaryId=""; // no dedicated managed line when linking existing
      } else {
        // bmode "none" (agenda only): detach any budget. Unlink this event from all budget lines,
        // and delete the campaign's own dedicated line if it is now orphaned. Shared lines that
        // still serve other campaigns are only unlinked, never deleted.
        const primaryLineId=e.primaryActivityId;
        (data.activities||[]).forEach(a=>{ if((a.eventIds||[]).includes(e.id)){ a.eventIds=(a.eventIds||[]).filter(x=>x!==e.id); stampUpdated(a); } });
        if(primaryLineId){
          const idx=(data.activities||[]).findIndex(x=>x.id===primaryLineId);
          if(idx>=0 && ((data.activities[idx].eventIds||[]).length===0)) S.softDelete("activities", data.activities[idx].id);
        }
        primaryId="";
      }

      // Outcomes. Start from what the item already has, so numbers in hidden (older) metrics are
      // kept; only the metrics shown in the form are set or cleared.
      const outcomes=JSON.parse(JSON.stringify((isEdit&&e.outcomes)||{}));
      S.OUTCOME_METRICS.forEach(m=>{
        delete outcomes[m.key];
        const subT=m.kind==="pa"?"p":"t";
        const tv=parseFloat(modal.querySelector(`#c-oc-${m.key}-t`).value)||0;
        const av=parseFloat(modal.querySelector(`#c-oc-${m.key}-a`).value)||0;
        if(tv||av){ outcomes[m.key]=m.kind==="pa"?{p:tv,a:av}:{t:tv,a:av}; }
      });

      // Cluster comes from the organising entity (the same entity list budget lines use), so the
      // two can never diverge. Fall back to the manually picked cluster only when there is no entity.
      const orgEntity=orgEntityId?S.entityById(orgEntityId):null;
      const cluster=orgEntity?(orgEntity.group||""):modal.querySelector("#c-cluster").value;

      const countryIds=[...modal.querySelectorAll("#c-country-list input.cco:checked")].map(x=>x.value);
      try { localStorage.setItem("mb_last_country_ids", JSON.stringify(countryIds)); lastCountryIds=countryIds.slice(); } catch(err) {}
      const base={
        ...e, name, kind:kindVal,
        activityTypeId,
        start, end: end||"",
        tbc: modal.querySelector("#c-tbc").checked ? true : undefined,
        entityId:orgEntityId,
        cluster,
        ownerId:modal.querySelector("#c-owner").value,
        svpId, verticalId, campaignId,
        campaignCode:modal.querySelector("#c-code").value.trim(),
        goal:modal.querySelector("#c-goal").value||undefined,
        info:modal.querySelector("#c-info").value,
        countryIds,
        partners, content, outcomes,
        primaryActivityId:primaryId,
        fullyPartnerFunded: bmode==="partner" ? true : undefined,
        paidBy: bmode==="partner" ? modal.querySelector("#c-paidby").value : undefined,
        paidByName: bmode==="partner" ? (modal.querySelector("#c-paidname").value.trim()||undefined) : undefined,
        entity:undefined, owner:undefined, type:undefined, globalCampaignId:undefined, // drop legacy fields
      };
      // CustomerLink Campaign: one link for the event and its budget lines. Lines that had no link,
      // or the old one, get the new one; the event's Content & assets list gets it too.
      const clOld=S.customerLinkOfEvent(e), clNew=S.normUrl(modal.querySelector("#c-clink").value);
      base.customerLinkUrl=clNew||undefined;
      if(!clNew && clOld){
        // Cleared on purpose: take the old link off the event and the budget lines that had it.
        base.content=(base.content||[]).filter(c=>!((c.label||"")===S.CLINK_LABEL && (c.url||"").trim()===clOld));
        (data.activities||[]).forEach(a=>{ if((a.eventIds||[]).includes(e.id) && a.customerLinkUrl===clOld){ delete a.customerLinkUrl; stampUpdated(a); } });
      }
      if(clNew){
        base.content=S.contentWithLink(base.content, clNew, clOld);
        (data.activities||[]).forEach(a=>{
          if(!(a.eventIds||[]).includes(e.id)) return;
          if(!a.customerLinkUrl || a.customerLinkUrl===clOld){ if(a.customerLinkUrl!==clNew){ a.customerLinkUrl=clNew; stampUpdated(a); } }
        });
      }
      // Stamp "updated by/on" only when the campaign content really changed (not a no-op save).
      let updated=base;
      if(isEdit && contentSig(base)!==contentSig(e)){
        updated={ ...base, updatedBy:S.actorId(), updatedAt:new Date().toISOString() };
      }
      if(isEdit){ const idx=data.events.findIndex(x=>x.id===id); data.events[idx]=updated; }
      else data.events.push(updated);
      S.scheduleSave(); S.notify(); S.closeModal();
      const kindWord=(updated.kind||"Event")==="Campaign"?"Campaign":"Event";
      S.toast(kindWord+(isEdit?" updated":" created")+(bmode==="new"||bmode==="existing"?" and linked to the budget":bmode==="partner"?" (fully partner funded)":""),"success");
      if(opts.onSaved) opts.onSaved(updated);
    };
  }

  // Countries last tagged on an event, remembered so "Copy from last" is quick across forms.
  let lastCountryIds = [];
  try { lastCountryIds = JSON.parse(localStorage.getItem("mb_last_country_ids") || "[]") || []; } catch(e) { lastCountryIds = []; }

  // Country picker for the event form: one-click group chips, a searchable checklist, and a
  // "copy from last" shortcut. Countries are just tags (relevance), not tied to budget.
  function countriesPickerHtml(data, selectedIds){
    const sel = new Set(selectedIds || []);
    const countries = (data.settings.countries || []).slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"",undefined,{sensitivity:"base"}));
    const groups = (data.settings.countryGroups || []).slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"",undefined,{sensitivity:"base"}));
    if(!countries.length){
      return `<h3 style="margin:12px 0 4px">Countries</h3><p class="muted small">No countries defined yet. An admin can add them in Settings.</p>`;
    }
    const pill = "display:inline-flex; align-items:center; gap:5px; border:1px solid var(--bd-e5e7eb); border-radius:14px; padding:3px 9px; font-size:12px; cursor:pointer; margin:2px;";
    const gpill = "border:1px solid var(--bd-cbd5e1); background:var(--bg-f1f5f9); border-radius:14px; padding:3px 10px; font-size:12px; cursor:pointer; margin:2px;";
    const groupChips = groups.map(g=>`<button type="button" class="cco-group" data-ids="${(g.countryIds||[]).join(',')}" style="${gpill}" title="Tick all countries in ${S.escapeHtml(g.name)}">+ ${S.escapeHtml(g.name)}</button>`).join("");
    const boxes = countries.map(c=>`<label class="cco-item" data-name="${S.escapeHtml((c.name||'').toLowerCase())}" style="${pill}"><input type="checkbox" class="cco" value="${c.id}" ${sel.has(c.id)?"checked":""}/> ${S.escapeHtml(c.name)}${c.global?' <span class="muted small">(global)</span>':''}</label>`).join("");
    const helpers = `${groupChips}${lastCountryIds.length?`<button type="button" class="cco-last" style="${gpill}" title="Use the countries from the last event you tagged">Copy from last</button>`:''}<button type="button" class="cco-clear" style="${gpill}" title="Clear all">Clear</button>`;
    return `
      <h3 style="margin:12px 0 4px">Countries <span class="muted small">(who is this relevant to?)</span></h3>
      <div style="margin-bottom:6px">${helpers}</div>
      <input id="c-country-search" type="text" placeholder="Type to filter countries..." style="margin-bottom:6px" />
      <div id="c-country-list" style="max-height:160px; overflow:auto; border:1px solid var(--bd-eef0f3); border-radius:6px; padding:4px 6px;">${boxes}</div>`;
  }

  // Mark a budget line as updated now by the current user (used when an event action changes its links).
  function stampUpdated(a){ a.updatedBy=S.actorId(); a.updatedAt=new Date().toISOString(); }

  // Signature of a record's content, ignoring audit fields, to tell a real edit from a no-op save.
  function contentSig(o){
    const skip={createdAt:1,updatedAt:1,createdBy:1,updatedBy:1};
    const c={}; Object.keys(o).sort().forEach(k=>{ if(!skip[k]) c[k]=o[k]; });
    return JSON.stringify(c);
  }

  window.MB_TIMELINE = { render, openCampaignModal };
})();
