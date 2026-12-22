// Online help: the "?" button in the header (or the ? key) opens a help window with topics on
// the left, a search box, and the text on the right. It opens on the topic for the tab you are on.
// KEEP THIS FILE IN STEP WITH THE APP: every change to what users see or do gets its help text
// updated here in the same release (see CLAUDE.md). "What's new" is read from CHANGELOG.md.
(function () {
  const S = window.MB_STATE;

  // Each topic: id, title, the tabs it belongs to (opens there by default), admin (shown with a tag),
  // and html. Keep sentences short and plain; buttons and labels in <b> exactly as they read in the app.
  const TOPICS = [
    { id: "start", title: "Getting started", tabs: [], html: `
      <p>Marketing Hub is where the team plans campaigns and events and tracks the marketing budget. It runs in your browser and shares its data through the <b>MarketingHub</b> folder in our Teams library, synced to your computer by OneDrive.</p>
      <p>Use <b>Chrome</b> or <b>Edge</b>. Safari and Firefox cannot open the shared folder.</p>
      <h4>First time on a computer</h4>
      <ol>
        <li>Make sure OneDrive syncs the MarketingHub folder to your computer.</li>
        <li>On the login screen, click <b>Connect to shared folder...</b>, pick the MarketingHub folder and allow access.</li>
        <li>Pick your name and type <b>1234</b>. The app then asks you to choose your own password.</li>
      </ol>
      <p>Your name is not in the list? Ask an admin to add you and publish the setup, then connect again.</p>
      <h3>View as another user (super admin)</h3>
      <p>A super admin can open the menu under their name and pick <b>View as another user</b>. The app then shows that person's profile: their tabs, their rights and their home cluster, without asking for their password. A dark bar at the top says whose profile you are viewing. Anything you change while viewing is recorded under your own name, so the history stays true. Click <b>Back to my own profile</b> in the bar or the menu to return. Reloading the page or Switch user also ends it.</p>
      <h4>The top bar</h4>
      <table class="help-table">
        <tr><td><b>Inbox N</b></td><td>Events proposed from emails, waiting for your review.</td></tr>
        <tr><td><b>Shared &middot; up to date</b></td><td>You are connected to the shared folder and everything you did is published. Click it to check for updates.</td></tr>
        <tr><td><b>Shared &middot; 3 changes to publish</b> and <b>Publish</b></td><td>You have changes your colleagues cannot see yet. Click <b>Publish</b> right next to it.</td></tr>
        <tr><td><b>No access</b>, <b>Folder not found</b>, <b>Local only</b></td><td>You are not on the shared data. Click the pill to fix it before you edit.</td></tr>
        <tr><td>Clock icon</td><td>Hover to see when your data and the shared files were last updated.</td></tr>
        <tr><td>Your name</td><td>Opens a small menu: pick a <b>Theme</b> (Light, Dark, or Auto to follow your computer), unlock admin settings with the pin, or <b>Switch user</b> to log out. The theme is remembered on this computer. A super admin also sees <b>View as another user</b> here.</td></tr>
      </table>` },

    { id: "roles", title: "Roles and passwords", tabs: [], html: `
      <table class="help-table">
        <tr><th>Role</th><th>What you can do</th></tr>
        <tr><td>Super admin</td><td>Everything an admin can do, plus <b>View as another user</b>: see the app as any colleague, without their password. Only a super admin can make someone super admin (while there is none yet, an admin can name the first one in Users &amp; access). The email inbox is filled by the super admin.</td></tr>
        <tr><td>Admin</td><td>Everything, including users, publishing the setup, deleted items and who sees each year's budget.</td></tr>
        <tr><td>Budget owner</td><td>Edit budget lines and events, Data &amp; sharing. View (not change) the Budget structure section: the entities setup and the budget. A year's budget shows once an admin releases it to budget owners or everyone.</td></tr>
        <tr><td>Marketing user</td><td>Edit campaigns and events, view the budget, Reporting, Outcomes and the budget structure. A year's budget shows once an admin releases it to everyone.</td></tr>
        <tr><td>Campaigns viewer</td><td>View Campaigns &amp; events only.</td></tr>
      </table>
      <p>Your password works on every computer: it is stored, scrambled, in the shared folder. Forgot it? An admin clicks <b>Reset password</b> in Settings &gt; Users &amp; access, and you log in with 1234 again.</p>
      <p>Click your name in the top bar and choose "Unlock admin settings (pin)" to open the admin parts of Settings for one session.</p>` },

    { id: "budget", title: "Budget", tabs: ["budget"], html: `
      <p>The Budget tab lists every budget line: one cost on one date for one entity. It opens on the current year and on your home cluster, if an admin set one.</p>
      <h4>Filters and columns</h4>
      <p>Pick the year with the year buttons, then a cluster and entity, or type in Search. Month and M1 zone are under <b>More filters</b> (the number on it tells how many of those are set). Click a column header to sort or filter that column, Excel-style. <b>Columns</b> chooses which columns show and in what order: by default you see date, name (with A&amp;P category and vendor under it), entity, status, owner and the net amounts; quarter, budget code, SVP, vertical, A&amp;P category, gross and partner amounts and the rest can be switched on there.</p>
      <h4>Budget left</h4>
      <p>The card above the table shows the yearly budget, planned (forecast net), spent (actual net), left after planned and left after actual. Pick one entity to see its budget code; open <b>Per budget code</b> to see every code in your selection. Red means over budget. The card always covers the whole year: quarter, month and search do not change it.</p>
      <p><b>A budget that is not released yet.</b> Admins decide who sees each year's budget, with <b>Budget visible to</b> at the bottom of the card (and in Settings &gt; Budget structure &gt; Budget): Everyone, Admins and budget owners, or Admins only. Until a year is released to you, the card, Reporting and Budget structure say "Not released yet" and show only planned and spent. Admins: publish the setup after changing it, so the team gets it.</p>
      <h4>Adding a line</h4>
      <p><b>A&amp;P planning file</b> (next to + New budget line) fills the finance A&amp;P planning template for a year you choose: one row per budget line, with the M3 team, budget code, dates, A&amp;P category, SVP, partner and the forecast net in kEUR in the line's month. Cancelled lines are left out. The M3 team comes from the line's entity: Digital &amp; Data is D&amp;D, Cloud Entities is Cloud, the OB Europe entities go to their CSE team by country, and "Vertical OB" is CSE - Verticals. After the download, a summary shows lines that were left out or need a check. Fill in the description and worldwide initiative yourself.</p>
      <p>Click <b>+ New budget line</b>, or click a row to open it (the &#9776; button on each row also has Copy and Delete). Name, date, cluster, entity and A&amp;P category are required. A new line starts on your home cluster, so the entity list only shows your entities; pick another cluster if you need one. The cluster and entity lists follow the year of the date, so retired ones (such as Pan European from 2027) are not offered. Net is always gross minus the partner part. Entering an actual amount moves a Planned line to Committed. Tick <b>Fully partner funded</b> when a partner pays the whole cost: the partner amounts then follow gross and net stays 0. Link the line to one or more campaigns or events so it shows up in Outcomes.</p>
      <p><b>Linked campaigns / events</b> only lists the campaigns and events that run in the year of the line's date (it updates when you change the date). Ones the line is already linked to always stay in the list.</p>
      <p><b>Split across months.</b> For a cost that runs over the year (a yearly event, a subscription), enter the total amount, tick <b>Split across months</b> under the amounts and pick the months. On save the app makes one budget line per month, with the amounts shared evenly (rounded to the cent; the last month takes the remainder) and dated in each month. It also works on an existing line: that line becomes the first ticked month with its share, and the other months are added as new lines. Each month's line can be edited on its own afterwards.</p>
      <p>The <b>A&amp;P category</b> is the marketing budget bucket the line is filed under (Lead generation campaigns, Account Based Marketing, Content and Sales enablement...). Budget lines have no activity type: what kind of activity it is shows on the campaign or event it is linked to (its goal and event type). A line created from an event gets its A&amp;P category from the event's goal. Reporting shows the totals per A&amp;P category.</p>
      <p><b>CustomerLink Campaign</b> takes the link to the campaign in CLinks. It is the same link as on the linked campaigns and events: fill it in here or on the event form and it shows on both (and under Content &amp; assets). The CustomerLink column in the table opens it.</p>
      <p>When you are done, click <b>Publish</b> in the top bar so the team sees it.</p>` },

    { id: "events", title: "Campaigns & events", tabs: ["timeline"], html: `
      <p>The agenda as a timeline: a bar per campaign or event, a diamond for single-day items, a green euro badge when it has a budget line.</p>
      <p>A <b>campaign</b> is an umbrella; an <b>event</b> has a date and usually a place, and can be part of a campaign.</p>
      <h4>View</h4>
      <p>The tab opens on your home cluster, if an admin set one, so you see all events of your cluster. Pick a year with the year buttons: the whole year then fits the screen, January to December. The timeline fills the width and height of your window and adjusts when you resize it; scroll inside it to see more rows. Filter on quarter, cluster, SVP, vertical or search. In <b>Quarter</b>, <b>SVP</b> and <b>Vertical</b> you can tick several values, for example Q1 and Q3 or two SVPs; nothing ticked means all, and <b>(not set)</b> shows items without an SVP or vertical. Kind, month, M1 zone, entity and country are under <b>More filters</b>. <b>Group by</b> and <b>Color by</b> change the view, for example by SVP or vertical. Click a bar, a name or a row to open its card.</p>
      <p>Badges next to a bar show who pays. The green <b>€</b> means it has our budget. A purple badge means someone else pays in full: a handshake for a partner, a building for another entity, a globe for global marketing. Both badges together mean our budget line is partly paid by a partner. Hover over a badge to see the name.</p>
      <p>Tick <b>Not confirmed yet (TBC)</b> under the dates of an event or campaign when it is not final. It then shows shaded on the timeline, and the agenda slide adds "(TBC)" after its name. Untick it once it is confirmed.</p>
      <p>To make a similar item, click it on the timeline and click <b>Duplicate</b> on its card. A new item opens with the same details and "(copy)" after the name. Change the dates or anything else and click <b>Create</b>. Outcomes, budget lines and the CustomerLink are not copied.</p>
      <p><b>Names</b> (right above the timeline) chooses where the names show: <b>On the timeline</b>, next to each bar or diamond with the entity in the left column (the classic look, as in the presentations), <b>In the list</b>, in the left column with the entity and dates under each name, or <b>Both</b>. Your choice is remembered.</p>
      <h4>The form</h4>
      <table class="help-table">
        <tr><td><b>Details</b></td><td>Name, kind (picking Campaign sets the event type to Campaign; you can still change it), start and end, owner, cluster, organising entity, SVP, vertical, goal, event type, part of campaign (only campaigns that run in the year of the start date), campaign code, notes, countries.</td></tr>
        <tr><td><b>Partners &amp; content</b></td><td>Partners with role and co-funding, and links to decks, pages and recordings.</td></tr>
        <tr><td><b>Budget</b></td><td>The budget link: "No budget line (agenda only)" for a new item, or create a new line, or link existing lines. Choose <b>Paid in full by someone else (no impact on our budget)</b> when another party pays it all. Pick who pays in <b>Paid by</b> (partner, other entity or global marketing) and type the name in <b>Who</b>. No budget line is made, and the card and timeline show who pays.</td></tr>
        <tr><td><b>Outcomes</b></td><td>Target and actual for six results: registrations, attendees, leads, contacts, customer accounts invited and customer accounts attending. They are the same for every goal.</td></tr>
      </table>
      <p>The cluster and organising entity lists follow the year of the start date: only clusters and entities in use that year are offered (for example, no Pan European in 2027). Change the start date and the lists update. An item that already has a cluster or entity keeps it. A new item starts on your home cluster, if an admin set one.</p>
      <p><b>Goal</b> is what the item is for: Lead Generation, Awareness or Customer Intimacy. Picking it fills the A&amp;P category on the Budget tab for you (Lead generation campaigns, Enhance market awareness and perception, Customer intimacy); you can still change it there. The event type is the means (Event, Tradeshow, ABM, Advertising...), so types that are really goals are not offered there. You can group and color the timeline by goal, use it for agenda lanes and details, and group Outcomes by it.</p>
      <p><b>CustomerLink Campaign</b> (Details tab) is the link to the campaign in CLinks. It is one link shared with the item's budget lines: fill it in on the event or on a budget line and it shows on the other too, and under Content &amp; assets. Clearing it on the event also takes it off the budget lines that had it.</p>
      <p>Deleting an item keeps its budget lines (they lose the link). An admin can restore it.</p>` },

    { id: "viewer", title: "Events viewer to share", tabs: ["timeline"], html: `
      <p><b>Download</b> &gt; <b>Events viewer (HTML)</b> makes one file with all campaigns and events built in. Share it by Teams or email: anyone can open it in a browser, without logging in and without access to the team folder. It has the timeline and a list, the same filters (year, quarter, cluster, entity, SVP, vertical, kind, country, search) and the details of each item.</p>
      <p>It holds no budget lines, amounts, outcomes or partner co-funding, and from users only their names. It is a snapshot: it shows when it was made, and later changes need a new file.</p>` },
    { id: "agenda", title: "Download agenda (PowerPoint)", tabs: ["timeline"], html: `
      <p><b>Download</b> &gt; <b>Agenda (PowerPoint)</b> makes a roadmap slide in the Orange style from the current view. It uses the filters set on the page, including the SVPs and verticals you ticked, and the pop-up names them.</p>
      <p>In the pop-up you choose the title, the year, campaigns and/or events, what the lanes are (cluster, campaign, entity, type, kind, owner, SVP, vertical, goal or one lane), the order of the lanes and of the items, and up to three details per item (dates, goal, type, owner, entity, cluster, countries, campaign, partners, SVP, vertical), in the order you tick them. Legend and quarter labels can be switched off. Your choices are remembered; <b>Reset to defaults</b> clears them.</p>
      <p>When everything does not fit on one slide, you get as many slides as needed. Lanes are kept together on a slide; a lane too big for one slide continues on the next, marked "(cont.)". The pop-up tells you how many slides you will get, and each slide shows its number at the bottom.</p>
      <p>Each box is at most three lines high: the name in bold, then the details on the same line, separated by dots. Short events get a box of about six weeks so the text has room. Text that does not fit is cut off with "…"; the full name is still in the app.</p>
      <p>Amounts and notes never go on the slide. Fewer details per box means shorter text and fewer cut-offs.</p>` },

    { id: "reporting", title: "Reporting", tabs: ["reporting"], html: `
      <p>The budget by month, as a table or as charts. The matrix has a row per entity (grouped by M1 zone and cluster) and a column per month. Switch between gross, net and partner. The entity view drills into one cluster or entity.</p>
      <p><b>Forecast and actual.</b> Each entity and cluster has three rows: <i>Forecast</i> (grey, in italics), <b>Actual</b> (in bold) and <b>Difference</b> (actual minus forecast). The difference is red with a + when you spent more than forecast, and green with a − when you spent less. It only counts months that have an actual, so months not booked yet do not show as "under forecast". An actual above its forecast also gets a light red background. Use the <b>Show forecast</b>, <b>Show actual</b> and <b>Show difference</b> checkboxes to pick which rows you see, for example only the actuals. At least one stays ticked, and the app remembers your choice on that computer. The entity drill-down and the Excel export have the difference too.</p>
      <p>Under the matrix, <b>By A&amp;P category</b> shows the forecast and actual per A&amp;P category for the year and scope you picked.</p>
      <h3>Charts</h3>
      <p>Click <b>Charts</b> at the top to build your own chart from the same filters (year, quarter, month, cluster, entity, measure).</p>
      <ul>
        <li><b>Quick pick</b>: ready-made charts, such as forecast vs actual by month, spend over the year vs budget, budget by cluster, or the share per A&amp;P category.</li>
        <li><b>Chart type</b>: bar, stacked, horizontal, line, pie or doughnut.</li>
        <li><b>Labels</b>: write the numbers on the chart itself: <i>Amount</i>, <i>Percentage</i> or <i>Amount and %</i> (None hides them). In a pie or doughnut the percentage is the share of the whole; in stacked bars, the share of that column; in other charts, the share of the series total. Labels that do not fit in a small slice are left out; the tooltip and the table under the chart still show them. Labels are part of <b>Download image</b>.</li>
        <li><b>Group by</b>: what the bars or slices are: month, quarter, M1 zone, cluster, entity, A&amp;P category, SVP, vertical, owner, status, vendor or budget code.</li>
        <li><b>Split by</b>: forecast next to actual, or one color per cluster, A&amp;P category, status and so on.</li>
        <li><b>Values</b>: forecast, actual or both. <b>Show</b> keeps the top 5, 10 or 15 and puts the rest in "Other".</li>
        <li><b>Budget</b> adds the yearly budget (by M1 zone, cluster or entity, or spread over the months). <b>Cumulative</b> adds up the months, so you see how spending builds up against the budget.</li>
      </ul>
      <p>Click a bar to open those lines in Budget (when grouped by cluster or entity). The table under the chart shows the numbers. <b>Download image</b> saves the chart as a picture for a slide or an email. Your last chart is remembered on this computer.</p>
      <p><b>Export to Excel</b> downloads the year as a workbook.</p>` },

    { id: "outcomes", title: "Outcomes", tabs: ["outcomes"], html: `
      <p>What campaigns and events delivered against what they cost. Results come from each item's Outcomes tab; spend comes from its linked budget lines (a line linked to several events is split equally).</p>
      <p>Every campaign and event has the same six results on its Outcomes tab. Enter a target when you plan and the actual when it is done:</p>
      <table class="help-table">
        <tr><th>You enter</th><th>The app calculates</th></tr>
        <tr><td>Registrations, attendees, leads, contacts, customer accounts invited, customer accounts attending</td><td>No-show rate, cost per lead, cost per contact, accounts attending vs invited, cost per attending account</td></tr>
      </table>
      <p>The goal (Lead Generation, Awareness, Customer Intimacy) no longer changes the fields; it decides under which goal the item is counted in this report. Results that were used before (SQL, opportunities, pipeline, revenue, reach, engagement, website visits, senior decision makers, follow-up meetings, satisfaction, influenced pipeline) are no longer shown, but numbers already entered are kept in the data.</p>
      <p>The buttons at the top pick a goal. <b>All goals</b> shows one card per goal; click Open to see its KPIs, table and chart. A yellow note tells you how many items have no goal yet; <b>Show them</b> lists them so you can add one. Filter on SVP or vertical, and group by M1 zone, cluster, entity, SVP, vertical, goal, month or quarter, and pick what the chart shows.</p>
      <p>Rates and costs only count the items that have the numbers they need. For example, the no-show rate only uses items with both registrations and attendees filled in.</p>
      <p>Outcomes is only as good as what is filled in: enter actuals after each event and link the right budget lines.</p>` },

    { id: "sharing", title: "Publishing and updates", tabs: [], html: `
      <p>Your changes are saved in your browser at once, but colleagues only see them after you <b>publish</b>.</p>
      <ul>
        <li><b>Publish</b> (top bar, next to the status) merges your new, changed and deleted rows into the shared files and pulls in colleagues' changes. A colleague's row you did not touch is never removed.</li>
        <li>When the app opens, and when you click the <b>Shared</b> status in the top bar, it loads the shared data so you see what the team sees.</li>
        <li>If you have unpublished changes at that moment, it asks first: <b>Publish my changes</b> (usual), <b>Decide later</b>, or <b>Discard mine, load shared</b> (cannot be undone).</li>
        <li>When an admin publishes a new setup, a pop-up lists what changed. Click <b>Pull the new setup</b>. Your budget lines and events are not touched.</li>
      </ul>
      <p>Publish at the end of every working session, and use the same browser each time.</p>
      <p><b>Test kit (dev version only, admins).</b> Settings &gt; Data &amp; sharing &gt; <b>Make test kit (zip)</b> packs a copy of the connected test folder into one zip, with instructions inside (HOW-TO-TEST.txt). Every password in the kit is 1234, so testers log in as any user and never get the real passwords. The tester opens the dev link in Chrome or Edge and clicks <b>Install the test kit (zip)...</b> on the login screen (also in this card). The app reads the zip, creates a MarketingHub-TEST folder where they choose (for example Documents), puts the files in it, connects to it and replaces the data in that browser with the kit's data. Unzipping by hand and using <b>Connect to shared folder...</b> works too. What they change stays on their own computer. The button only works from a folder whose name contains TEST and does not show in the production app.</p>
    ` },

    { id: "inbox", title: "Email inbox", tabs: [], html: `
      <p>Events announced by email can be turned into proposals without retyping. Filling the inbox is a <b>super admin</b> option only: forward the email to the super admin, who has the proposals prepared (with Claude) and checked for duplicates. When proposals are waiting, an orange <b>Inbox N</b> button shows in the top bar for everyone who can edit campaigns.</p>
      <ul>
        <li><b>Review &amp; add</b> opens the event form already filled in. Check, complete and save: the event is added and published.</li>
        <li><b>Reject</b> drops the proposal.</li>
        <li><b>Mark as handled</b> clears a proposal marked "Already in Marketing Hub" (same start date and a similar name).</li>
      </ul>
      <p>Names the app could not match (an unknown entity or owner) are flagged. "No changes to publish" after accepting is normal: accepting publishes straight away.</p>` },

    { id: "settings", title: "Settings", tabs: ["settings", "budget-structure", "data", "users", "trash"], admin: true, html: `
      <table class="help-table">
        <tr><td><b>Budget structure &gt; Entities setup</b></td><td>Entities with their cluster, M1 zone, default owner, budget code per year and active years. The active years decide which entities and clusters the forms and filters offer for a given year.</td></tr>
        <tr><td><b>Budget structure &gt; Budget</b></td><td>M1 zone &gt; cluster &gt; entity with each yearly budget. Admins set the numbers or copy last year forward, and choose who sees each year's budget (Everyone, Admins and budget owners, or Admins only); others can view it once it is released to them. Non-admins also get a read-only view of the entities setup. The Budget tab and Reporting take their yearly budget from here, counting only the entities active in that year.</td></tr>
        <tr><td><b>SVPs &amp; verticals</b></td><td>Two lists used for reporting on budget lines and events: <b>SVPs</b> (such as Data &amp; AI or Customer Experience) and <b>Verticals</b>, the industries (such as BFSI or Manufacturing). A budget line or event can have one of each. "N.A." (not applicable) is always in both lists. Click the years on a chip to set when it is used. If an item is in the wrong list, click its arrow to move it: the budget lines and events that use it move with it.</td></tr>
        <tr><td><b>Event types &amp; A&amp;P</b></td><td>Event types (the means: Event, Tradeshow, ABM...) with their default A&amp;P category, and the A&amp;P categories budget lines are filed under. Each can have years (Active from / Until).</td></tr>
        <tr><td><b>Countries, Statuses</b></td><td>The other lists used in budget lines and events. Statuses can have years too.</td></tr>
        <tr><td><b>Users &amp; access</b></td><td>Add users, set role and home cluster, deactivate, reset a password to 1234. Also the admin pin.</td></tr>
        <tr><td><b>Data &amp; sharing</b></td><td>The shared folder, publish setup and budget &amp; events, file dates, backups and Excel exports, the second folder (bridge).</td></tr>
        <tr><td><b>One-time cleanup</b> (in Data &amp; sharing)</td><td>Tidies the 2026 test-year data once: goals on events, old event types replaced, hidden domain tags turned into an SVP or vertical where possible. Preview first, then Apply, then publish the setup and your budget &amp; events.</td></tr>
        <tr><td><b>Bulk import</b></td><td>Load budget lines from an Excel file: pick the sheet, map the columns, check, import.</td></tr>
        <tr><td><b>Deleted items</b></td><td>Restore deleted lines and events, or delete them for good.</td></tr>
      </table>
      <h3>Lists per year</h3>
      <p>Entities, SVPs, verticals, event types, A&amp;P categories and statuses can each have an <b>Active from</b> and <b>Until</b> year. A form only offers what is active in the year of the budget line or event (its date), and the lists update when you change the date. Something that stops is not deleted: items that already use it keep it, and reports and filters still show it. So to stop using a vertical or type from 2027, set Until to 2026 instead of deleting it.</p>
      <p>Reporting and Outcomes follow the year too: their cluster and entity lists only show what is active in the year you picked, plus anything that still has budget or lines that year.</p>
      <p>Setup changes are saved on your computer first. The bottom of the Settings menu shows when they are not published yet, with a <b>Publish setup</b> button.</p>
      <p><b>Adding a colleague:</b> add them in Users &amp; access, publish the setup, and tell them to connect to the shared folder and log in with 1234. When someone leaves, deactivate rather than delete.</p>` },

    { id: "faq", title: "Problems and questions", tabs: [], html: `
      <table class="help-table">
        <tr><td>A colleague does not see my change</td><td>Click <b>Publish</b> in the top bar, then ask them to click the <b>Shared</b> status in theirs.</td></tr>
        <tr><td>I see old data</td><td>Click the <b>Shared</b> status in the top bar to load the latest. On <b>No access</b>, click it and allow access.</td></tr>
        <tr><td>Folder not found</td><td>OneDrive is not syncing or the folder moved. Check OneDrive, then reconnect in Settings &gt; Data &amp; sharing.</td></tr>
        <tr><td>Chrome says "Can't open this folder"</td><td>Pick the MarketingHub folder itself, not Documents or the OneDrive root.</td></tr>
        <tr><td>"A newer setup is available"</td><td>An admin changed the setup. The pop-up lists what. Click <b>Pull the new setup</b>.</td></tr>
        <tr><td>"Your setup changes are not published"</td><td>The setup on this computer differs from the shared one. Click <b>Show details</b> to see exactly which item and field changed, from what to what. If you did not make that change on purpose, click <b>Later</b> and check with the person who last published.</td></tr>
        <tr><td>I deleted something by mistake</td><td>An admin restores it in Settings &gt; Deleted items.</td></tr>
        <tr><td>The agenda has many slides</td><td>Use fewer details per box, or filter on one cluster or quarter.</td></tr>
        <tr><td>I work on two computers</td><td>Publish on the first before you switch, then click the <b>Shared</b> status on the second.</td></tr>
        <tr><td>The login says "The shared folder is not answering"</td><td>The browser could not read the team folder within a few seconds, usually because OneDrive is not running or the files are online only. You can still log in, but you may not see the latest data. Start OneDrive, set the folder to <b>Always Keep on This Device</b>, and reload. If Finder opens the files but Chrome does not, reconnect the folder with <b>Connect to another shared folder...</b> and pick the same folder again.</td></tr>
        <tr><td>The yearly budget differs between pages</td><td>Every page takes the yearly budget from Settings &gt; Budget structure &gt; Budget, counting only entities that are active in that year. An amount stored on an entity that has ended does not count; make the entity active again if it should.</td></tr>
      </table>` },

    { id: "new", title: "What's new", tabs: [], html: `<p class="muted small">After each new release, a short overview pops up once when you open the app. The full release notes are here.</p><div id="help-news" class="muted">Loading...</div>` },
  ];

  const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&gt;/g, ">").replace(/\s+/g, " ").toLowerCase();

  function currentTab() {
    const t = document.querySelector("#app-header .tab.active");
    const panel = document.querySelector("#app-main .tab-panel.active");
    return (panel && panel.id.replace(/^tab-/, "")) || (t && t.dataset.tab) || "";
  }
  function topicForTab(tab) {
    const t = TOPICS.find((x) => x.tabs.includes(tab));
    return t ? t.id : "start";
  }

  // "What's new": the latest versions from CHANGELOG.md, shown as short lists.
  async function loadNews(host) {
    try {
      const res = await fetch("CHANGELOG.md", { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      const md = await res.text();
      // Production shows released versions only; the dev copy also shows what is not released yet.
      const dev = window.MB_CONFIG && window.MB_CONFIG.env === "dev";
      const blocks = md.split(/\n(?=## \[)/).filter((b) => b.startsWith("## [") && (dev || !b.startsWith("## [Unreleased]"))).slice(0, 4);
      host.className = "";
      host.innerHTML = blocks.map((b) => {
        const lines = b.split("\n");
        const head = lines[0].replace(/^## /, "").replace(/\[|\]/g, "");
        const items = [];
        lines.slice(1).forEach((l) => {
          if (/^- /.test(l)) items.push(l.slice(2).trim());
          else if (/^\s{2,}\S/.test(l) && items.length) items[items.length - 1] += " " + l.trim();
        });
        return `<h4>${S.escapeHtml(head)}</h4><ul>${items.map((i) => `<li>${S.escapeHtml(i)}</li>`).join("")}</ul>`;
      }).join("") || '<p class="muted">No release notes found.</p>';
    } catch (e) {
      host.innerHTML = "Release notes are not available offline.";
    }
  }

  function open(topicId) {
    const ver = (window.MB_CONFIG && window.MB_CONFIG.appVersion) || "";
    const topics = TOPICS;
    const m = S.openModal(`
      <div class="help-head">
        <h2>Help</h2>
        <input id="help-q" type="search" placeholder="Search help..." autocomplete="off" />
        <button class="link" id="help-close" aria-label="Close help">&times;</button>
      </div>
      <div class="help-body">
        <nav class="help-nav" id="help-nav">${topics.map((t) =>
          `<a href="#" data-id="${t.id}">${S.escapeHtml(t.title)}${t.admin ? ' <span class="help-tag">admins</span>' : ""}</a>`).join("")}</nav>
        <div class="help-content" id="help-content"></div>
      </div>
      <div class="help-foot muted small">Marketing Hub v${S.escapeHtml(ver)} &middot; press ? anywhere to open help</div>`, { cls: "modal-help" });
    const nav = m.querySelector("#help-nav"), content = m.querySelector("#help-content"), q = m.querySelector("#help-q");
    const show = (id) => {
      const t = topics.find((x) => x.id === id) || topics[0];
      nav.querySelectorAll("a").forEach((a) => a.classList.toggle("active", a.dataset.id === t.id));
      content.innerHTML = `<h3>${S.escapeHtml(t.title)}</h3>${t.html}`;
      content.scrollTop = 0;
      if (t.id === "new") loadNews(content.querySelector("#help-news"));
    };
    nav.querySelectorAll("a").forEach((a) => a.onclick = (e) => { e.preventDefault(); show(a.dataset.id); });
    q.oninput = () => {
      const term = q.value.trim().toLowerCase();
      let first = null;
      nav.querySelectorAll("a").forEach((a) => {
        const t = topics.find((x) => x.id === a.dataset.id);
        const hit = !term || plain(t.title + " " + t.html).includes(term);
        a.classList.toggle("hidden", !hit);
        if (hit && !first) first = t.id;
      });
      if (first) show(first);
      else content.innerHTML = `<p class="muted">Nothing found for "${S.escapeHtml(q.value)}".</p>`;
    };
    m.querySelector("#help-close").onclick = S.closeModal;
    show(topicId || topicForTab(currentTab()));
    q.focus();
  }

  function init() {
    const btn = document.getElementById("help-btn");
    if (btn) btn.onclick = () => open();
    document.addEventListener("keydown", (e) => {
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (document.querySelector("#modal-root .modal")) return;
      if (document.getElementById("app-header").classList.contains("hidden")) return;
      e.preventDefault(); open();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  // ---- "What's new" pop-up, once per person per release (production only) ----
  // Read the release notes of the version now running from CHANGELOG.md and show a short
  // overview: the first sentence of each item, grouped as new interface / new / changes / fixes.
  const SEEN_KEY = "mb_seen_release";
  function releaseNotes(md, ver) {
    const block = md.split(/\n(?=## \[)/).find((b) => b.startsWith(`## [v${ver}]`));
    if (!block) return null;
    const lines = block.split("\n");
    const title = lines[0].replace(/^## \[v[^\]]*\]\s*-\s*[0-9-]+\s*-?\s*/, "").trim();
    const groups = []; let g = null, item = null;
    lines.slice(1).forEach((l) => {
      if (/^### /.test(l)) {
        const h = l.slice(4).toLowerCase();
        const name = h.includes("interface") ? "New interface" : h.startsWith("added") ? "New" : h.startsWith("fixed") ? "Fixes" : "Changes";
        g = groups.find((x) => x.name === name) || (groups.push({ name, items: [] }), groups[groups.length - 1]);
        item = null;
      } else if (/^- /.test(l)) {
        if (!g) { g = { name: "Changes", items: [] }; groups.push(g); }
        item = l.slice(2).trim(); g.items.push(item);
      } else if (/^\s{2,}\S/.test(l) && g && g.items.length) {
        g.items[g.items.length - 1] += " " + l.trim();
      }
    });
    // Short version of each item: its first sentence, at most about 170 characters.
    const short = (t) => {
      let s = t.split(/(?<=\.)\s+(?=[A-Z"(])/)[0];
      if (s.length > 170) s = s.slice(0, 170).replace(/\s+\S*$/, "") + "...";
      return s;
    };
    groups.forEach((x) => { x.items = x.items.map(short); });
    const order = ["New interface", "New", "Changes", "Fixes"];
    groups.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    return { title, groups };
  }
  async function maybeShowWhatsNew() {
    const cfg = window.MB_CONFIG || {};
    if (cfg.env === "dev") return; // not needed in the dev copy
    const ver = cfg.appVersion || "";
    let seen = null;
    try { seen = localStorage.getItem(SEEN_KEY); } catch (e) { return; }
    if (!ver || seen === ver) return;
    let notes = null;
    try { const res = await fetch("CHANGELOG.md", { cache: "no-store" }); if (res.ok) notes = releaseNotes(await res.text(), ver); } catch (e) {}
    if (!notes || !notes.groups.length) { try { localStorage.setItem(SEEN_KEY, ver); } catch (e) {} return; }
    // Wait until the app is open and no other window (setup, unpublished changes...) is showing.
    let tries = 0;
    const tryShow = () => {
      const busy = document.querySelector("#modal-root .modal") || document.getElementById("app-header").classList.contains("hidden");
      if (busy) { if (++tries < 120) setTimeout(tryShow, 1000); return; }
      try { localStorage.setItem(SEEN_KEY, ver); } catch (e) {}
      const m = S.openModal(`
        <div class="wn-head"><span class="wn-badge">What's new</span><h2>Marketing Hub ${S.escapeHtml(ver)}</h2></div>
        ${notes.title ? `<p class="wn-sub">${S.escapeHtml(notes.title)}</p>` : ""}
        <div class="wn-body">${notes.groups.map((x) => `<h4>${S.escapeHtml(x.name)}</h4><ul>${x.items.map((i) => `<li>${S.escapeHtml(i)}</li>`).join("")}</ul>`).join("")}</div>
        <div class="actions"><button class="secondary" id="wn-help" type="button">See the details in Help</button><button class="primary" id="wn-ok" type="button">Got it</button></div>`, { cls: "modal-whatsnew" });
      m.querySelector("#wn-ok").onclick = S.closeModal;
      m.querySelector("#wn-help").onclick = () => { S.closeModal(); open("new"); };
    };
    setTimeout(tryShow, 1500);
  }

  window.MB_HELP = { open, topics: TOPICS, maybeShowWhatsNew };
})();
