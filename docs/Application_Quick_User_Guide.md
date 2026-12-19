# Triveni Steel ERP – Quick User Guide

*Production Planning · Shop Floor · Quality · Finished-Goods Inventory — v1.0.0*

> Editable source of `Application_Quick_User_Guide.pdf`. The designed PDF is printed from `Application_Quick_User_Guide.html`. For full step-by-step instructions see the complete manual: `Triveni-User-Manual.pdf`.

---

## 1. Application overview

The Triveni Steel ERP is the company's system for **planning steel-processing work on machines, recording production on the shop floor, inspecting quality, and keeping finished-goods stock**. It replaces separate spreadsheets and paper forms with one shared, traceable flow – from the imported production plan to stock in the store.

### Business problems it solves

- One place to import and validate the daily machine-wise process plan (Excel or external API).
- Operators see exactly what to run and record production, coil details and downtime at the machine.
- Managers get a live view of every machine – running, idle or down – and its efficiency (OEE).
- No material reaches stock until a Last Piece Inspection approves it – quality is mandatory and traceable.
- Finished-goods stock is kept in **kg**, with every movement recorded in a ledger.

### Key capabilities

- Plan import with row-by-row validation and automatic **Order No** (e.g. ORD-2650-0001).
- Start / Stop / Resume of jobs, produced sheets/slits, Coil Info, downtime and checklists.
- Automatic produced-weight calculation and automatic job completion by weight.
- First & Last Piece Inspections, decisions, defects, CAPA, observations, PDF/Excel reports.
- Stock receipt on release, Dispatch, Transfer, Adjustment, Hold, ledger with running balance.

### Two applications, one shared database

| Application | Used by | Purpose |
|---|---|---|
| **Triveni Steel ERP** (office) | Planners, supervisors, quality engineers, store staff, managers, administrators | Planning, monitoring, quality, inventory and set-up |
| **Triveni Operator** (machine tablet/PC) | Machine operators | Run jobs, record produced quantity and coil info, log downtime, complete checklists |

### Major modules at a glance

| Operations | Shop floor | Quality & Inventory | Administration |
|---|---|---|---|
| **Dashboard** – live floor status | **Operator App** – jobs, Coil Info, produced qty | **Quality** – FPI, LPI, observations, CAPA | **Masters** – customers, items, machines, plans |
| **Production Plans** – import orders | **Downtime** – reasons & timer | **Inventory** – stock, ledger, transactions, holds | **Configuration** – shifts, reasons, warehouses |
| **Machine Planning** – plan by date/machine/shift | **Checklist** & **Operator Log** | | **Users** – accounts, roles & permissions |

### Intended users and their responsibilities

| User | Responsibilities | Standard role |
|---|---|---|
| Production Planner | Imports production orders, resolves validation errors, schedules lines, monitors planning and the dashboard | Production Planner |
| Machine Operator | Runs jobs in the Operator app: Coil Info, Start/Stop, produced quantity, downtime, checklists | Machine Operator |
| Quality Engineer | FPI/LPI inspections, decisions, release to inventory, observations, CAPA, stock movements | Quality Engineer |
| Supervisor / Viewer | Monitors dashboard, orders, planning, quality and stock (view only) | Supervisor, Viewer |
| Administrator | Users, roles, master data and configuration; full access (System settings: Super Administrator) | Administrator |

---

## 2. Modules and their responsibilities

Each module owns one part of the process. Data flows forward: **Masters** make imports possible, imported orders drive the **shop floor**, production feeds **Quality**, and only approved material reaches **Inventory**. The **Dashboard** watches everything live.

**Masters & Configuration** (set-up) → **Production Plans** (Planner: import & schedule) → **Machine Planning / Operator App** (Planner · Operator: run and record) → **Quality** (Quality Engineer: inspect, decide, release) → **Inventory** (Store / Quality: stock in kg & movements)

| Module | Primary purpose | Main activities | Connected to |
|---|---|---|---|
| **Dashboard** | Live picture of the shop floor | Running / Idle / Down machine counts, OEE, produced vs target (kg), runtime & downtime per machine; drill-down to Machine Details (trends, shift performance, MTBF/MTTR) | Machines, Shifts, Operator App, Quality (OEE quality factor) |
| **Production Plans** | Bring the production plan into the system | Import from Excel or API, validate every row, select rows, choose Schedule Date & Shift, create the Production Order; view lines; delete an order (only if nothing produced) | Needs Masters & Shifts; feeds Machine Planning, Operator App, Dashboard targets |
| **Machine Planning** | See what runs where and when | Load plan by Date / Machine / Shift; track status, produced sheets/slits and produced weight; unfinished lines are **carried forward** | Production Plans, Operator App |
| **Operator App** | Record production at the machine | Coil Info (manual, QR scan or lookup), Start / Stop / Resume / Reset, produced sheets/slits, downtime with reason, checklists, Operator Log | Machine Planning, Dashboard, Quality queue |
| **Quality** | Control quality before stock | Inspection queue, FPI & LPI reports (parameters, defects, attachments), decisions, rework/reopen, release to inventory, observations, CAPA tracker, PDF/Excel reports | Operator App (start/complete), Inspection Plans, Defect Catalog, Inventory |
| **Inventory** | Finished-goods stock in kg | Stock by item, size, batch and location; Dispatch, Transfer, Adjustment, Hold / Release; Transactions; item Ledger with running balance and Excel export | Quality release, Warehouses, Items |
| **Masters** | Reference data | Customers, Items (Thick/Width/Length), Machines (type, rate, capacity), Customer-Item Mapping, Inspection Plans, Report Templates | Import validation, Quality, OEE, weight formula |
| **Configuration** | Shared set-up | Shifts (Day/Night matching), Downtime Reasons, Checklist Templates, Defect Catalog, Warehouses & Locations, System data source (Super Admin) | All operational modules |
| **Users & Roles** | Access control | Create users, assign one role each, manage role permissions, reset passwords, activate/deactivate | Every module (menus and actions follow permissions) |

- **Menus follow permissions** – users see only the modules and actions their role allows.
- **Masters come first** – a plan row is rejected if its machine, customer or item is not registered.
- **Not in this version** – BOM, MRP, separate job cards, raw-material (coil) stock and manual re-assignment of lines; the Operator App job list serves as the job list.

---

## 3. Main business workflow – Order to Finished Goods

There is no separate job-card step: imported lines go straight to each machine's job list in the Operator App.

| # | Stage | Who / where | What happens |
|---|---|---|---|
| 1 | Import plan | Planner · Production Plans | Excel or API → Validation Summary (Total / Valid / Invalid) |
| 2 | Schedule | Planner | Select rows → Schedule Date & Shift → Order No created |
| 3 | Coil Info & Start | Operator · Operator App | Coil Info is required before Start |
| 4 | FPI | Quality Engineer | First Piece Inspection once production starts |
| 5 | Produce | Operator | Record sheets/slits; Stop / Resume; log downtime |
| 6 | Completed | Automatic | When produced weight reaches planned Qty (kg) |
| 7 | LPI & decision | Quality Engineer | Measure, defects, decision, optional CAPA |
| 8 | Release | Quality Engineer | Accepted qty → kg into Finished Goods |
| 9 | Store | Store / Inventory | Dispatch, Transfer, Adjust, Hold |

### Decision point 1 – Plan validation (step 1)

- **Unknown machine code** → the whole import stops; add the machine or fix the plan.
- **Item / customer not registered**, missing required column or invalid quantity/size → row is **Invalid**; only **Valid** rows can be imported. Download Error Report to fix the source.
- Excel *DAY / NIGHT SHIFT* sections match shifts by their Day/Night description; API imports need a Shift.

### Decision point 2 – Quality decision (steps 4 & 7)

- **Approved / Approved with Deviation / Partially Accepted** → LPI can be **released to inventory**.
- **Rework Required** → rework, then **Reopen & Inspect** (new attempt).
- **Rejected** → Rejection Reason required; add Defects / CAPA.
- **Hold** → decision postponed, report stays editable.
- Accepted + Rework + Rejected ≤ produced (FPI: ≤ the plan's sample size). FPI never releases stock.

### Supporting workflows

- **Machine downtime** – Operator: Home → Downtime → Reason → **Start Downtime** → machine shows **Down** on the Dashboard → **End Downtime** when fixed. Reviewed in Machine Details and the Operator Log. One active downtime per machine.
- **Rejection with CAPA** – Reject → Rejection Reason, Defects → **+ Add CAPA** (Corrective Action, Owner, Due Date) → appears in **CAPA Tracker** (Overdue after due date) → **Close CAPA** when done.
- **Quality observation** – Raise Observation → **Start Work** → **Mark Resolved** → **Close**, recording the corrective action.
- **Machine checklist** – Admin creates a template (Daily/Weekly/Monthly) and assigns machines → operator answers and **Submits** → locked as **OK** or **Needs Attention**; once per machine per period.
- **Stock hold** – Inventory → **Hold** with a reason → Holds tab → **Release** with remarks.
- **One-time set-up** – Shifts → Machines → Customers → Items → Customer-Item Mapping → Defects, Inspection Plans, Report Templates → Downtime Reasons, Checklists → Warehouses → Users & Roles → operator devices (Settings).

---

## 4. Important operations and monitoring

### Shop-floor operations (Operator App)

| Action | Rule / effect |
|---|---|
| Coil Info | Required before Start. Type, scan QR or *Get Coil Info*. |
| Start | Job becomes **Running**; lot enters the queue for FPI. Only one job may run per machine. |
| Produced Sheets / Slits | Enter total and save (✓); machine readings can also update it. |
| Stop / Resume | Pause without completing / continue the timer. |
| Reset | Discards the run (qty back to 0). Not possible once Completed. |
| Completed | Automatic at planned weight; the job is then locked. |

### Machine status & monitoring

- **Running** – job timer running, no downtime · **Idle** – available, nothing running · **Down** – active downtime · **Maintenance / Breakdown / Offline** – set in the Machine master.
- **Dashboard** – Running / Idle / Down counts, OEE, per-machine cards; refreshes every 10 s.
- **Machine Details** – live production, runtime split (Running / Idle / Downtime / Setup), trends (Today / Weekly / Monthly), shift performance.
- **Reliability** – Utilization, **MTBF** (time between failures, last 14 days), **MTTR** (time to repair). Setup is not a failure.
- **Operator Log** – produced vs target and downtime events per machine, date and shift.

### Key metrics

**OEE = Availability × Performance × Quality**

| Metric | Meaning |
|---|---|
| Availability | Running time ÷ planned production time of the shift |
| Performance | Actual rate ÷ machine's ideal Production Rate (max 100%) |
| Quality | Accepted ÷ (accepted + rejected) from inspections |
| Target | Planned kg scheduled on the machine for the current shift |

### Produced weight (calculated, never typed)

- **Sheets:** `T × W × L × 0.00000785 × sheets = kg`
- **Slitting:** `(Coil Wt ÷ Input Width) × Output Width × slits`
- Shows "—" when dimensions (or Coil Info on slitting lines) are missing. A line completes automatically when produced weight ≥ planned Qty (kg).

### Quality verification & approvals

- **FPI** appears when production starts; **LPI** when the line is completed.
- Parameters come from the matching **Inspection Plan**: Customer + Item → Item only → General.
- Reports are editable only while *Under Inspection* or *Hold*.
- **Release to Inventory**: only an approved / approved-with-deviation / partially accepted **LPI**, only once; accepted qty is posted in kg as a *Quality Acceptance*.
- Approvals: quality decisions, release, CAPA closure and hold release (Quality Engineer / Administrator).

### Inventory transactions (all in kg)

- **Quality Acceptance** – receipt from released LPI.
- **Dispatch** – out, with Reference No (invoice / DO).
- **Transfer** – Out + In between locations (must differ).
- **Adjustment** – Increase / Decrease, reason required.
- **Hold / Hold Release** – block and free stock, reason required.
- Movements cannot exceed available stock for the item, size, batch and location.

### Reports and data tracking

| Output | Where | Format / use |
|---|---|---|
| Quality Inspection Report | Quality → open report → PDF / Excel | PDF (layout from Report Templates) and Excel data |
| Inventory Ledger | Inventory → Ledger → Export to Excel | In / Out / Balance (kg) per item, with sheets/slits |
| Import Error Report · Plan template | Production Plans → Upload | Excel list of invalid rows · blank workbook layout |
| Machine analytics · Shift activity | Dashboard → machine · Operator App → Operator Log | On-screen trends, shift performance, downtime events |

---

## 5. Getting started and quick reference

### Getting started

1. Get an account from an administrator (accounts are not self-registered).
2. Open the office app (**/Triveni**) or, at a machine, the operator app (**/Operator**) on the company server address given by IT.
3. Sign in with email and password. Use **Forgot Password?** if needed – the reset link is valid for 30 minutes.
4. You land on the first module your role allows (normally the Dashboard). The sidebar shows only permitted modules.
5. Use the avatar menu (top-right) for light/dark theme and **Logout**. Always log out on shared computers.

### Recommended learning order

| Role | Learn in this order |
|---|---|
| Everyone | Overview → Getting Started → End-to-End Workflows |
| Planner | Production Plans → Machine Planning → Dashboard |
| Operator | Operator App (jobs, Coil Info, downtime, checklist) |
| Quality | Quality → Inventory (release & movements) |
| Store | Inventory → Ledger & Transactions |
| Admin | Masters → Configuration → Users & Roles |

### Verify before you complete an operation

- **Import:** machines, customers and items exist in Masters; Schedule Date (and Shift for API) chosen; correct rows ticked.
- **Start a job:** Coil Info entered; no other job running on the machine.
- **Produced qty:** total count saved with ✓; weight calculated (not "—").
- **Quality decision:** parameters saved; quantities add up to ≤ produced (FPI: sample size); rejection reason when rejecting.
- **Release:** it is the **LPI**, decision allows release, accepted kg looks right in the preview.
- **Stock movement:** right item, size, batch and location; quantity ≤ available.

### Important reminders

- Stock, targets and produced weight are in **kg**; sheets/slits are kept for reference.
- "Completed" on the Production Orders list means every line is **scheduled**, not that production finished.
- Machine Planning needs **Load** after changing Date / Machine / Shift.
- Dashboard status follows the job timer – a working machine shows **Idle** until Start is pressed.
- An order with produced quantity cannot be deleted; a completed job cannot be changed.
- For division TRD the operator app shows the customer as "Triveni".

### Key terminology

| Term | Meaning |
|---|---|
| Production Order | One imported plan; Order No *ORD-YYWW-NNNN* |
| Line item | One plan row: item, customer, machine, Qty (kg) |
| Lot No / Batch | Line's lot; becomes the stock batch |
| Thick / Width / Length | Size in mm; Length "C" = coil / slit |
| Sheets / Slits | Pieces produced (cut-to-length / slitting) |
| Div | Division of the line (e.g. TRD, SSD) |
| FPI / LPI | First / Last Piece Inspection |
| QIR | Quality Inspection Report number |
| CAPA | Corrective and Preventive Action |
| OEE | Availability × Performance × Quality |
| MTBF / MTTR | Mean time between failures / to repair |
| Carried forward | Unfinished line still shown on later dates |

### Need step-by-step detail?

The complete **Triveni Steel ERP User Manual** explains every screen, field, button, validation, status and error message with annotated screenshots, plus a Troubleshooting & FAQ section.

- PDF: `docs/Triveni-User-Manual.pdf`
- Online index: `docs/README.md`
- Help: `docs/troubleshooting/faq.md`
