# Triveni Steel ERP – Complete User Manual

This single document combines every guide in this folder. The same content is also available as separate files – see the [documentation index](README.md).

## Contents

- Application Overview (from `application-overview.md`)
- Getting Started (from `getting-started.md`)
- Dashboard – Production Floor & Machine Details (from `modules/dashboard.md`)
- Production Plans – Production Orders & Upload (from `modules/production-orders.md`)
- Machine Planning (from `modules/machine-planning.md`)
- Operator App (Shop Floor) (from `modules/operator-app.md`)
- Quality (from `modules/quality.md`)
- FG Stock (Finished Goods Inventory) (from `modules/inventory.md`)
- Reports – Production & Machine Performance (from `modules/reports.md`)
- Coil Consumption & Tracking (from `modules/coil-consumption.md`)
- Masters (from `modules/masters.md`)
- Configuration (from `modules/configuration.md`)
- Users and Roles & Permissions (from `modules/users-and-roles.md`)
- Dashboard & Reports (from `reports/dashboard-and-reports.md`)
- End-to-End Business Workflows (from `workflows/end-to-end-workflows.md`)
- Roles & Permissions (from `user-roles/roles-and-permissions.md`)
- Troubleshooting & FAQ (from `troubleshooting/faq.md`)

---

# Application Overview

## Introduction

The Triveni Steel ERP is the company's internal system for **planning steel-processing work on machines, recording production on the shop floor, inspecting quality, and keeping finished-goods stock**. It brings together information that used to live in separate spreadsheets and paper forms:

- the daily *process plan* (which order runs on which machine, in which shift),
- what each machine actually produced and when it was stopped,
- first-piece and last-piece quality inspections, defects and corrective actions,
- the finished-goods store – what is in stock, where, and how it moved.

## Purpose

- Give planners one place to import the day's production plan (from an Excel workbook or directly from the external planning system).
- Let machine operators see exactly what to run, start and stop jobs, and record produced quantity, coil details and downtime from a tablet next to the machine.
- Give managers a live view of every machine: running, idle or down, and how efficient it is (OEE).
- Make quality inspection mandatory and traceable – nothing reaches finished-goods stock until a Last Piece Inspection approves it.
- Keep an accurate, auditable finished-goods stock in **kilograms**, with every movement recorded in a ledger.

## The two applications

The system has two web applications that share the same data:

| Application | Who uses it | Where it is used | What it is for |
|---|---|---|---|
| **Office application** (Triveni Steel ERP) | Planners, supervisors, quality engineers, store staff, managers, administrators | Office computers | Importing plans, monitoring machines, quality inspection, inventory, master data, users |
| **Operator application** (Triveni Operator) | Machine operators | A tablet or PC at each machine | Viewing the machine's plan, Start/Stop/Resume of jobs, entering produced quantity and coil info, logging downtime, filling checklists |

## Key features

| Area | Capabilities |
|---|---|
| **Production Orders** | Import a production plan from an Excel workbook or from the external Production Plan API; validate every row before import; choose which rows to import; automatic Order No generation (e.g. `ORD-2650-0001`); view and delete orders |
| **Machine Planning** | View the plan for any date, machine and shift; see each line's status, produced sheets/slits and produced weight; lines not finished on their planned date are *carried forward* automatically |
| **Shop floor (Operator app)** | Start, Stop, Resume and Reset a job; record Produced Sheets/Slits; enter Coil Info (manually, by QR scan or by lookup); log downtime with a reason; complete machine checklists; review the shift's activity |
| **Dashboard** | Live status of every machine (Running / Idle / Down), produced vs target in kg, runtime, downtime, availability, performance and OEE; drill-down page per machine with trends, shift performance and reliability (MTBF/MTTR) |
| **Quality** | Inspection queue (First Piece and Last Piece), inspection reports with measured parameters, defects, attachments, decisions (Approve, Approve with Deviation, Partially Accept, Rework, Reject, Hold), PDF/Excel reports, quality observations, CAPA tracking |
| **FG Stock** (finished-goods inventory) | Finished-goods stock by item, size, batch and location (kg); automatic receipt on Release to Inventory; Dispatch, Transfer, Adjustment, Hold and Release Hold; transaction list; item ledger with running balance and Excel export |
| **Reports** | Production Report (planned vs produced, achievement, shortfall, efficiency) and Machine Run Time & Downtime report (run, idle, downtime, setup, utilization, downtime reasons) – shift-wise, daily or weekly, with charts, machine drill-down and Excel/PDF export |
| **Coil Consumption** | Raw-material coil stock built automatically from the operator's Coil Info; live deduction of produced weight; opening / consumed / remaining / utilization per coil; FG traceability (which items, orders and customers each coil went into); stock ledger; Add stock; Excel/PDF |
| **Masters & Configuration** | Customers, Items (with Thick/Width/Length), Machines, Customer-Item mapping, Inspection Plans, Report Templates, Shifts, Downtime Reasons, Checklist Templates, Defect Catalog, Warehouses & Locations, System data source |
| **Administration** | Users, roles and fine-grained permissions |

## How the application works – the big picture

```
 ┌──────────────────┐    ┌────────────────────┐    ┌───────────────────────┐
 │ 1. Import plan   │ →  │ 2. Machine Planning│ →  │ 3. Production on the  │
 │ (Excel or API)   │    │ (date/shift/machine)│    │ shop floor (Operator) │
 └──────────────────┘    └────────────────────┘    └───────────────────────┘
                                                      │              │
                                                      │              ▼
                                                      │   ┌───────────────────────┐
                                                      │   │ Coil stock: produced  │
                                                      │   │ kg deducted live      │
                                                      ▼   └───────────────────────┘
                         ┌────────────────────┐   ┌───────────────────────┐
                         │ 5. Release to      │ ← │ 4. Quality: FPI → LPI │
                         │ FG Stock (kg)      │   └───────────────────────┘
                         └────────────────────┘
                                   │
                                   ▼
                         ┌────────────────────────────────────────────┐
                         │ 6. FG Stock: Dispatch / Transfer / Adjust /│
                         │ Hold — every movement in the Ledger        │
                         └────────────────────────────────────────────┘
                                   │
                                   ▼
                         ┌────────────────────────────────────────────┐
                         │ 7. Reports & Coil Consumption (analysis)   │
                         └────────────────────────────────────────────┘
```

1. **Import the plan.** A planner uploads the day's machine-wise process plan (Excel) or fetches it from the external Production Plan API. Every row is validated (machine, customer and item must exist in the masters). The planner picks the rows, a Schedule Date and Shift, and imports them. The system creates a **Production Order** with a generated **Order No**, and each row becomes a **line item** scheduled on a machine.
2. **Machine Planning.** Anyone with access can see what is planned on each machine for a date and shift.
3. **Production.** At the machine, the operator opens the plan, enters **Coil Info**, presses **Start**, records the **Produced Sheets / Slits** (or the machine sends readings automatically), and logs any **downtime**. A line is **Completed** automatically when its produced weight reaches the planned quantity. The coil entered becomes part of **coil stock**, and every kg produced is deducted from it live (see [Coil Consumption](modules/coil-consumption.md)).
4. **Quality.** As soon as a line starts, it appears in the Quality queue for a **First Piece Inspection (FPI)**. When the line is completed, it needs a **Last Piece Inspection (LPI)**. The inspector records measurements and a decision.
5. **Release to FG Stock.** With the **Release to Inventory** button, an approved (or partially accepted) LPI is released to the **Finished Goods** store. The accepted quantity is converted to **kg** and added to stock.
6. **Store operations.** The store dispatches, transfers, adjusts or holds stock in **FG Stock**. Every movement appears in **Transactions** and in the item **Ledger** with a running balance.
7. **Analysis.** Management reviews output, achievement, machine utilization and downtime in **Reports**, and coil usage and traceability in **Coil Consumption**.

The [End-to-End Workflows](workflows/end-to-end-workflows.md) guide walks through each step in detail.

## Intended users and their responsibilities

| User | Responsibilities in the application | Standard role |
|---|---|---|
| **Production Planner** | Imports production orders, checks validation errors, schedules lines, monitors Machine Planning and the Dashboard | Production Planner |
| **Production Supervisor** | Monitors the Dashboard, Machine Planning, quality status and stock (view only) | Production Supervisor |
| **Machine Operator** | Uses the Operator app: runs jobs, records produced quantity, coil info, downtime and checklists | Machine Operator |
| **Quality Engineer** | Performs FPI/LPI inspections, records decisions, raises observations, manages CAPA, releases approved material to inventory, maintains stock movements | Quality Engineer |
| **Store / Inventory staff** | Dispatch, transfer, adjust, hold and release stock (needs a role with *inventory.manage*) | Quality Engineer, Administrator, or a custom role |
| **Viewer** | Read-only access to the dashboard, orders, planning and stock | Viewer |
| **Management / Planning engineer** | Reviews the Reports and Coil Consumption (needs *report.view* / *coil.view* – Administrator by default, can be added to any role) | Administrator, or a role given those permissions |
| **Administrator** | Users, roles, master data, configuration; full access to all modules | Administrator |
| **Super Administrator** | Everything an Administrator can do, plus **Configuration → System** (production data source) | Super Administrator |

See [Roles & Permissions](user-roles/roles-and-permissions.md) for the exact permissions of each role.

## Key terms

| Term | Meaning |
|---|---|
| **Production Order** | One imported plan. Has an **Order No** generated by the system, e.g. `ORD-2650-0001` (year-week-sequence). Contains one or more line items. |
| **Line item / Line** | One row of the plan: an item, for a customer, on a machine, with a planned quantity (kg). Each line also carries the source system's own order number (shown as **Order No** on line-level screens, e.g. `6261`). |
| **Lot No / Batch** | The lot number of a line; it becomes the **Batch / Lot** in finished-goods stock. |
| **Thick / Width / Length** | The item dimensions in mm. A blank Length (shown as **C**) means a coil or slit with no cut length. |
| **Sheets / Slits** | Pieces produced. Cut-to-length machines produce sheets; slitting machines produce slits. |
| **Produced Weight (kg)** | Calculated automatically from the dimensions and piece count (see [Dashboard & Reports](reports/dashboard-and-reports.md#how-produced-weight-is-calculated)). |
| **Div / Division** | Business division of the line (e.g. TRD, SSD). |
| **FPI / LPI** | First Piece Inspection (when production starts) / Last Piece Inspection (when the line is completed). |
| **CAPA** | Corrective and Preventive Action, recorded with a quality decision. |
| **OEE** | Overall Equipment Effectiveness = Availability × Performance × Quality. |
| **Coil / Coil stock** | A raw-material coil identified by its **Coil No**. Its first entered **Coil Wt** is its opening stock; produced weight is deducted from it. |
| **Over-consumed** | A coil from which more weight was produced than it had in stock (the excess is recorded as a *shortage*). |
| **Achievement %** | Produced ÷ Planned (kg) in Reports. |
| **Utilization %** | Machines: run time ÷ available shift time. Coils: consumed ÷ (opening + additional stock). |
| **Nos** | Number of pieces (sheets / slits). Quantities in **KG** are weights. |
| **Carried forward** | A line that was not finished on its planned date and still shows on later dates until it is done. |

---

# Getting Started

This guide explains how to open the application, sign in, find your way around and sign out.

## 1. Accessing the application

The application runs in a web browser (Google Chrome or Microsoft Edge recommended). There is nothing to install.

| Application | Address pattern | Used by |
|---|---|---|
| Office application | `http://<company-server>/Triveni` | Everyone working in the office |
| Operator application | `http://<company-server>/Operator` | Machine operators, on the machine tablet/PC |

Your IT administrator will give you the exact server address. Bookmark it.

You also need a **user account** (email address + password). Accounts are created by an administrator in **Users** – you cannot register yourself. See [Users and Roles](modules/users-and-roles.md).

## 2. Signing in

![Login screen](images/login.png)

| # | Element | What to do |
|---|---|---|
| 1 | **Email** | Type the email address of your account. |
| 2 | **Password** | Type your password. Click the eye icon to show/hide what you typed. |
| 3 | **Remember Me** | Ticked (default): you stay signed in even after closing the browser. Unticked: you are signed out when the browser tab is closed – use this on shared computers. |
| 4 | **Forgot Password?** | Opens the password-reset dialog (see below). |
| 5 | **Sign In** | Signs you in. |

**Steps**

1. Open the office application address in your browser.
2. Enter your **Email** and **Password**.
3. Click **Sign In**.
4. You are taken to the first module your role is allowed to see – normally the **Dashboard**. (If your role has no dashboard access, you land on Production Plans, Machine Planning, Masters, Configuration, Reports, Coil Consumption or Users, in that order of preference.)

**Messages you might see**

| Message | Meaning / what to do |
|---|---|
| *Email is required* / *Please enter a valid email address* | Check the email field. |
| *Password is required* | Enter your password. |
| *Invalid email or password* | The email or password is wrong. Check Caps Lock and try again, or use **Forgot Password?**. |
| *This account is not active* | Your account has been deactivated (or locked). Ask an administrator to activate it. |
| *Too many login attempts, please try again later* | Too many sign-in attempts were made in a short time. Wait about 15 minutes and try again. |

There is also a sun/moon icon in the top-right corner of the login page to switch between light and dark theme.

## 3. Forgot password

![Forgot password dialog](images/forgot-password.png)

1. On the login screen click **Forgot Password?**.
2. Enter your account email and submit.
3. The application always answers *"If an account exists for that email, a password reset link has been sent."* (it never reveals whether an email is registered).
4. Open the email and click the link. **The link expires after 30 minutes and works only once.**
5. On the **Reset Password** page enter a **New Password** (at least 8 characters) and **Confirm New Password**, then save.
6. Return to the login page and sign in with the new password.

> If your company has no email server configured, the dialog shows the reset link directly with an **Open Reset Link** button instead of sending an email.
>
> An administrator can also send you a reset link from **Users** (see [Users and Roles](modules/users-and-roles.md)).

## 4. The main screen layout

After signing in you see the main layout. Every module uses the same frame.

![Dashboard with header and sidebar](images/dashboard.png)

| Area | Description |
|---|---|
| **Header (top bar)** | Shows *Triveni Steel \| <current page>*, the *System Online* indicator, the current time, and your name and role. Click your avatar (initials) to open the user menu. |
| **Sidebar (left)** | The main menu, grouped into **OPERATIONS**, **QUALITY & FG STOCK**, **ANALYTICS** and **ADMINISTRATION**. The small arrow at the top collapses the sidebar to icons only, giving more room to the page. On a phone-sized screen the sidebar is hidden and opened with the menu (☰) button. |
| **Page area** | The selected module. |
| **Footer** | Copyright line, *System Operational* status and the application version. |

### Sidebar menu

| Group | Menu item | Opens | Permission needed |
|---|---|---|---|
| OPERATIONS | **Dashboard** | Production Floor – live machine status | dashboard.view |
| | **Production Plans** | Production Orders list and Upload | production_plan.view |
| | **Machine Planning** | Plan by date / machine / shift | planning.view |
| QUALITY & FG STOCK | **Quality** | Inspection queue, Observations, All Inspections, CAPA | quality.view |
| | **FG Stock** | Finished-goods Stock, Ledger, Transactions, Holds (formerly called *Inventory*) | inventory.view |
| ANALYTICS | **Reports** | Production Report and Machine Run Time & Downtime report | report.view |
| | **Coil Consumption** | Raw-material coil stock, consumption and FG traceability | coil.view |
| ADMINISTRATION | **Users** | User accounts (and Roles & Permissions) | user.manage |
| | **Masters** | Customers, Items, Machines, mappings, inspection plans, report templates | master_data.view |
| | **Configuration** | Shifts, downtime reasons, checklists, defects, warehouses, system | downtime.view |

**You only see the menu items your role allows.** If a module described in this guide is missing from your sidebar, your role does not include it – see [Roles & Permissions](user-roles/roles-and-permissions.md).

## 5. User menu, theme and logout

![User menu](images/header-user-menu.png)

Click your avatar (initials, top-right) to open the user menu:

| # | Element | Description |
|---|---|---|
| – | Name and role | Shows who is signed in. |
| 1 | **Theme** | Choose light (sun) or dark (moon) appearance. The choice is remembered on this computer. |
| 2 | **Logout** | Signs you out and returns to the login page. |

There is no self-service profile page: your name, email and role are maintained by an administrator in **Users**. To change your password, use **Forgot Password?** on the login page.

> **Always log out** on shared computers, especially if you signed in with *Remember Me* ticked.

## 6. Common screen controls

These controls behave the same way throughout the application:

| Control | How it works |
|---|---|
| **Search box** | Filters the list as you type (some lists wait a moment after you stop typing). |
| **Filter dropdowns / date fields** | Narrow the list. Some filters apply immediately; a few screens need a button: **Load** on Machine Planning, **View** on Reports and Coil Consumption. Clicking View again with the same filters reloads the latest figures. |
| **Clickable summary cards** | On several pages (e.g. Production Orders, Observations) the coloured cards at the top act as quick filters – click one to show only those records. |
| **Tables** | Scroll inside the table; the header row stays visible. Use **Rows per page** and the ◀ ▶ arrows at the bottom to page through long lists. Click a sortable column header to sort. |
| **Status badges** | Coloured labels: green = good/complete, amber = needs attention, red = problem, grey/blue = neutral/in progress. |
| **Icon buttons** | Hover over an icon to see its name (e.g. *Edit*, *Delete*, *Deactivate*, *View order*). |
| **Dialogs (pop-ups)** | Forms open in a dialog. Required fields are marked with `*`. The main button stays disabled until the required fields are filled. |

## 7. Triveni AI Assistant

The round ✦ button at the bottom-right of every page opens the **Triveni AI Assistant**. Type a question in plain English (or tap one of the suggested questions, grouped by Machines, Downtime, Planning, Production, Quality, Inventory, Reports and *About this app*) and it answers from the live plant data your role is allowed to see – for example *Which machines are running?*. Press **Enter** to send, **Shift + Enter** for a new line. The 💡 button shows or hides the suggestions, and the **Clear** button starts a new conversation. On the Dashboard it greets you once per session.

## 8. Operator application – signing in

The operator application has its own login page (Email and Password) at the `/Operator` address. It is meant to stay signed in on the machine tablet for the whole shift. See the [Operator App guide](modules/operator-app.md).

![Operator login](images/op-login.png)

---

# Dashboard – Production Floor & Machine Details

## 1. Purpose

The Dashboard gives a **live picture of the shop floor**: which machines are running, idle or down, how much each has produced today (in kg), and how efficiently each one is working (OEE). Clicking a machine opens a detailed performance page for that machine.

## 2. How to access

Sidebar → **OPERATIONS → Dashboard**. It is also the first page you see after login if your role has the *dashboard.view* permission.

## 3. Production Floor screen

![Production Floor](images/dashboard.png)

The page refreshes automatically every **10 seconds** – you do not need to reload it.

### 3.1 Summary cards

| # | Card | What it shows |
|---|---|---|
| 1 | **Running Machines** | `running / total` active machines. A machine counts as *running* only when one of its jobs is actually started (timer running) in the operator app and it is not in downtime. |
| 2 | **Idle Machines** | Machines that are available but not producing (no job running, no downtime). |
| 3 | **Down Machines** | Machines with an active downtime logged from the operator app. Caption reads *Needs attention* (or *No active downtime*). |
| 4 | **OEE Efficiency** | Average real OEE of the machines that are in a shift right now. See [how OEE is calculated](reports/dashboard-and-reports.md#oee-overall-equipment-effectiveness). |

### 3.2 Machine filter

| # | Control | Description |
|---|---|---|
| 5 | **All / Running / Idle / Down** | Shows only the machines in that state. The number in brackets is the count. |

### 3.3 Machine cards

Each active machine has a card (marker 6 shows one):

| Element | Meaning |
|---|---|
| Machine code and name | e.g. *CTL-3 – Cut To Length Machine -3*. |
| **Status badge** (top-right) | **Running** (green), **Idle** (grey), **Down** (red), **Maintenance** (amber), **Breakdown** (red) or **Offline** (grey). *Maintenance/Breakdown/Offline* come from the machine's status in the Machine master. |
| Downtime reason (red tag) | Shown while the machine is down, e.g. *Material Shortage*, *Machine Breakdown*. Hover to see the start time. |
| **OEE ring** | The machine's OEE % for the current shift (— when not available). |
| **Produced / Target (kg)** | The produced weight in large type (e.g. **13,541 kg**), with *of 34,260 kg target* underneath – the planned quantity for the current shift (*no target* when nothing is scheduled). A *+X% / –X% vs target* indicator follows. |
| **Runtime** | Time spent actually running today (from Start/Resume to Stop/Complete). |
| **Downtime** | Downtime logged today. |
| **Availability** / **Performance** | The two OEE factors for the current shift. |
| **Updated …** | When the last production reading or update arrived. |

Running machines have a blue outline so they stand out.

**Action:** click a machine card to open its **Machine Details** page.

## 4. Machine Details screen

![Machine details](images/machine-details.png)

Opened by clicking a machine card. Use the **←** arrow (top-left) to return to the Production Floor, and the **refresh** icon (top-right) to reload immediately. The page also refreshes every **20 seconds**.

### 4.1 KPI strip (top row)

| Tile | Meaning |
|---|---|
| **OEE** | OEE for this shift. |
| **Availability** | Running time ÷ planned production time. |
| **Performance** | Actual production rate ÷ the machine's ideal **Production Rate** (Masters → Machines), capped at 100%. If no Production Rate is set, Performance – and therefore OEE – shows 0%. |
| **Quality** | Accepted ÷ (accepted + rejected) quantity from this shift's inspections (100% when nothing has been inspected). |
| **Machine Status** | Running / Idle / Maintenance / Breakdown / Offline. |
| **Shift Production** | Produced weight (kg) for the current shift, with *of <target> kg · <n>%* underneath. |
| **Today's Downtime** | Total downtime today. |

The small coloured dot on each tile shows whether the value is healthy (green) or needs attention (red).

### 4.2 Sections

| Section | What it shows |
|---|---|
| **Live Production** | For the current shift, all in **kg**: Produced Quantity (with the sheets / slits count in Nos underneath), Target Quantity, Remaining Quantity, Production Efficiency (produced kg ÷ target kg), Current Rate (**kg/hr**) and Est. Completion. |
| **Runtime Analytics** | How the elapsed shift time split into **Running**, **Idle**, **Downtime** and **Setup** (changeover). |
| **OEE Dashboard** | OEE ring with Availability, Performance and Quality bars, plus Good and Reject counts. |
| **Production Trend** | **Produced (kg)** vs **Target (kg)** over time. **Today**: per hour, the target being the kg per hour needed to meet the current shift's plan; **Weekly / Monthly**: per day. |
| **Downtime Trends** | Total downtime, number of events, longest event, availability and trend for **Today / Weekly / Monthly**. |
| **Shift Performance** | One card per shift (the current one is marked **Current**): **Produced / Target (kg)** with a progress bar and the sheets / slits count (Nos), then Efficiency, Runtime and Downtime. |
| **Reliability & Utilization** | **Machine Utilization** (running ÷ elapsed today), **MTBF** (mean time between failures, last 14 days) and **MTTR** (mean time to repair, with number of failures). |

A section that has no data for the period shows a message such as *No production recorded in this period yet.*

## 5. Status indicators – summary

| Indicator | Meaning |
|---|---|
| Green **Running** | A job is started on the machine and no downtime is active. |
| Grey **Idle** | Machine available, nothing running. |
| Red **Down** | Downtime is active (logged in the operator app). |
| Amber **Maintenance** / Red **Breakdown** / Grey **Offline** | Machine status set in the Machine master. |

## 6. Common questions

| Question | Answer |
|---|---|
| A machine is producing but shows **Idle**. | The operator has not pressed **Start** (or pressed **Stop**) in the operator app. Status follows the job timer, not the machine's power. |
| **Produced / Target** shows `—` for target. | No line is scheduled for this machine in the current shift. |
| OEE shows `—`. | The machine is not in a shift right now (e.g. a gap between shifts), or there is no data yet for the shift. |
| OEE and Performance show **0%** although the machine produced. | The machine has no **Production Rate** in Masters → Machines. Enter its rated sheets per hour. |
| A machine is missing from the dashboard. | Only *active* machines are shown. Check the machine in **Masters → Machines**. |

## 7. Dependencies

- **Machine master** – machines, ideal production rate, status.
- **Shifts** – the current shift and its timing.
- **Machine Planning / Operator app** – job start/stop, produced quantity and targets.
- **Downtime** – logged by operators; reasons from **Configuration → Downtime Reasons**.
- **Quality** – the Quality factor of OEE.

---

# Production Plans – Production Orders & Upload

## 1. Purpose

This module is where the production plan enters the system. A planner **imports** the machine-wise process plan – from an **Excel workbook** or directly from the external **Production Plan API** – checks it, and imports the selected rows. The system then creates a **Production Order** with an automatically generated **Order No** (for example `ORD-2650-0001`) and schedules each row as a **line item** on its machine, date and shift.

## 2. How to access

Sidebar → **OPERATIONS → Production Plans**.

| Action | Permission needed |
|---|---|
| View orders and their line items | production_plan.view |
| Upload / import orders, download the template | production_plan.import |
| Delete an order | production_plan.manage |

---

## 3. Production Orders list

![Production Orders](images/production-orders.png)

### 3.1 Screen layout

| # | Area | Description |
|---|---|---|
| 1 | **Summary cards** – **All Orders**, **Pending**, **Completed** | Counts of orders. Click a card to filter the list. *Pending* = orders with lines still to schedule; *Completed* = every line scheduled. |
| 2 | **Filters** | **Search Order No**, **Status** (All Orders / Pending / Completed), **From Date**, **To Date** (order date). |
| 3 | **Upload Order** (top-right) | Opens the Upload Production Order screen. Visible only with the import permission. |
| 4 | **Orders table** | One row per production order. Click the Order No to open it. |

> **Note:** *Completed* here means **every line has been scheduled** (has a date and shift). It does **not** mean the production is finished – use Machine Planning to see production progress.

### 3.2 Columns

| Column | Description |
|---|---|
| **Order No** | System-generated number `ORD-YYWW-NNNN` (year, week number, running number). Below it: the source – *External API* or the Excel file name. |
| **Order Date** | The order (schedule) date chosen at import. |
| **Lines Scheduled** | `scheduled / total` lines with a progress bar. |
| **Total Qty (kg)** | Sum of the planned quantity of all lines. |
| **Status** | **Imported** (no line scheduled), **Assigning** (some lines scheduled), **Assigned** (all lines scheduled), **Cancelled**. |
| **Created By** | User who imported the order. |
| **Created** | Date and time of import. Click the header to sort. |
| Actions | 👁 **View order** – opens the line items. 🗑 **Delete** – deletes the order. |

### 3.3 Delete an order

1. Click the 🗑 icon on the order row.
2. Read the confirmation: *"This will permanently delete order … and every machine plan row under it. This cannot be undone."*
3. Click **Delete**.

**Rule:** an order that already has produced quantity recorded on any line **cannot be deleted** – you will see *"This order already has produced quantity logged against it and cannot be deleted."*

---

## 4. Order details (line items)

![Order details](images/production-order-details.png)

Opened by clicking an Order No (or the 👁 icon).

| Area | Description |
|---|---|
| Header | Order No and its status badge. **Back to Orders** returns to the list. **Machine Planning** opens the Machine Planning screen. |
| Details strip | **Order Date** (with weekday), **Source** (External API or file name), **Created By**, **Created On**. |
| **Line Items** | Count of lines and a search box (searches item, customer, lot, machine, operator, division, coil). |

**Line item columns**

| Column | Description |
|---|---|
| **Order No** | The line's own order number from the source plan / system (e.g. `6281`). |
| **Priority** | Priority from the plan: **H** (high, red), **M** (medium, amber), **L** (low, blue). |
| **Item / Customer** | Item code and customer name. |
| **Div** | Division (e.g. TRD, SSD). |
| **Thick / Width / Length** | Item dimensions in mm. Length is blank/“C” for coils and slits. |
| **Qty (kg)** | Planned quantity. |
| **Lot / Coil** | Lot number and, once entered by the operator, the coil number. |
| **Machine** | Machine code and operator name. |
| **Schedule** | Scheduled date and shift. |
| **Production** | Production status: **Not Started**, **Running**, **Stopped**, **Completed**. |

The table is read-only. Production is recorded in the [Operator app](modules/operator-app.md).

---

## 5. Upload Production Order

![Upload Production Order](images/upload-production-order.png)

Opened with **Upload Order** on the Production Orders list. The progress bar at the top shows the three steps: **1 Fetch Plan → 2 Review & Validate → 3 Schedule Plan**.

| # | Element | Description |
|---|---|---|
| 1 | **Import from Excel** | Upload a process-plan workbook (.xlsx). |
| 2 | **Import from API** | Fetch a day's plan from the external planning system. |
| 3 | **Download Template** | Downloads an Excel template in the expected layout. |

### 5.1 Step 1a – Import from Excel

1. Click **Import from Excel**.
2. Drag the workbook onto the **WORKBOOK** box, or click **Select File** and choose it. The file is uploaded and checked immediately.
3. When the upload finishes, the *Choose Data Source* panel collapses to a small strip showing the loaded file, with a **Change File** button to pick a different one.

**Workbook layout (machine-wise process plan)**

The workbook may contain one or more sheets. On each sheet:

- A **section title** row such as `PROCESS PLAN MACHINE WISE DAY SHIFT AS ON 08.12.26` tells the system the **shift period** (DAY or NIGHT) and the date of the rows below it.
- A **header row** with these column titles (spelling must match; upper/lower case and line breaks don't matter):

| Column header | Required | Content |
|---|---|---|
| **MACHINE NAME** | Yes | Machine code, optionally followed by the operator: e.g. `CTL-2 OP Ramesh K`. The machine code must exist in **Masters → Machines**. A machine label applies to the rows that follow it. |
| **PRIORITY** | Yes | e.g. H / M / L. |
| **NAME OF THE CUSTOMER** | Yes | Must exist in **Masters → Customers** (matched by name). |
| **ITEM** | Yes | Item code; must exist in **Masters → Items**. |
| **SIZE** | No | `Thick x Width x Length`, e.g. `2.00 x 1250 x 2500`, or `3.80 x 150 x C` for a coil/slit. Alternatively the sheet may have separate **THICK**, **WIDTH**, **LENGTH** columns (these take priority). |
| **PLAN QTY IN MT** | Yes | Planned quantity – must be a positive number. The application displays and compares this value as **Qty (kg)**. |
| **Status** | No | Free-text remarks. |
| **LOT NO** | No | Lot number (becomes the stock batch). |
| **DIV** | No | Division. |
| **DO DATE** | No | Delivery order date (`DD-MM-YY`, `DD.MM.YY`, `DD-MM-YYYY`, `YYYY-MM-DD` or an Excel date). |

- Rows labelled **TOTAL** / **TARGET** / **GRAND TOTAL** are ignored. The template's **S No** and **PER %** columns are decorative and ignored.

> The template's header names come from the system's column configuration. If your template looks different from the table above, follow the downloaded template.

### 5.2 Step 1b – Import from API

1. Click **Import from API**.
2. Choose the **Date** of the plan to fetch.
3. Click **Fetch Plan**. The system calls the external Production Plan API for that date.
4. On success the source panel shows *✓ Fetched successfully*, with **Fetch Again** to repeat.

If the API is not set up you will see *"External Production Plan API is not configured. Use Excel upload instead."*

### 5.3 Step 2 – Review & Validate (Validation Summary)

After the file/API data is read, every row is validated and the **Validation Summary** appears:

| Tile | Meaning |
|---|---|
| **Total Rows** | All line rows read. |
| **Valid Rows** | Rows that passed every check. |
| **Invalid Rows** | Rows with at least one error. |

Click a tile to open its rows in a pop-up table (paged). The *Invalid Rows* view lists **Row No**, **Sheet**, **Column** and **Error** for each problem. Use **Download Error Report** to save the errors to Excel, fix the source, then upload / fetch again.

**Validation rules**

| Check | Error message |
|---|---|
| Machine code missing on a row | *Machine code is required* |
| Machine code not in Machine master | The **whole import stops**: *Unknown machine code(s): "…" (n rows, first at …). Add the machine in Machine Master or correct the source data, then try again.* |
| A required column is empty | *<column> is required* |
| Item not in Items master | *Item "…" is not registered - add it in Items Master before importing* |
| Customer not in Customer master | *Customer "…" is not registered - add it in Customer Master before importing* |
| Quantity not a positive number | *Plan Qty in MT must be a positive number* |
| Size cannot be split | *Size "…" can't be read as Thick x Width x Length (e.g. 2.00 x 1250 x 2500, or 3.80 x 150 x C for coil)* |
| Thick / Width / Length not a number | *Thick "…" must be a positive number* |

Only **valid** rows can be imported. If there are none, the summary says *Nothing to schedule*.

### 5.4 Step 3 – Select rows and schedule

1. Click **Review & Schedule** (or the **Valid Rows** tile). The *Valid Rows* window opens.
2. Tick the rows to import. The header checkbox selects every row on the page. The counter shows `n of N selected`. *Only the selected rows will be imported.*
3. Click **Schedule & Confirm (n)**.
4. In the **Schedule & Confirm** window:
   - **Schedule Date** – applies to **every** selected row (it replaces any date in the file/API).
   - **Shift** – rows from an Excel *DAY SHIFT* / *NIGHT SHIFT* section are matched automatically to the shift whose **Description** is *Day* / *Night* (set in **Configuration → Shifts**). The Shift you choose here is used only for rows that could not be matched. You can choose *None - leave unmatched rows unscheduled*. **For API imports, Shift is required** (the API has no shift).
5. Click **Import & Schedule n Rows**.

**Result:** a new Production Order is created with a generated **Order No**; the imported lines appear on **Machine Planning** and in the operator app for their machine, date and shift. **Back to rows** returns to the selection without importing.

### 5.5 Common errors

| Problem | Solution |
|---|---|
| *Unknown machine code(s) …* | Add the machine in **Masters → Machines** (code must match exactly, e.g. `CTL-2 (Rottary)`), or correct the plan. |
| Item / Customer *is not registered* | Create it in **Masters → Items** / **Masters → Customers**, then upload again. |
| *Select at least one row to import* | Tick at least one row in the Valid Rows window. |
| *Order Date is required* | Pick a **Schedule Date**. |
| **Import & Schedule** button disabled | Schedule Date missing, no rows selected, or (API) no Shift selected. |
| *The uploaded file has no worksheets* | The file is empty or not a valid .xlsx. |

## 6. Dependencies

- **Masters → Machines, Customers, Items** must contain every machine, customer and item used in the plan.
- **Configuration → Shifts** – shift descriptions *Day* / *Night* drive automatic shift matching.
- Imported lines feed **Machine Planning**, the **Operator app**, the **Dashboard** targets and the **Quality** queue.

---

# Machine Planning

## 1. Purpose

Machine Planning shows **what is planned on each machine for a date and shift**, together with live production progress for every line: produced sheets/slits, produced weight against the planned quantity, and the line's status. Lines that were not finished on their planned date are **carried forward** and keep showing on later dates until they are completed.

In the office application this screen is **for viewing and monitoring**. Lines are scheduled when the plan is imported (see [Production Orders](modules/production-orders.md)), and production is recorded by operators in the [Operator app](modules/operator-app.md).

## 2. How to access

- Sidebar → **OPERATIONS → Machine Planning** (permission *planning.view*), or
- the **Machine Planning** button on an order's details page.

## 3. Screen layout

![Machine Planning](images/machine-planning.png)

| # | Element | Description |
|---|---|---|
| 1 | **Date** with ◀ ▶ | The plan date. The arrows move one day back/forward and load that day immediately. |
| – | **Machine** | One machine (shown by its code) or *All machines*. |
| – | **Shift** | One shift or *All shifts*. |
| 2 | **Load** | Loads the plan for the chosen Date / Machine / Shift. Changing a dropdown does not reload until you click **Load**. |
| 3, 4 | **Produced Sheets / Slits (Nos)**, **Produced Weight (KG)** | Live production of each line (scroll the table to the right on smaller screens). |
| – | **Search** (right) | Filters the loaded lines by order, item, customer, machine, operator, lot or coil. |

## 4. Columns

| Column | Description |
|---|---|
| **Order No** | The line's **own** order number from the source plan (e.g. `6300`). If a line has none, the main order number (ORD-…) is shown. Search matches either. |
| **Machine** | Machine code. |
| **Priority** | **H** (red), **M** (amber), **L** (blue). |
| **Item / Customer** | Item code (blue) and customer name. |
| **Div** | Division. |
| **Thick / Width / Length** | Dimensions in mm (Length blank / *C* for coil or slit). |
| **Schedule** | Planned date and shift. A **Carried forward** tag appears when the line is from an earlier date and is still pending. |
| **Operator** | Operator from the plan. |
| **Lot / Coil** | Lot number, and the coil number once the operator has entered Coil Info. |
| **Qty (kg)** | Planned quantity. |
| **Produced Sheets / Slits (Nos)** | Pieces produced so far. |
| **Produced Weight (KG)** | Weight produced so far with a progress bar against Qty. `—` when it can't be calculated yet (e.g. a slitting line with no Coil Info). |
| **Status** | **Not Started**, **Running**, **Stopped**, **Completed** (with the produced date). |

Use **Rows per page** and the arrows at the bottom to page through the lines.

## 5. Step-by-step: check a machine's plan for a shift

1. Open **Machine Planning**.
2. Set the **Date** (or use ◀ ▶).
3. Choose a **Machine** and a **Shift**, or leave *All machines* / *All shifts*.
4. Click **Load**.
5. Optionally type in **Search** to find a particular order, item, customer or lot.

**Expected result:** the table lists every line scheduled for that selection, plus any unfinished lines carried forward from earlier dates. Progress updates as operators record production.

## 6. Status indicators

| Status | Meaning |
|---|---|
| **Not Started** | The line has not been started in the operator app. |
| **Running** | The operator pressed **Start** (or **Resume**); the timer is running. |
| **Stopped** | The operator pressed **Stop** – production paused, not complete. |
| **Completed** | The produced weight reached the planned Qty (kg). The operator can still correct the produced count (until the lot is released to FG stock); if the corrected weight falls below Qty the line goes back to **Stopped**. |
| **Carried forward** | Planned on an earlier date but not yet completed. |

## 7. Common questions

| Question | Answer |
|---|---|
| *Nothing planned on this date yet* | No line is scheduled for that date/machine/shift. Check the date or choose *All machines / All shifts*. |
| *No lines match your search* | Clear the search box. |
| Produced Weight shows `—` | The weight needs dimensions (Thick/Width/Length) – and, on a slitting machine, the Coil Info (coil weight and size). |
| How do I move a line to another machine/date? | There is no screen for re-assigning lines in this version. Import the plan with the correct machine/date. |

## 8. Dependencies

- Lines come from **Production Orders** (import).
- Production progress comes from the **Operator app** and/or automatic machine readings (see [Configuration → System](modules/configuration.md#8-system)).
- Machines and shifts come from **Masters → Machines** and **Configuration → Shifts**.

---

# Operator App (Shop Floor)

## 1. Purpose

The **Triveni Operator** application runs on a tablet or PC next to each machine. Operators use it to:

- see the jobs (line items) planned on their machine,
- enter **Coil Info** and **Start / Stop / Resume** jobs,
- record **Produced Sheets / Slits**,
- report **downtime** with a reason,
- fill in machine **checklists**,
- review the shift's activity in the **Operator Log**.

Everything entered here appears immediately in the office application (Dashboard, Machine Planning, Quality).

## 2. How to access

1. Open the operator address (`http://<company-server>/Operator`) on the machine's tablet/PC.
2. Sign in with your **Email** and **Password** and click **Sign In**.
3. The device stays signed in until someone clicks the logout icon.

Required permissions: *planning.view* and *planning.produce* (jobs), *downtime.log* (downtime), *checklist.view* / *checklist.log* (checklists). The standard **Machine Operator** role has all of them.

**First-time setup of a device:** the device must be linked to its machine through **Settings** (see section 9). This needs an **Administrator** login.

## 3. Top bar (on every screen)

| Element | Description |
|---|---|
| 🏠 Home icon | Returns to the Home screen (shown on inner pages). |
| Machine name | The machine this device is set to, e.g. *CTL-3 · Cut To Length Machine -3*. |
| Clock | Current time and date. |
| Theme icon | Switches light / dark appearance. |
| User name | The signed-in operator. |
| Logout icon (→) | Signs out. |

## 4. Home screen

![Operator home](images/op-home.png)

### 4.1 Live status cards (top)

The line *LIVE · Shift A (08:00–18:00)* shows the shift currently running.

**Between shifts** (or when no shift is set up for the current time) the cards stay visible and show **today's** figures so far. The line then reads, for example, *BETWEEN SHIFTS · TODAY SO FAR · NEXT: Shift B AT 20:00*, and Run Hours says *Running today*. The OEE panel shows *No shift is running right now* until the next shift starts.

![Operator home between shifts](images/op-home-between-shifts.png)

| Card | Meaning |
|---|---|
| **RUN HOURS** | Time the machine has been running this shift (between shifts: today). |
| **IDLE TIME** | Time with no work running (*No work assigned*). |
| **DOWN TIME** | Downtime + setup time this shift. |
| **DEVICE STATUS** | Running / Idle / Maintenance / Breakdown / Offline, and when it was last updated. |

### 4.2 Menu tiles

| Tile | Link | Opens |
|---|---|---|
| **Machine Planning** | **View Plans** | The machine's job list (section 5). |
| **Checklist** | **Open Checklist** | Checklists assigned to this machine (section 7). |
| **Downtime** | **Report Now** | The Downtime pop-up (section 6). |
| **Settings** | **Manage Settings** | Machine selection for this device – requires an Administrator login (section 9). |
| **Operator Log** | **View Log** | The shift activity summary (section 8). |

### 4.3 OEE Performance panel

Shows **Availability** (run time vs. planned time), **Performance** (actual vs. ideal rate), **Quality** (accepted vs. inspected quantity), the overall **OEE** ring, **Production Rate** (/hr), **Capacity** (/day), **Last Updated**, **Good Count** and **Reject Count** for the current shift. See [OEE](reports/dashboard-and-reports.md#oee-overall-equipment-effectiveness).

If no machine has been chosen for the device, the screen asks you to **Select a Machine**.

## 5. Machine Planning (job list)

![Operator Machine Planning](images/op-machine-planning.png)

The plan for today loads automatically. You can change **Date**, **Machine** or **Shift** (leave Shift empty for *All Shifts*) and click **Load** ①.

### 5.1 Columns

| Column | Description |
|---|---|
| **Order** | The line's own order number from the plan (e.g. `6311`) and its priority (**H**/**M**/**L**). |
| **Customer** | Customer name. For division **TRD** the customer is shown as **Triveni**; for other divisions (e.g. SSD) the actual customer name is shown. |
| **Div** | Division. |
| **Item / Size** | Item code and `Thick × Width × Length`. |
| **Schedule / Operator / Lot** | Planned date and shift, operator and lot number. *Carried from <date>* means the job is pending from an earlier day. *Produced <date>* shows when it was completed. |
| **Qty** | Planned quantity (kg). |
| **Production** ② | Status chip (**Running**, **Stopped**, **Completed**), a running timer, the action buttons and a progress bar (% of planned weight). The % is rounded **down**, so it shows *99%* until the job really reaches its Qty. Hover the bar to see e.g. *14,645.16 of 14,680 kg · 34.84 kg to go*. |
| **Produced Sheets / Slits (Nos)** ③ | The produced count field and its ✓ Save button. |
| **Produced Weight (KG)** | Calculated automatically after each save. |
| **Coil Info** ④ | **Add** button, or the coil number (green) once entered – click to view/edit. |

Completed jobs are shown faded. The job currently running is highlighted.

### 5.2 Running a job – step by step

1. **Enter Coil Info** (required before Start): click **Add** in the *Coil Info* column ④.
   - Type the **Coil No**, or tap the **QR** icon and scan the coil's QR code. (The live camera scanner needs a secure connection – see [Troubleshooting](troubleshooting/faq.md#operator-app) if it says *Camera access requires a secure connection (HTTPS)*.)
   - Click **Get Coil Info** to fetch **Grade**, **Coil Size** and **Coil Wt** from the external coil system. (Needs the line's division; if the lookup fails, type the details manually.)
   - Check/complete **Grade**, **Coil Size** (e.g. `2.0 x 1250` or just the width `1250`) and **Coil Wt** (kg).
   - Click **Save**. The coil is added to (or linked with) **coil stock** automatically – see [Coil Consumption](modules/coil-consumption.md).
2. **Start** ⑤ – click **Start** on the job. The status changes to **Running** and the timer starts.
3. **Record production** – type the total produced count in **Produced Sheets / Slits (Nos)** ③ and click the ✓ icon to save. (If the machine sends readings automatically, the field updates by itself; your own unsaved typing is never overwritten.)
4. **Pause** – click the red ■ **Stop** button to halt the job *without* completing it (status **Stopped**). Click ▶ **Resume** to continue the timer.
5. **Completion** – the job becomes **Completed** automatically, and its timer stops, the moment the **produced weight reaches the planned Qty (kg)** (Produced Weight ≥ Qty).
   - **Correcting a mistake after completion:** the Produced Sheets / Slits field stays editable. Type the correct count and click ✓ (*Save correction*; afterwards *Saved - you can still correct it*). The weight is recalculated; if it is now **below** Qty the job goes back to **Stopped** (timer frozen at its end time) and can be resumed; if it is still ≥ Qty the job stays Completed.
   - Once the lot's Last Piece Inspection has been **released to FG stock**, the count can no longer be changed: *This lot was already released to inventory (QIR-…) - Produced Qty can no longer be changed*.
6. **Reset** (circular arrow) – *discards this run and starts the timer over*: status goes back to Not Started and produced quantity to 0. Not possible on a completed job.

### 5.3 Rules

| Rule | Message you may see |
|---|---|
| Coil Info must be entered before Start | *Add Coil Info before starting production* / *Add Coil Info and press Start first* |
| Only one job can run on a machine at a time | *Another order is running on this machine* / *Order … is already running on this machine - complete it before starting another* |
| Only a stopped job can be resumed | *Only a stopped order can be resumed* |
| A completed job cannot be reset (its count can still be corrected) | *This order has already been completed and cannot be reset* |
| The count cannot change after the lot is released to FG stock | *This lot was already released to inventory (QIR-…) - Produced Qty can no longer be changed* |
| Coil lookup problems | *No coil info found for "…"*, *Coil lookup API timed out. Enter coil details manually.*, *Division is required to look up coil info. Enter coil details manually.* |

### 5.4 What happens next

- Starting a job puts the line in the **Quality → Inspection** queue for a **First Piece Inspection (FPI)**.
- Completing the job puts it in the queue for a **Last Piece Inspection (LPI)**.
- The Dashboard shows the machine as **Running** while a job's timer runs.
- Every saved count (and every machine reading) deducts the produced weight from the job's coil in **Coil Consumption**.

## 6. Downtime

![Downtime pop-up](images/op-downtime-dialog.png)

1. On Home, click **Report Now** on the **Downtime** tile.
2. Choose a **Reason** (reasons are maintained in **Configuration → Downtime Reasons**).
3. Click **Start Downtime**. The machine shows as **Down** on the Dashboard with the reason.
4. When the machine is working again, open the pop-up again and click **End Downtime**.

Rules: a machine can have only one active downtime (*This machine already has an active downtime - end it before starting another.*). A machine must be selected in Settings first (*Select a Machine in Settings first.*). The reason **Changeover / Setup** is counted as *setup* time, not as a failure, in the reliability figures.

## 7. Checklist

![Operator checklist](images/op-checklist.png)

1. On Home, click **Open Checklist**.
2. Choose the **Date** and **Machine**. The checklists assigned to that machine are listed. (*No checklists are assigned to this machine yet.* means an administrator has not assigned any – see [Checklist Templates](modules/configuration.md#5-checklist-templates).)
3. Tap a checklist to open it.
4. For each **Question**, choose the **Response** (Yes/No, OK/Not OK, Pass/Fail, a number, text, a checkbox or a dropdown value, depending on the question) and add **Remarks** if needed. Mandatory questions must be answered.
5. Fill in **Comments** and **Supervisor Name** if required.
6. Click **Submit Checklist**.

After submission the checklist is **Locked** and shows the submitted values with an overall result: **OK** (green) or **Needs Attention** (red, when one or more answers were not OK). A checklist can be submitted only once per machine and period (*This checklist has already been submitted for this Machine and period.*). **Supervisor Name** and **Comments** are optional.

## 8. Operator Log

![Operator log](images/op-operator-log.png)

1. On Home, click **View Log**.
2. Choose **Date**, **Machine** and **Shift**.

The page shows:

- **Produced Sheets / Slits (Nos)** – total **Produced**, **Target** and **% Complete** for the shift, and a table of each order (**Order No**, **Item**, **Qty**, **Produced Sheets / Slits (Nos)**).
- **Downtime** – number of **Events**, **Total Down** time and a table of each event (**Reason**, **Started**, **Ended**, **Duration**). Ongoing downtime is marked **Ongoing**.

## 9. Settings (device machine) – Administrator only

1. On Home, click **Manage Settings**.
2. An administrator enters their **email and password** and clicks **Unlock**. (Only an account with the Administrator role is accepted; the operator stays signed in.)
3. In **Settings**, choose **Select Machine**. The machine's **Machine Name**, **Type**, **Device ID** and **Slave ID** are shown for confirmation.
4. Click **Close**.

From then on, Home, Downtime and the plan default to that machine.

## 10. Dependencies

- Jobs come from imported **Production Orders**.
- Downtime reasons: **Configuration → Downtime Reasons**. Checklists: **Configuration → Checklist Templates** (assigned to machines).
- Coil lookup uses the external Coil Lookup API (optional).
- Produced weight needs the item's Thick/Width/Length; on **Slitting** machines it also needs Coil Size and Coil Wt.

---

# Quality

## 1. Purpose

The Quality module controls inspection of every produced lot before it can enter finished-goods stock.

- **First Piece Inspection (FPI)** – done when production of a line **starts**, to confirm the machine set-up is right.
- **Last Piece Inspection (LPI)** – done when the line is **completed**. Only an approved LPI can be **released to inventory**.
- **Observations** – quality issues noticed at any time, tracked to closure.
- **CAPA** – corrective and preventive actions raised with a quality decision.

## 2. How to access

Sidebar → **QUALITY & FG STOCK → Quality**. The page has four tabs: **Inspection**, **Observation**, **All Inspections**, **CAPA Tracker**.

| Action | Permission |
|---|---|
| View the tabs, reports, PDF/Excel | quality.view |
| Start/perform inspections, save parameters, defects, decisions, reopen, release to inventory, observations, CAPA | quality.inspect |
| Inspection Plans and Report Templates (create/edit) | quality.manage |

---

## 3. Inspection tab (work queue)

![Inspection queue](images/quality-inspection-queue.png)

The queue lists every lot (line item) that currently needs an inspection. It refreshes automatically every 10 seconds, so changes made on the shop floor (for example a new Produced Qty) appear without reloading.

| # | Element | Description |
|---|---|---|
| 1 | **Search** | Search order, lot, coil, item, customer or machine. |
| 2 | **Inspection Type** | Choose the inspection to perform on each row. |
| 3 | **View** (eye icon) | Opens the lot's existing inspection report(s) read-only – see 3.5. |
| 4 | Action button | **Start**, **Resume**, **Reopen & Inspect** or **Raise Observation**. |

When nothing is pending the table shows *Nothing is pending quality inspection right now*.

### 3.1 Live Produced Qty

While a lot waits in the queue, its **Produced** figure follows the shop floor automatically (the queue refreshes every 10 seconds, when you return to the browser tab, and each time you open the screen).

### 3.2 When does a lot appear?

| Needs | Condition |
|---|---|
| **FPI** | Production has started on the line, and it has no FPI yet – or its FPI is in **Rework Required** or **Hold**. |
| **LPI** | The line is **Completed** (produced weight reached the planned Qty), and it has no LPI yet – or its LPI is in **Rework Required** or **Hold**. |

### 3.3 Columns and actions

| Column | Description |
|---|---|
| **Order No**, **Lot / Coil**, **Item / Customer**, **Machine** | Identify the lot. |
| **Produced** | Sheets/slits produced and produced weight (kg). |
| **Needs** | FPI and/or LPI. |
| **Inspection Type** | Choose **First Piece (FPI)**, **Observation** or **Last Piece (LPI)** for this row (defaults to what is needed). |
| **Status** | *Pending Inspection* (new), *Rework Required*, *Hold* – or *Raise new* for an observation. |
| 👁 **View** | Opens the lot's inspection report data without leaving the queue. Greyed out with the tooltip *No inspection report yet* when the lot has no report. |
| Action button | **Start** (new inspection), **Reopen & Inspect** (after rework), **Resume** (from hold), or **Raise Observation**. |

Search with **Search order, lot, coil, item, customer or machine…**.

### 3.4 Start an inspection

1. Find the lot in the queue.
2. Check the **Inspection Type** (FPI or LPI).
3. Click **Start**. A new **Quality Inspection Report** (number `QIR-YYYYMMDD-NNNN`) is created and opened.

The report takes a snapshot of the lot (order, lot, item, machine, coil info, produced quantity). While the report is open (*Under Inspection* or *Hold*), the produced quantity keeps following the shop floor.

Rules: FPI needs the lot to have started production (*This lot has not started production yet*); LPI needs the lot to be completed (*This lot is not yet fully produced*); only one FPI and one LPI exist per lot (a second pass goes through **Reopen**).

### 3.5 View a lot's report (quick view)

![Inspection quick view](images/quality-quick-view.png)

Click the eye icon on a row. A pop-up shows, read-only:

- **Header** – report number, First Piece / Last Piece, status, *Released to inventory* tag, inspection date and inspector.
- **Line details** – order, lot, item and size, machine, customer, coil, **Produced Sheets / Slits (Nos)** and **Produced Weight (KG)**.
- **Inspection Parameters** – specification, tolerance, UOM, actual value, Pass/Fail and remarks, with the Pass / Fail totals.
- **Quality Decision** – accepted, rework, rejected, accepted weight, reasons and remarks (or a note that no decision is recorded yet), and **Defects** if any.

When the lot has both reports, use the **First Piece** / **Last Piece** tabs. **Open full report** ① opens the full inspection report page.

---

## 4. Inspection report

![Inspection report – under inspection](images/inspection-report-under-inspection.png)

### 4.1 Header

QIR number, stage chip (**First Piece** / **Last Piece**), status chip, item code, customer and inspection date/time. The header stays visible while you scroll. The **←** button returns to Quality.

| # | Button | Description |
|---|---|---|
| 2 | **PDF** | Downloads the inspection report as PDF (layout from **Report Templates**). |
| 3 | **Excel** | Downloads the inspection report as Excel. |

### 4.2 Line Item Details

Shows **Order No**, **Lot No**, **Item + Size**, **Machine**, and – in the green panel – **Produced Sheets / Slits (Nos)** and **Produced Weight (KG)**. **View Full Details** ① expands **Other Information**: Coil No, Grade, Coil Size, Coil Wt (kg), Operator, Shift, Stage, Inspection Type, Sample Size, Attempt, Inspector and Released to Inventory. (The inspection date appears in the header, so it is not repeated here.) While the report is open, the produced figures refresh automatically every 10 seconds.

### 4.3 Inspection Parameters

The parameters are pre-filled from the matching **Inspection Plan** (Customer + Item plan first, then Item-only, then General – see [Masters → Inspection Plans](modules/masters.md#7-inspection-plans)).

| Column | What to enter / meaning |
|---|---|
| **Parameter**, **Category**, **Specification**, **Tolerance**, **UOM** | From the plan (read-only). |
| **Actual Value** | Type the measured value. |
| **Result** | Click **PASS** or **FAIL**. |
| **Remarks** | Optional note. |
| 🗑 | Remove a parameter that does not apply. |

The counters at the top-right show how many parameters are **Pass** / **Fail**.

- If the plan was created after this inspection started, a blue message offers **Load Parameters**.
- If no plan exists, the message says so; you can still record a decision without parameter results.

![Report actions](images/inspection-report-actions.png)

| # | Button | Description |
|---|---|---|
| 1 | **Save Parameters** | Saves all parameter values. Save before leaving the page. |
| 2 | **Approve** | Opens the Quality Decision window with *Approved* pre-selected. |
| 3 | **Reject** | Opens the Quality Decision window with *Rejected* pre-selected. |
| 4 | **Defects** | Record defects: choose a **Defect** (from the Defect Catalog), **Qty Rejected**, optional **Notes**, then **Add Defect**. Defects can be removed from the list. |
| 5 | **Attachments** | Upload photos/documents to the report. |
| 6 | **History** | Status history of the report (who changed what, when). |

Editing (parameters, defects, decision) is possible only while the report is **Under Inspection** or on **Hold**.

### 4.4 Record a decision

![Quality decision](images/inspection-decision-dialog.png)

1. Click **Approve** or **Reject** (or open the decision from the bottom bar).
2. Choose the **Decision**:

| Decision | Use when |
|---|---|
| **Approved** | The lot is fully acceptable. |
| **Approved with Deviation** | Acceptable with a known, accepted deviation. |
| **Partially Accepted** | Part of the quantity is accepted, the rest is rework/rejected. |
| **Rework Required** | The lot must be reworked and inspected again. |
| **Rejected** | The lot is rejected. **Rejection Reason** is required. |
| **Hold** | Decision postponed; the report stays editable. |

3. Enter **Qty Accepted**, **Qty Rework**, **Qty Rejected**. Their total **cannot exceed** the produced sheets/slits – for an **FPI** the limit is the plan's **sample size** (normally 1), because FPI checks a sample, not the whole lot.
4. Check the **Inventory Impact Preview**: produced/accepted/rework/rejected quantities, the **FG Store Receipt (kg)** that the accepted quantity will add to stock, and the Warehouse / Location / Batch.
5. Optionally enter **Root Cause** and **Remarks**.
6. Optionally click **+ Add CAPA (Corrective/Preventive Action)** and enter **Corrective Action** (required when adding CAPA), **Preventive Action**, **Owner** and **Due Date**.
7. Click **Record Decision**.

After the decision the report becomes read-only and shows a **Quality Decision** summary (and the CAPA, if added).

### 4.5 Rework and Hold

- **Rework Required:** after the physical rework, open the report and click **Reopen for Re-Inspection**. A new attempt starts (Attempt number +1) with fresh measurements.
- **Hold:** the report stays editable; click **Resume** in the queue to continue.

### 4.6 Release to Inventory (LPI only)

![Ready to release](images/inspection-report-ready-to-release.png)

When an **LPI** is **Approved**, **Approved with Deviation** or **Partially Accepted**, a green banner *Ready to release* shows the accepted weight in kg and sheets/slits.

1. Click **Release to Inventory**.
2. The accepted quantity is converted to **kg** and posted to the **Finished Goods Warehouse** (default location) under the lot's batch, as a **Quality Acceptance** transaction.
3. The banner changes to **Released to Finished Goods Store** with a link to the stock transaction.

![Released](images/inspection-report-released.png)

Rules:

| Rule | Message |
|---|---|
| Only LPI can be released | *Only a Last Piece Inspection can be released to inventory* |
| Decision must be approved / deviation / partially accepted | *Only an Approved, Approved with Deviation, or Partially Accepted inspection can be released to inventory* |
| Released only once | *This inspection has already been released to inventory* |
| Accepted quantity must be > 0 | *There is no accepted quantity to release* |
| The weight must be calculable (dimensions, and coil info for slitting) | The release is blocked with an explanatory message. |

**External system update (if enabled by IT):** after the release, the produced quantity is also sent to the company's external planning system. The report shows its state – *Updating Produced Qty in the external system…*, sent (with date/time), pending, or *could not be updated … it will retry automatically* (with a **Retry** option). The stock release is never undone by a failure here.

---

## 5. Observation tab

![Observations](images/quality-observations.png)

Observations record quality issues seen on the floor (not tied to a formal inspection decision).

**Cards:** **Open**, **In Progress**, **Resolved**, **Closed** (click to filter). **Filters:** Status, Severity, Item Code.

**Columns:** Observation No, Raised, Machine, Item, Lot No, Defect, Severity (**Critical** red / **Major** amber / **Minor** blue), Qty Affected, Responsible, Status.

### Raise an observation

1. Click **Raise Observation** (or choose *Observation* as Inspection Type in the Inspection queue and click **Raise Observation** on that lot – the lot details are filled in for you).
2. Fill in **Machine**, **Item Code**, **Customer**, **Severity**, **Observation Details**, optional **Defect**, **Quantity Affected** and **Corrective Action (optional)**.
3. Click **Raise Observation**.

### Work an observation

Use the row's action button / 👁 view:

| From | Action | To |
|---|---|---|
| Open | **Start Work** | In Progress |
| In Progress | **Mark Resolved** (or back to Open) | Resolved |
| Resolved | **Close** (or **Reopen** to In Progress) | Closed |

In the observation view you can type the **Corrective Action** and click **Save Corrective Action**. A closed observation cannot change.

---

## 6. All Inspections tab

![All inspections](images/quality-all-inspections.png)

Every inspection report ever recorded.

**Filters:** stage (**All stages / First Piece / Last Piece**), **Status** (Under Inspection, Approved, Approved with Deviation, Partially Accepted, Rework Required, Rejected, Hold), **Released**, **From / To** date, **Item code**, **Customer**, and a clear-filters button.

**Columns:** Inspection (number + date), Stage, Order / Lot, Item / Customer, Machine / Inspector, Produced (sheets/slits and kg), Accepted / Rejected (result bar), Status, Stock (**Released** chip with date, or *Not released*).

Click a row to open the report.

---

## 7. CAPA Tracker tab

![CAPA tracker](images/quality-capa.png)

Lists open corrective/preventive actions raised from quality decisions.

**Cards:** **Open CAPAs**, **Overdue** (past due date), **Closed This View**.

**Columns:** Inspection No, Order No, Lot No, Coil No, Item, Customer, Corrective Action, Owner, Due Date, Status.

**Actions:** **View Inspection** opens the report; **Close** → confirm **Close CAPA** marks the action closed.

---

## 8. Status reference

| Status | Colour | Meaning |
|---|---|---|
| Pending Inspection | blue | Needs an inspection, none started yet. |
| Under Inspection | blue | Report open and editable. |
| Approved / Approved with Deviation | green | Accepted; LPI can be released. |
| Partially Accepted | amber | Partly accepted; LPI accepted quantity can be released. |
| Rework Required | amber | Rework then **Reopen for Re-Inspection**. |
| Rejected | red | Rejected. |
| Hold | amber | Decision postponed; still editable. |

## 9. Dependencies

- Lots come from **Machine Planning / Operator app** (start and completion).
- **Inspection Plans** (Masters) supply the parameters; **Defect Catalog** (Configuration) supplies defects; **Report Templates** (Masters) define the PDF layout.
- Release posts stock into **FG Stock**; it needs an active **Warehouse location** (Configuration → Warehouses).

---

# FG Stock (Finished Goods Inventory)

## 1. Purpose

The **FG Stock** module (called *Inventory* in earlier versions) keeps the **finished-goods stock** – what is in the store, in which warehouse and location, by item, size and batch – and records **every stock movement**. Stock is counted in **kilograms (kg)**. The number of sheets/slits is kept alongside for reference.

Stock comes **in** only when a quality-approved Last Piece Inspection is **released to inventory** (see [Quality](modules/quality.md#46-release-to-inventory-lpi-only)). Store staff then **dispatch**, **transfer**, **adjust** or **hold** it.

## 2. How to access

Sidebar → **QUALITY & FG STOCK → FG Stock**. Tabs: **Stock**, **Ledger**, **Transactions**, **Holds**.

| Action | Permission |
|---|---|
| View all tabs, export ledger | inventory.view |
| Dispatch, Transfer, Adjustment, Hold, Release Hold | inventory.manage |

> The action buttons are visible to everyone who can open Inventory, but saving a movement without *inventory.manage* is refused by the system.

---

## 3. Stock tab

![Stock](images/inventory-stock.png)

| # | Button | Opens |
|---|---|---|
| 1 | **Dispatch** | Stock Dispatch – send stock out to a customer. |
| 2 | **Transfer** | Stock Transfer – move stock between locations. |
| 3 | **Adjustment** | Stock Adjustment – correct stock up or down. |
| 4 | **Hold** | Stock Hold – block a quantity from use. |

**Cards:** **SKUs in Stock** (number of items), **Total Available Qty (KG)**, **Total On Hold Qty (KG)**.

**Stock Summary table** (one row per item + size):

| Column | Meaning |
|---|---|
| **Item** | Item code. |
| **Thick / Width / Length** | Size (mm). |
| **Available (kg)** | Free stock that can be dispatched/transferred. |
| **Reserved (kg)** | Reserved quantity. |
| **On Hold (kg)** | Quantity blocked by a hold. |
| **Total (kg)** | Available + reserved + on hold. |

**Batch detail:** type an **Item Code** in the search box (*Search to see batch detail below*) to see the stock of that item broken down by **Batch / Lot**, **Warehouse** and **Location**, with Available, On Hold, Total (kg) and **Sheets / Slits Released**.

---

## 4. Stock movements

All four dialogs identify the stock the same way:

| Field | Required | Notes |
|---|---|---|
| **Item Code** | Yes | Start typing – suggestions come from the Items master; picking one also fills the size. |
| **Thick (mm) / Width (mm) / Length (mm)** | – | The size of the stock. Leave Length blank for coil/slit. |
| **Batch / Lot No** | – | Pick from the batches that hold this item. |
| **Quantity (kg)** | Yes | Must be greater than zero. |
| **Warehouse** | – | Defaults to the Finished Goods warehouse. |
| **Location** | – | Location inside the warehouse. |

### 4.1 Dispatch

![Stock dispatch](images/inventory-dispatch-dialog.png)

1. Click **Dispatch**.
2. Fill in the item, size, batch, **Quantity (kg)**, warehouse and location.
3. Enter **Reference No** (dispatch order / invoice number) and **Remarks**.
4. Click **Dispatch**.

Result: available stock decreases; a **Dispatch** transaction is recorded.

### 4.2 Transfer

1. Click **Transfer**.
2. Fill in the item, size, batch and **Quantity (kg)**.
3. Choose the **From** warehouse/location and the **To** warehouse/location (they must differ – *Source and destination location must be different.*).
4. Add **Remarks** and click **Transfer**.

Result: a **Transfer Out** and a matching **Transfer In** transaction.

### 4.3 Adjustment

1. Click **Adjustment**.
2. Choose **Increase** or **Decrease**.
3. Fill in the item, size, batch, location and **Quantity (kg)**.
4. Enter a **Reason** (required), e.g. *Cycle count correction, damaged stock write-off*.
5. Save.

Result: an **Adjustment In** or **Adjustment Out** transaction.

### 4.4 Hold and Release Hold

1. Click **Hold**, fill in item, size, batch, location and **Quantity (kg)**.
2. Enter a **Reason** (required), e.g. *Suspected quality issue, pending customer approval*.
3. Save. The quantity moves from Available to **On Hold**.

To release, go to the **Holds** tab (section 7).

---

## 5. Ledger tab

![Ledger](images/inventory-ledger.png)

The ledger shows every movement of one item in date order with a **running balance**.

1. Enter the **Item Code** (required). Optionally narrow by **Thick / Width / Length**, **Batch / Lot No** and **From / To** date.
2. The table fills automatically.
3. Click **Export to Excel** to download the ledger.
4. Click a row to see the full transaction details.

| Column | Meaning |
|---|---|
| **Date** | Date and time of the movement. |
| **Transaction** | Type: Quality Acceptance, Dispatch, Transfer Out/In, Adjustment In/Out, Hold, Hold Release. |
| **Reference** | Source document – the QIR number for a Quality Acceptance, or the inventory transaction number (`INV-…`). |
| **Order No** | Production order number (for receipts from production). |
| **Coil No**, **Lot No** | Coil and batch. |
| **Location** | Warehouse / location. |
| **Sheets / Slits** | Pieces received (for quality receipts). |
| **In (kg)** / **Out (kg)** | Quantity in or out. |
| **Balance (kg)** | Running balance after the movement. |

---

## 6. Transactions tab

![Transactions](images/inventory-transactions.png)

A list of all stock transactions. Filter by **Type**, **Item Code**, **From** and **To** date.

Columns: **Transaction No**, **Date**, **Type**, **Item**, **Lot No**, **Order No**, **Coil No**, **Location**, **Quantity (kg)**, **Sheets / Slits**, **User**.

Click a row to open the **transaction details**: Item Details (item, Thick × Width × Length, lot, quantity in kg, sheets/slits), Coil Info (coil no, grade, size, weight), References (order no, machine, quality report), location and the Audit block (posted by, posted at, remarks).

---

## 7. Holds tab

![Holds](images/inventory-holds.png)

Lists stock holds. Filter by **Status** (**On Hold** / **Released**).

Columns: **Hold No**, **Item**, **Batch**, **Location**, **Quantity (kg)**, **Reason**, **Held By**, **Held At**, **Status**.

**Release a hold**

1. Click **Release** on an *On Hold* row.
2. Enter **Remarks** (e.g. *Cleared by QA*).
3. Confirm. The quantity returns to Available; status becomes **Released**. (A hold can be released only once – *This hold has already been released*.)

---

## 8. Common errors

| Message | Meaning / fix |
|---|---|
| *Quantity must be greater than zero* | Enter a positive kg quantity. |
| *A reason is required for a stock adjustment* / *…to place stock on hold* | Fill in **Reason**. |
| *Source and destination location must be different* | Choose a different To location. |
| *That location does not belong to the given warehouse* / *Invalid warehouse location* | Re-select warehouse and location. |
| *No active warehouse location is configured…* | An administrator must create/activate a warehouse location (Configuration → Warehouses). |
| *Insufficient available stock for <item> (<size>): have X, need Y* | You cannot move or hold more than is available for that item / size / batch / location. Check the batch detail on the Stock tab. |
| Permission error on save | Your role lacks *inventory.manage*. |

## 9. Dependencies

- Receipts come only from **Quality → Release to Inventory** (LPI).
- Warehouses and locations: **Configuration → Warehouses**.
- Item suggestions: **Masters → Items**.

---

# Reports – Production & Machine Performance

## 1. Purpose

The **Reports** module turns the production and machine data recorded on the shop floor into two management reports:

| Report | Answers |
|---|---|
| **Production Report** | How much was planned and how much was produced, per shift, day or week – and where we fell short. |
| **Machine Run Time & Downtime** | How long each machine actually ran, how long it was idle or down, why it was down, and how well it was utilized. |

Both reports have the same filters, interactive charts, detailed tables, a **drill-down** for every machine and **Excel / PDF** export.

## 2. How to access

Sidebar → **ANALYTICS → Reports** (permission *report.view*). By default only **Administrator** and **Super Administrator** have it; an administrator can give it to other roles in **Users → Roles & Permissions**.

Switch between the two reports with the tabs at the top: **Production Report** and **Machine Run Time & Downtime**.

## 3. Filters and actions (both reports)

![Production Report](images/reports-production.png)

| # | Control | Description |
|---|---|---|
| 1 | **Report tabs** | **Production Report** / **Machine Run Time & Downtime**. Both use the same filters. |
| 2 | **Shift-wise / Daily / Weekly** | How the period is split in charts and tables: one row per shift, per day, or per week. |
| – | **Range**, **From**, **To** | *Today*, *Yesterday*, *Last 7 days* (default), *Last 30 days*, *This month*, *Last month* or *Custom* dates. |
| – | **Machine** / **Shift** | Pick one or more machines / shifts, or leave *All machines* / *All shifts*. |
| 3 | **View** | **Nothing loads until you click View.** After changing a filter, the View button is highlighted and a note says *Filters changed – click View to update the report*. Clicking **View** again with the same filters re-fetches the latest figures. |
| 4 | **Excel** / **PDF** | Downloads exactly the report on screen (the last filters you viewed). Disabled until you click View. |

**Step by step**

1. Open **Reports** and choose the tab.
2. Choose the **Range** (or From/To), **Shift-wise / Daily / Weekly**, and optionally Machines and Shifts.
3. Click **View**.
4. Read the KPI strip, the highlights and the charts; scroll down for the tables.
5. Click a machine (table row or chart bar) to open its **drill-down**.
6. Click **Excel** or **PDF** to download.

## 4. Production Report

### 4.1 KPI strip (marker 5)

| KPI | Meaning |
|---|---|
| **Planned Quantity** | Total planned kg of the lines scheduled in the period (with the number of lines planned). |
| **Produced Quantity** | Total produced weight (kg) in the period, with the sheets / slits count. |
| **Target Achievement** | Produced ÷ Planned. Green ≥ 95%, amber 80–95%, red below 80%. When there is more than one period, a ▲/▼ shows the change between the first and last period. Can exceed 100% (over-production). |
| **Shortfall** | Planned – Produced (kg), when produced is below plan, with *x of y lines completed*. |
| **Production Efficiency** | Actual output rate ÷ the machines' ideal **Production Rate** (Masters → Machines) while running – the *Performance* factor of OEE, capped at 100%. |

Below the KPIs, coloured **highlight cards** point out the most important facts automatically, e.g. *Achievement fell from 99.4% to 71.5% across the period*, *Lowest achievement: HR-2*, *Largest shortfall: HR-3, 19 Dec – 1,34,354 kg below plan*.

### 4.2 Charts

| # | Chart | What it shows |
|---|---|---|
| 6 | **Planned vs Produced** | Bars: planned and produced kg per period. Line: achievement %. A dashed line marks 100%. |
| 7 | **Achievement by Machine** | Produced ÷ planned per machine (red = lowest). **Click a bar** to open that machine's drill-down. |

### 4.3 Tables

| # | Table | Columns |
|---|---|---|
| 8 | **Machine-wise Production** | Machine, Planned (kg), Produced (kg), Achievement, Deviation (kg), Efficiency, Sheets / Slits. Click a row to drill down. |
| – | **Shift-wise Production** | The same figures per shift. |
| – | **Period × Machine Detail** | One row per period and machine with the deviation – shows exactly when and where the plan was missed. Click a row for details. |

**Deviation (kg)** = Produced – Planned (negative = below plan, shown in red).

### 4.4 How the figures are counted

- **Planned** – the planned quantity (kg) of lines scheduled on that date and shift.
- **Produced** – produced weight credited to the time it was actually produced (every operator save or machine reading is recorded), so production spread over several shifts is split correctly between them. Weight comes from the same formula as everywhere else (see [How produced weight is calculated](reports/dashboard-and-reports.md#how-produced-weight-is-calculated)).

## 5. Machine Run Time & Downtime

![Machine Run Time & Downtime](images/reports-runtime.png)

### 5.1 KPI strip (marker 1)

| KPI | Meaning |
|---|---|
| **Total Available Time** | Shift time of the selected machines in the period (for a shift still running, the time elapsed so far). |
| **Actual Run Time** | Time jobs were actually running, with the **idle** time underneath. |
| **Downtime** | Total unplanned downtime, number of events and **MTTR** (average repair time). |
| **Setup / Changeover** | Planned changeover time (downtime logged with the *Changeover / Setup* reason). |
| **Machine Utilization** | Run Time ÷ Available Time, with **Availability** (Run Time ÷ (Available – Setup)) underneath. |

### 5.2 Charts and tables

| # | Section | What it shows |
|---|---|---|
| 2 | **Time Breakdown** | Hours per period split into Run time, Idle, Downtime and Setup; the line is utilization %. |
| 3 | **Downtime by Reason** | Total hours per downtime reason (setup shown separately). |
| 4 | **Most Frequent Downtime** | Machines ranked by number of downtime events. |
| 5 | **Highest Downtime Duration** | Machines ranked by total downtime. |
| 6 | **Utilization Trend – Machines with Most Downtime** | Utilization % over the periods for the worst machines – repeated dips point to recurring issues. |
| 7 | **Machine-wise Run Time & Downtime** | Machine, Available, Run Time, Idle, Downtime, Setup, Utilization, Events, Longest. Click a row to drill down. |
| – | **Shift-wise Run Time & Downtime** | The same per shift. |
| – | **Downtime Reasons** | Reason, Duration, Events, Share, Machines affected. |
| – | **Period × Machine Detail** | One row per period and machine. |

## 6. Machine drill-down

![Machine drill-down](images/reports-drilldown.png)

Click a machine in any chart or table to open its detail for the selected period and shifts:

- **KPIs:** Planned, Produced (with sheets / slits), Achievement, Run Time (of available), Downtime (events), Utilization.
- **By period** – the machine's figures per shift / day / week.
- **Downtime events** – every downtime with reason, shift, start, end and duration (*Ongoing* if not ended).
- **Lines produced** – the order lines produced in the period: Order No, Item / Customer, Lot No, Line Qty (kg), Produced in period, Status, Last update.
- **Live view** (top-right) – opens the machine's live **Machine Details** page on the Dashboard.

## 7. Exports

| Export | Contents |
|---|---|
| **Excel** | A *Summary* sheet (filters and KPIs) plus *By Period*, *By Machine*, *By Shift* and *Details* (period × machine) sheets; the Run Time report also has a *Downtime Reasons* sheet. |
| **PDF** | A landscape report with the filters, KPIs and the main tables, with page numbers. |

## 8. Common questions

| Question | Answer |
|---|---|
| The page is empty. | Click **View** – reports load only after View. |
| The numbers didn't change after production was entered. | Click **View** again – it always fetches the latest figures. |
| Production Efficiency shows `—`. | The machine has no **Production Rate** in Masters → Machines. |
| Achievement is above 100%. | More was produced than planned in that period – this is real data, not an error. |
| Excel/PDF buttons are greyed out. | Click **View** first. |
| I can't see Reports in the sidebar. | Your role does not have *report.view* – ask an administrator. |

## 9. Dependencies

- **Machine Planning / Operator app** – planned lines, produced sheets/slits and job start/stop times.
- **Downtime** (operator app) and **Configuration → Downtime Reasons** – downtime and setup.
- **Configuration → Shifts** – the shift windows used for available time.
- **Masters → Machines** – Production Rate (for efficiency).

---

# Coil Consumption & Tracking

## 1. Purpose

The Coil Consumption module tracks every **raw-material coil**: how much it weighed when it arrived, how much production has used, how much is left, and **which finished goods were made from it**.

- Operators do **not** use a separate screen – coils are captured automatically from the **Coil Info** they already enter in the operator app.
- Stock is deducted **automatically, live**, as production is recorded.
- Planners and managers monitor everything in the **Coil Consumption** report in the office application.

All weights are in **kg**.

## 2. How coil stock is built (automatic)

| Event | What the system does |
|---|---|
| Operator saves **Coil Info** with a Coil No that is **new** | A coil record is created. The **Coil Wt** entered becomes its **Opening Stock**. |
| Operator saves Coil Info with a Coil No that **already exists** | The line is linked to the **existing** coil – no duplicate is created. The coil keeps its stock record; a different Coil Wt typed on this line is kept on the line only, for reference. |
| The line **produces** (operator saves Produced Sheets / Slits, or a machine reading arrives) | The line's **produced weight** is deducted from its coil straight away – whether the line is Running, Stopped or Completed. Several lines can share one coil; each one's weight is deducted. |
| Produced quantity is **corrected** | Only the difference is booked (more → extra consumption, less → stock returned). |
| Production is **reset** | Everything the line consumed is returned to the coil. |
| The coil on a line is **changed** | Consumption is returned to the old coil and taken from the new one. |
| A line needs more than the coil has left | Production is **never blocked**. The coil stops at 0 kg, the extra weight is recorded as a **shortage**, and the coil is flagged **Over-consumed** so someone can check it (usually a mistyped Coil Wt). |
| Someone adds stock (see 5.3) | **Additional Stock** is added to the coil with a reason. |

Coil numbers are matched without regard to case or spaces at the ends (`vis-3759 ` = `VIS-3759`). Every change is written to the coil's **stock ledger**; history is never overwritten.

**Stock formulas**

- **Closing / Remaining** = Opening + Additional – Consumed
- **Utilization %** = Consumed ÷ (Opening + Additional) × 100

## 3. How to access

Sidebar → **ANALYTICS → Coil Consumption**.

| Action | Permission |
|---|---|
| View the report, drill-down and exports | coil.view |
| Add stock to a coil | coil.manage |

By default only **Administrator** and **Super Administrator** have them; an administrator can give them to other roles (e.g. planning engineers) in **Users → Roles & Permissions**.

## 4. Coil-wise consumption report

![Coil Consumption](images/coil-consumption.png)

### 4.1 Filters

| # | Control | Description |
|---|---|---|
| 1 | **Filters** header | Shows how many filters are set (e.g. *2 active*). |
| 2 | **Reset** | Clears all filters back to *Last 30 days*. |
| – | **Date range**, **From**, **To** | *Last 7 days*, *Last 30 days* (default), *This month*, *Last month*, *All dates* or *Custom*. A coil is included if it was **received** in the range **or** had consumption booked in it. |
| – | **Coil No** | Part of a coil number. Press **Enter** to run. |
| – | **Grade** | One material grade, or *All grades*. |
| – | **Production Order** | Part of an order number (line order no or main ORD-… number). Press **Enter** to run. |
| – | **Machine** / **Shift** | One or more – shows coils used on those machines / shifts. |
| 3 | **View** | Loads the report. **Nothing loads until you click View**; clicking it again always fetches the latest figures. A highlight and the note *Filters changed – click View to update the report* appear when filters were changed. |
| 4 | **Excel** / **PDF** | Downloads the coil list for the viewed filters (with overall totals). |

### 4.2 Coil table

The table has a fixed height: the header stays visible while rows scroll, and the pager stays at the bottom (25 coils per page by default; 10, 50 or 100 available).

| Column | Meaning |
|---|---|
| **Coil No** | Coil number, with coil size and division underneath. |
| **Grade** | Material grade. |
| **Opening (kg)** | Opening stock (first Coil Wt), with *+n added* when additional stock was booked. |
| **Consumed (kg)** | Weight deducted by production. *+n short* (red) shows weight produced beyond the available stock. |
| **Remaining (kg)** | Opening + Additional – Consumed. |
| **Utilization** | Consumed ÷ (Opening + Additional), with a bar. |
| **Orders** | Number of production orders that consumed this coil. |
| **Status** | See below. |
| **Received** | Date the coil was first entered. |

- Marker 5: **Search** (coil, grade, status) filters the loaded list instantly.
- Click any **column header** to sort; click again to reverse.
- **Click a row** to open the coil's traceability (section 5).

### 4.3 Status

| Status | Meaning |
|---|---|
| **Unused** | Coil recorded, nothing consumed yet. |
| **In Use** | Partly consumed, stock remaining. |
| **Exhausted** | All stock consumed. |
| **Over-consumed** (red) | Production recorded more weight than the coil had – check the Coil Wt entered or add the missing stock. |

## 5. Coil traceability (drill-down)

![Coil traceability](images/coil-trace.png)

Opened by clicking a coil. The header shows coil no, status, grade, size, division and received date.

| # | Element | Description |
|---|---|---|
| 1 | **Add stock** | Add additional stock (permission *coil.manage*). |
| 2 | **Summary** | Opening, Additional, Consumed, Remaining, Utilization and Shortage (kg). |
| 3 | **FG traceability** tab | Which finished goods were made from this coil. |
| 4 | **Stock ledger** tab | Every stock movement of the coil. |

### 5.1 FG traceability

| Column | Meaning |
|---|---|
| **FG Item** | Item code and item name. |
| **Production Order** | The line's order no, with the main order no (ORD-…) and lot no. |
| **Customer** | Customer of the line. |
| **Machine** | Machine that produced it. |
| **Production Date / Shift** | When it was produced, and the line's status (Running / Stopped / Completed). |
| **Produced (Nos)** | Sheets / slits produced. |
| **Produced Weight (kg)** | Produced weight. |
| **Consumed (kg)** | Weight taken from this coil (with *short* when beyond stock). |
| **Coil Remaining After (kg)** | Coil balance after this line's latest consumption. |
| **FG Stock** | *n kg in FG* once the lot was released to FG stock by Quality, otherwise *Not released*. |

### 5.2 Stock ledger

![Coil stock ledger and Add stock](images/coil-ledger.png)

| Column | Meaning |
|---|---|
| **Date** | When the movement was booked. |
| **Type** | **Opening**, **Additional**, **Consumption** or **Reversal** (stock returned). |
| **Order / Item** | The line that caused it. |
| **Stock Change (kg)** | – consumed / + returned or added. |
| **Shortage (kg)** | Weight beyond available stock. |
| **Balance (kg)** | Coil balance after the movement. |
| **Remarks** | e.g. *Opening stock (first Coil Wt entered)*, *produced qty saved (+… kg) · completed*, *in production*, *produced weight corrected*, *production reset*. |
| **By** | User, or *System* for automatic machine readings. |

Machine readings during a run are combined into one *in production* entry per line (instead of one row per reading); every operator save gets its own entry.

### 5.3 Add stock – step by step

1. Open the coil and click **Add stock**.
2. Enter **Weight (kg)** (must be greater than 0) and a **Reason** (required).
3. Click **Add stock**.

**Result:** Additional and Remaining increase, utilization is recalculated, and an **Additional** entry appears in the stock ledger. Messages: *Additional weight must be greater than zero*, *A reason is required to add stock*.

## 6. Common questions

| Question | Answer |
|---|---|
| The report doesn't show the latest consumption. | Click **View** again – it always reloads. |
| A coil shows **Over-consumed**. | More weight was produced from it than its opening stock. Check the Coil Wt the operator entered; if more material was really used, book it with **Add stock**. |
| A running line shows consumption already. | Correct – consumption is live, not only at completion. |
| The same coil number appears with different weights on two lines. | The coil keeps its first (opening) weight; the second weight is stored only on that line. |
| I can't see Coil Consumption in the sidebar. | Your role needs *coil.view*. |
| Consumed is 0 for a coil used before this module was installed. | Ask IT to run the one-time coil stock load (`buildCoilStock.js`), which books existing lines. |

## 7. Dependencies

- **Operator app → Coil Info** – coil number, grade, size and weight.
- **Operator app / machine readings** – produced sheets / slits.
- **Items** dimensions and **Machine Type** – for produced weight.
- **Quality → Release to FG Stock** – the *FG Stock* column.

---

# Masters

## 1. Purpose

Masters hold the **reference data** that every other module relies on: customers, items, machines, which items each customer buys, inspection plans and quality report layouts. Imports, planning, quality and inventory all check against these lists – for example, a production plan row is rejected if its customer or item is not registered here.

## 2. How to access

Sidebar → **ADMINISTRATION → Masters**. Tabs: **Customers**, **Items**, **Machines**, **Customer-Item Mapping**, **Inspection Plans**, **Report Templates**. You only see the tabs your role allows.

| Tab | View permission | Change permission |
|---|---|---|
| Customers, Items, Customer-Item Mapping | master_data.view | master_data.manage |
| Machines | machine.view | machine.manage |
| Inspection Plans, Report Templates | quality.view | quality.manage |

> The **Masters** sidebar item itself needs *master_data.view*.

Common behaviour on every tab: a **Search** box, a **New …** button (top-right), and row icons **Edit** ✏, **Deactivate** ⊘ / **Activate**. Deactivated records stay in history but are no longer offered for selection.

---

## 3. Customers

![Customers](images/masters-customers.png)

| Field | Required | Rules |
|---|---|---|
| **Customer Code** | Yes | Uppercase letters, numbers, underscores or hyphens (e.g. `CUST001`). **Cannot be changed** once created. Must be unique. |
| **Customer Name** | Yes | Must match the name used in production plans exactly – imports look customers up by name. |
| **Contact Person**, **Phone**, **Email**, **Address** | No | Contact details. |

**Columns:** Customer Code, Customer Name, Contact, Phone, Email, Status.

**Create:** click **New Customer**, fill in the form, click **Create Customer**. **Edit:** ✏ icon. **Deactivate/Activate:** ⊘ icon → confirm.

Error: *Customer code "…" already exists*.

---

## 4. Items

![Items](images/masters-items.png)

| Field | Required | Rules |
|---|---|---|
| **Item Code** | Yes | Cannot be changed once created. Must match the ITEM used in plans. |
| **Item Name** | Yes | Description. |
| **UOM** | – | Unit of measure. |
| **Thick / Width / Length** | No | *Optional – leave blank if this item has no size variant; blank Length = coil.* Dimensions cannot be changed once created. |

The same item code may exist with different sizes. **Columns:** Item Code, Thick, Width, Length, Item Name, UOM, Status.

**Create:** **New Item** → fill → **Create Item**. Error if the same code + size already exists.

---

## 5. Machines

![Machines](images/masters-machines.png)

| Field | Required | Meaning |
|---|---|---|
| **Machine Code** | Yes | Unique code used in production plans (e.g. `CTL-2 (Rottary)`). Must match the plan's MACHINE NAME exactly. |
| **Machine Name** | Yes | Descriptive name. |
| **Machine Type** | – | Free text. Type **Slitting** for slitting machines – this switches the produced-weight formula to the slitting formula. |
| **Device ID / Slave ID** | – | Identify the machine's automatic production-data device (MQTT / JSON data). |
| **Production Rate (units/hr)** | – | Ideal rate – used for the **Performance** factor of OEE. |
| **Capacity/Day** | – | Daily capacity (shown in the operator app). |

**Columns:** Machine Code, Machine Name, Type, Production Rate/hr, Capacity/Day, **Status** (a dropdown you can change directly in the row: Available, Running, Maintenance, Breakdown, Inactive).

**Actions:** **New Machine**; ✏ Edit; 🗑 **Delete Machine** – *"It will no longer appear anywhere machines are selected, but existing planning history is kept."*

Error: *Machine code "…" already exists*.

---

## 6. Customer-Item Mapping

![Customer-item mapping](images/masters-customer-item-mapping.png)

Records which items each customer buys. It is used when building **Customer + Item** inspection plans (only mapped items are offered).

1. Choose a **Customer** at the top (*Select a customer above to view and manage their mapped items.*).
2. The table shows the mapped **Item**, **Item Name**, **UOM**.
3. Click **Manage Mapped Items**, search (*by item code or name*) and tick/untick **Items**, then save.
4. Remove a single mapping with the **Remove** icon.

---

## 7. Inspection Plans

![Inspection plans](images/masters-inspection-plans.png)

An inspection plan is the list of parameters the inspector measures. When an inspection starts, the system picks the plan in this order:

1. **Customer + Item** – used only for this item when produced for this customer.
2. **Item only** – used for this item for any customer.
3. **General (common)** – for any customer and item without a more specific plan.

**Columns:** Plan Name, Applies To (Customer + Item / Item only / General), Customer, Item Code, Sample Size, Parameters, Status.

### Create / edit a plan

![Inspection plan builder](images/inspection-plan-builder.png)

1. Click **New Inspection Plan** (needs *quality.manage*).
2. Header: **Plan Name**, **Applies to** (Customer + Item / Item only / General), **Customer** (pick a customer first for Customer + Item), **Item** (for Customer + Item only the customer's mapped items are offered), **Sample Size** (the number of pieces checked – this is the quantity limit for an FPI decision).
3. Add parameters: **Parameter Name**, **Category** (Dimension, Weight, Surface Finish, Visual Inspection, Hardness, Color, Thread Check, Functional Test, Custom), **Specification**, **Tolerance** (e.g. `±0.05`), **Unit** (e.g. `mm`), **Mandatory**.
4. Save.

Changes to a plan apply to inspections started afterwards. An inspection already in progress can pull in a newly created plan with **Load Parameters** (see [Quality](modules/quality.md#43-inspection-parameters)).

---

## 8. Report Templates

![Report templates](images/masters-report-templates.png)

Report templates control the **layout of the downloaded Quality Inspection Report PDF**. Each machine can have its own template; machines without one use the **Default (all machines)** template.

**Columns:** Template Name, Machine, Report Type (First Piece / Last Piece Inspection Report), Status. Actions: ✏ Edit, **Preview PDF**, **Delete Report Template** (*the default template cannot be deleted*).

### Create / edit a template (needs *quality.manage*)

1. Click **New Report Template**.
2. **Template Name**; **Applies To** – *Default (every machine without their own)* or *One specific machine* (then pick the **Machine**); **Report Type** – *First Piece Inspection Report* or *Last Piece Inspection Report* (cannot be changed after creation); **Page Orientation** – Portrait or Landscape (*Landscape gives wide grouped tables more room*).
3. Letterhead: **Company Name**, **Tagline**, **Report Title** (e.g. *QUALITY INSPECTION REPORT*), **Certification Line**.
4. Add sections (**Section Title**, **Section Type**): Field Grid (label/value pairs), Highlight Value (single callout), Grouped Table (Sr. No. × unit × metrics), Grouped Value Grid, Grouped Sub-point Grid, Grouped OK/NG Checks, Other Parameters Table, Visual Checks Table, Slit-wise Width & Weight Table, Remarks / Notes Block. Each section type has its own settings (fields, labels, units, columns, Sr. No. rows, optional total row label).
5. Use **Preview PDF** to check the result, then save.

---

## 9. Dependencies

| Master | Used by |
|---|---|
| Customers, Items, Machines | Production plan import validation; planning; quality; inventory |
| Machine Type / Production Rate | Produced-weight formula; OEE Performance |
| Customer-Item Mapping | Customer + Item inspection plans |
| Inspection Plans | Parameters pre-filled on inspection reports |
| Report Templates | PDF of inspection reports |

---

# Configuration

## 1. Purpose

Configuration holds the **shared set-up** used by Machine Planning, the operator app, Quality and FG Stock: shift timings, downtime reasons, machine checklists, the defect catalog, warehouses and locations, and (for Super Administrators) the source of live production data.

## 2. How to access

Sidebar → **ADMINISTRATION → Configuration**. Tabs: **Shifts**, **Downtime Reasons**, **Checklist Templates**, **Defect Catalog**, **Warehouses**, **System**. You only see the tabs your role allows.

| Tab | Permission to view |
|---|---|
| Shifts | shift.view (changes: shift.manage) |
| Downtime Reasons | downtime.view (changes: downtime.manage) |
| Checklist Templates | checklist.view (changes: checklist.manage) |
| Defect Catalog | quality.view (changes: quality.manage) |
| Warehouses | inventory.view (changes: inventory.manage) |
| System | **Super Administrator only** (system_settings.view / manage) |

> The **Configuration** sidebar item itself needs *downtime.view*.

Every list tab has **New …**, ✏ **Edit** and ⊘ **Deactivate / Activate**. Deactivated entries stay in history but are no longer offered for selection.

---

## 3. Shifts

![Shifts](images/config-shifts.png)

*Shift codes and timings used across Machine Planning, the operator app, and OEE reporting.*

| Field | Required | Meaning |
|---|---|---|
| **Shift Name** | Yes | e.g. *Shift A*. |
| **Start Time** / **End Time** | Yes | Shift timing. |
| **Overnight** | – | Tick when the shift ends after midnight (e.g. 20:00–04:00). |
| **Description** | – | *Type Day or Night here to have Production Order imports auto-match this shift to the file's Day/Night Shift sections.* |

**Columns:** Shift Name, Start, End, Description, Status. **New Shift** → **Create Shift**.

> Shift times drive the dashboard's "current shift", planned production time (OEE Availability) and the operator app's *LIVE · Shift* line. Change them carefully.

---

## 4. Downtime Reasons

![Downtime reasons](images/config-downtime-reasons.png)

*Reasons operators can select when logging machine downtime.* One field: **Reason** (e.g. *Machine Breakdown*, *Material Shortage*, *Changeover / Setup*).

**New Downtime Reason** → enter **Reason** → save. Deactivated reasons disappear from the operator's list.

> *Changeover / Setup* is treated as planned set-up time (not a failure) in reliability figures.

---

## 5. Checklist Templates

![Checklist templates](images/config-checklist-templates.png)

*Inspection/maintenance checklists, assignable to one or more machines.*

**Columns:** Title, Department, Frequency, Questions, Machines Assigned, Status. Row icons: ✏ Edit, 👥 **Assign Machines**, ⊘ Deactivate.

### Create a checklist template

![Checklist template builder](images/checklist-template-builder.png)

1. Click **New Checklist Template** (needs *checklist.manage*).
2. Header: **Title**, **Department**, **Frequency** (**Daily**, **Weekly**, **Monthly**).
3. Add questions. For each: **Question**, **Response Type** – *Yes / No*, *OK / Not OK*, *Pass / Fail*, *Numeric Value*, *Text*, *Checkbox*, *Dropdown* (enter **Dropdown Options (comma separated)**) – and **Mandatory**.
4. Save.
5. On the list, click **Assign Machines** and tick the machines that must use this checklist.

Operators then fill it in from **Checklist** in the [Operator app](modules/operator-app.md#7-checklist). A checklist can be submitted once per machine per period (day/week/month).

---

## 6. Defect Catalog

![Defect catalog](images/config-defect-catalog.png)

*Standard defect codes inspectors select when logging rejected quantity.*

| Field | Required | Meaning |
|---|---|---|
| **Defect Code** | Yes | Short code. |
| **Defect Name** | Yes | e.g. *Camber*, *Rust / Oxidation*. |
| **Category** | Yes | **Critical**, **Major** or **Minor**. |
| **Description** | – | Explanation. |

Used by the **Defects** window of an inspection report and by **Observations**.

---

## 7. Warehouses

![Warehouses](images/config-warehouses.png)

*Where Finished Goods stock physically lives - referenced by every stock movement.*

- **Warehouses:** **Warehouse Code** (cannot be changed once created) and **Warehouse Name**. **New Warehouse**.
- **Locations:** inside a warehouse – **Warehouse**, **Location Code** (e.g. `RACK-A-01`), **Location Name** (e.g. *Rack A, Bin 01*). **New Location**.

Release to Inventory posts into the Finished Goods warehouse's default location. If no active location exists, releases fail with *No active warehouse location is configured for Finished Goods receipts* – keep at least one active.

---

## 8. System

![System – password check](images/config-system.png)

Only a **Super Administrator** can open this tab. Because it controls how live production data reaches the system, you must **re-enter your password** and click **Unlock** first.

After unlocking, choose the **production data source**:

| Source | Description | Details shown |
|---|---|---|
| **MQTT** | *Subscribes to the broker and receives readings as they're published.* | Status (Connected / Connecting… / Stopped), **Broker**, **Topic** |
| **JSON Data** | *Polls the raw_data table for unprocessed records.* | Status (Running / Starting… / Stopped), **Unprocessed** records, **Batch size**, **Idle delay** |

Click the source you want and confirm **Switch**:

- Switching to JSON Data *disconnects MQTT immediately and starts polling raw_data instead. No further MQTT messages will be processed until you switch back.*
- Switching to MQTT *stops polling raw_data immediately and connects to MQTT instead. Any unprocessed raw_data records stay queued until JSON Data is selected again.*

Broker address, topic and polling settings are set by IT in the server configuration, not on this screen.

---

## 9. Dependencies

| Setting | Affects |
|---|---|
| Shifts | Import shift matching, Machine Planning, operator app, dashboard/OEE |
| Downtime Reasons | Operator downtime, dashboard, reliability |
| Checklist Templates | Operator checklists |
| Defect Catalog | Inspection defects, observations |
| Warehouses | Release to Inventory and all stock movements |
| System | Automatic produced-quantity readings |

---

# Users and Roles & Permissions

## 1. Purpose

Administrators create the accounts people use to sign in, assign each account a **role**, and decide **what each role can do** through permissions. A permission change applies immediately to everyone with that role.

## 2. How to access

- **Users:** Sidebar → **ADMINISTRATION → Users** (permission *user.manage*).
- **Roles & Permissions:** the **Roles & Permissions** button on the Users page (permission *role.manage*).

---

## 3. Users

![Users](images/users.png)

*Manage application accounts, roles, and access.*

**Filters:** **Search** (name or email) and **Status** (All Statuses / Active / Inactive / Locked).

**Columns:** Name (with email), Role, Status, Last Login, actions.

### 3.1 Create a user

1. Click **New User**.
2. Fill in:

| Field | Required | Rules |
|---|---|---|
| **Full Name** | Yes | |
| **Email** | Yes | Used to sign in. Must be unique. **Cannot be changed** once the account is created. |
| **Password** | Yes (new user) | Minimum 8 characters. |
| **Role** | Yes | Any active role except Super Administrator. |

3. Click **Create User**. Give the person their email and initial password; they can change it later with **Forgot Password?**.

### 3.2 Edit, deactivate, reset password

| Action | How | Notes |
|---|---|---|
| **Edit** | ✏ icon | Change name or role (not email). |
| **Deactivate / Activate** | ⊘ / ✓ icon → confirm | A deactivated user *will no longer be able to sign in until reactivated*. You cannot deactivate your own account. |
| **Send Password Reset Link** | lock-reset icon → **Reset Password** dialog → **Send Link** | Emails the user a one-time link valid for 30 minutes. |

Errors: *A user with email "…" already exists*, *The Super Administrator role cannot be assigned here.*, *You cannot deactivate your own account*.

---

## 4. Roles & Permissions

![Roles & Permissions](images/roles.png)

*Define what each role can access - changes apply to everyone with that role automatically.*

**Columns:** Role (name and code), Description, Permissions (*n assigned*), Users (how many accounts use it), Status. Row icons: ✏ Edit, **Manage Permissions**, ⊘ Deactivate.

### 4.1 Create a role

1. Click **New Role**.
2. **Role Code** – uppercase letters, numbers and underscores only (e.g. `QUALITY_LEAD`); cannot be changed later. **Role Name**, **Description**.
3. Click **Create Role**.
4. Click **Manage Permissions** on the new role, tick the permissions it needs, and save.

### 4.2 Change a role's permissions

1. Click **Manage Permissions** on the role.
2. Tick or untick permissions (grouped by module; the *inventory* permissions are grouped under **FG Stock**, and each shows a short description).

![Role permissions](images/roles-permissions.png)
3. Save. Users with that role get the change automatically (the next time their session refreshes).

### 4.3 Protected roles

- **Administrator** (and **Super Administrator**) cannot be deactivated, and their permissions cannot be changed.
- A deactivated role is no longer selectable when creating or editing a user.

See [Roles & Permissions](user-roles/roles-and-permissions.md) for what every permission allows.

---

# Dashboard & Reports

This guide explains how to **read** the numbers shown by the application and lists **every report or export** that is available.

## 1. Dashboard metrics

See also the screen guide: [Dashboard](modules/dashboard.md).

### Machine status

| Status | How it is decided |
|---|---|
| **Running** | A job on the machine has its timer running (Start/Resume pressed in the operator app) and there is no active downtime. |
| **Idle** | The machine is available, but no job is running and there is no downtime. |
| **Down** | An operator has started a downtime that has not ended yet. |
| **Maintenance / Breakdown / Offline** | The machine's status was set in Masters → Machines. |

### Time measures

| Measure | Meaning |
|---|---|
| **Runtime / Run Hours** | Time jobs were actually running (between Start/Resume and Stop/Completion). |
| **Downtime** | Time between Start Downtime and End Downtime. |
| **Setup** | Downtime logged with the *Changeover / Setup* reason (planned changeover). |
| **Idle** | Time in the shift with nothing running and no downtime. |
| **Elapsed** | Time since the start of the shift (or the day). |

### OEE (Overall Equipment Effectiveness)

**OEE = Availability × Performance × Quality**, for the shift in progress.

| Factor | Formula | Example reading |
|---|---|---|
| **Availability** | Running time ÷ planned production time of the shift | 100% = it ran the whole time it was planned to. |
| **Performance** | Actual production rate ÷ the machine's ideal **Production Rate** (Masters → Machines), capped at 100% | 3% = it produced far fewer pieces per hour than its ideal rate. |
| **Quality** | Accepted quantity ÷ (accepted + rejected) from this shift's inspections; 100% if nothing inspected yet | 100% = no rejections. |

**Interpreting OEE:** a low OEE tells you *which* factor to look at. Low Availability → too much downtime/idle; low Performance → slow running or an unrealistic ideal rate in the Machine master; low Quality → rejections.

Percentages for Availability, Performance, OEE, utilization and efficiency are capped at 100%. The *+X% vs target* indicator is not capped (it can show over-production).

### Production vs target

- **Target** = the planned quantity (kg) of the lines scheduled on that machine for the current shift.
- **Produced** = produced weight (kg), calculated from the produced sheets/slits.
- `—` means there is no target (nothing scheduled in this shift).

### Reliability

| Measure | Meaning |
|---|---|
| **Machine Utilization** | Running time ÷ elapsed time today. |
| **MTBF** (Mean Time Between Failures) | Average running time between unplanned downtime events, over the last 14 days. Higher is better. |
| **MTTR** (Mean Time To Repair) | Average duration of an unplanned downtime event, with the number of failures. Lower is better. |

*Changeover / Setup* downtime is **not** counted as a failure.

### How produced weight is calculated

The system never asks you to type the weight. It calculates it from what is recorded:

| Machine type | Formula |
|---|---|
| Cut-to-length and all other machines (sheets) | **Thickness (mm) × Width (mm) × Length (mm) × 0.00000785 × Produced Sheets** = kg |
| **Slitting** machines (Machine Type = *Slitting*) | **(Coil Wt ÷ Input Width) × Output Width × Produced Slits** = kg. Input Width comes from the Coil Info's **Coil Size**; Output Width is the line's **Width**. |

If something needed is missing (dimensions, or Coil Info on a slitting line) the weight shows `—` – the system never guesses. A line is completed automatically when its produced weight reaches the planned quantity.

---

## 2. Available reports and exports

| Report / export | Where | Format | How to generate |
|---|---|---|---|
| **Quality Inspection Report** | Quality → open an inspection → **PDF** | PDF | Click **PDF** in the report header. Layout from the machine's Report Template. |
| **Quality Inspection Report (data)** | Quality → open an inspection → **Excel** | Excel | Click **Excel** in the report header. |
| **Report template preview** | Masters → Report Templates → **Preview PDF** | PDF | Shows how a template will look. |
| **FG Stock Ledger** | FG Stock → Ledger → **Export to Excel** | Excel | Enter Item Code (and optional size, batch, dates), then export. Includes In/Out/Balance (kg) and Sheets/Slits. |
| **Import Error Report** | Production Plans → Upload → Validation Summary → **Download Error Report** | Excel | Lists every invalid row with column and error. |
| **Production plan template** | Production Plans → Upload → **Download Template** | Excel | Blank workbook in the expected layout. |
| **Production Report** | Reports → Production Report → **View** → **Excel** / **PDF** | Screen, Excel, PDF | Planned vs produced, achievement, shortfall, efficiency – shift-wise, daily or weekly; machine drill-down. See [Reports](modules/reports.md). |
| **Machine Run Time & Downtime** | Reports → Machine Run Time & Downtime → **View** → **Excel** / **PDF** | Screen, Excel, PDF | Run, idle, downtime, setup, utilization, downtime reasons; machine drill-down. |
| **Coil Consumption & Tracking** | Coil Consumption → **View** → **Excel** / **PDF** | Screen, Excel, PDF | Coil-wise opening, consumed, remaining, utilization, status; per-coil FG traceability and stock ledger. See [Coil Consumption](modules/coil-consumption.md). |
| **Machine analytics** | Dashboard → click a machine | On screen | Production and downtime trends (Today / Weekly / Monthly), shift performance, reliability. |
| **Shift activity** | Operator app → Operator Log | On screen | Produced vs target and downtime events per machine, date and shift. |

### Report filters

| Screen | Filters |
|---|---|
| Production Orders | Order No search, Status, From/To date |
| Machine Planning | Date, Machine, Shift, text search |
| Quality → All Inspections | Stage, Status, Released, From/To date, Item code, Customer |
| Quality → Observations | Status, Severity, Item Code |
| FG Stock → Ledger | Item Code (required), Thick/Width/Length, Batch/Lot, From/To |
| FG Stock → Transactions | Type, Item Code, From/To |
| FG Stock → Holds | Status |
| Reports | Range / From–To, Shift-wise / Daily / Weekly, Machines, Shifts (**View** to apply) |
| Coil Consumption | Date range, Coil No, Grade, Production Order, Machines, Shifts (**View** to apply); search and column sorting on the table |

> For management reporting use the **Reports** menu (see [Reports](modules/reports.md)) and **Coil Consumption** (see [Coil Consumption](modules/coil-consumption.md)).

---

# End-to-End Business Workflows

This guide follows real business processes across modules. Each step names **who** does it, **where**, and **what happens next**.

## Which workflows exist in this application

The application was checked for the workflows commonly found in ERP/MES systems:

| Workflow | Present? | Where |
|---|---|---|
| Order Management (import of production orders) | ✅ Yes | Production Plans |
| Planning (machine / date / shift schedule) | ✅ Yes – scheduling happens at import; viewing in Machine Planning | Production Plans, Machine Planning |
| Production Management (start/stop, produced qty, completion) | ✅ Yes | Operator app |
| Machine Monitoring (live status, OEE, downtime) | ✅ Yes | Dashboard, Operator app |
| Quality Inspection (FPI, LPI, decisions, CAPA, observations) | ✅ Yes | Quality |
| Inventory Management (finished goods) | ✅ Yes | FG Stock |
| Dispatch Management | ✅ Basic – stock dispatch with reference number | FG Stock → Dispatch |
| Machine Checklists | ✅ Yes | Configuration, Operator app |
| Reports and Analytics | ✅ **Reports** module (Production Report, Machine Run Time & Downtime), Dashboard analytics, inspection PDF/Excel, ledger Excel, import error report | [Reports](modules/reports.md), [Dashboard & Reports](reports/dashboard-and-reports.md) |
| BOM Management | ❌ Not available | – |
| Material Requirements Planning (MRP) | ❌ Not available | – |
| Job Card Generation | ❌ Not available as a separate document (the operator app's job list serves this purpose) | – |
| Raw-material (coil) stock, consumption & FG traceability | ✅ Yes – built automatically from Coil Info; live consumption | [Coil Consumption](modules/coil-consumption.md) |
| Manual re-assignment of lines to machines | ❌ No screen in this version | – |

---

## Workflow 1 – One-time set-up (before going live)

**Who:** Administrator (Super Administrator for step 9).

1. **Shifts** – Configuration → Shifts. Create each shift with timings; set **Description** to *Day* / *Night* for automatic import matching.
2. **Machines** – Masters → Machines. Codes must match the plan's MACHINE NAME exactly. Set **Machine Type** (*Slitting* for slitters), **Production Rate**, **Capacity/Day**, and Device/Slave IDs if machines send data automatically.
3. **Customers** – Masters → Customers (names must match the plan).
4. **Items** – Masters → Items (codes must match the plan; add sizes if needed).
5. **Customer-Item Mapping** – Masters → Customer-Item Mapping.
6. **Quality set-up** – Defect Catalog (Configuration), Inspection Plans and Report Templates (Masters).
7. **Downtime Reasons** and **Checklist Templates** (assign to machines) – Configuration.
8. **Warehouses & Locations** – Configuration → Warehouses (at least one active Finished Goods location).
9. **System data source** – Configuration → System (MQTT or JSON Data), if machines send production readings.
10. **Users and Roles** – create accounts and assign roles.
11. **Operator devices** – on each machine tablet, sign in to the operator app and set the machine via **Settings** (Administrator credentials).

---

## Workflow 2 – Order to Finished Goods (main flow)

```
Planner            Operator                 Quality Engineer          Store
───────            ────────                 ────────────────          ─────
Import plan  ──►   Coil Info, Start  ──►    FPI (first piece)
                   Produced qty …           …
                   Completed         ──►    LPI (last piece)
                                            Decision: Approve  ──►    Stock (kg)
                                            Release to Inventory      Dispatch / Transfer …
```

### Step 1 – Import the production order (Planner)

*Production Plans → Upload Order* ([details](modules/production-orders.md#5-upload-production-order))

1. Choose **Import from Excel** (select the workbook) or **Import from API** (pick the date, **Fetch Plan**).
2. Review the **Validation Summary**. Fix any invalid rows at the source (usually a missing customer/item/machine in the masters) and re-upload, or continue with the valid rows.
3. **Review & Schedule** → tick rows → **Schedule & Confirm** → choose **Schedule Date** (and **Shift**) → **Import & Schedule n Rows**.

**Result:** a Production Order `ORD-YYWW-NNNN` is created. Its lines appear on **Machine Planning**, on the **operator app** of each machine, and as **targets** on the Dashboard.

### Step 2 – Monitor the plan (Planner / Supervisor)

*Machine Planning* – choose date/machine/shift → **Load**. Lines not finished on their date are **Carried forward**.

### Step 3 – Produce (Operator)

*Operator app → Machine Planning* ([details](modules/operator-app.md#5-machine-planning-job-list))

1. **Coil Info → Add** – coil no (type, scan QR or **Get Coil Info**), grade, coil size, coil weight → **Save**. A new coil number creates a coil stock record (opening stock = Coil Wt); a known one is linked to its existing record.
2. **Start**. The Dashboard shows the machine as **Running**; the line appears in the Quality queue for **FPI**.
3. Record **Produced Sheets / Slits (Nos)** and save (or readings arrive automatically). Each save deducts the produced weight from the coil.
4. Use **Stop / Resume** for pauses; report stoppages with **Downtime** (see Workflow 3).
5. When the produced weight reaches the planned quantity (Produced Weight ≥ Qty), the line becomes **Completed**, its timer stops, and it moves to the Quality queue for **LPI**.
6. A wrong count can still be corrected on a completed line (until the lot is released to FG stock); the job returns to **Stopped** if the corrected weight is below Qty.

### Step 4 – First Piece Inspection (Quality Engineer)

*Quality → Inspection* ([details](modules/quality.md))

1. Find the lot (Needs = FPI) → Inspection Type **FPI** → **Start**.
2. Enter Actual Values and PASS/FAIL → **Save Parameters**.
3. **Approve** (or Reject / Rework / Hold) → quantities are limited to the plan's **sample size** → **Record Decision**.

> FPI is a set-up check. It does not release stock.

### Step 5 – Last Piece Inspection (Quality Engineer)

1. When the lot is completed, it shows with Needs = LPI → **Start**.
2. Measure, **Save Parameters**, add **Defects** / **Attachments** if needed.
3. **Approve** → set Qty Accepted / Rework / Rejected (total ≤ produced) → check the **Inventory Impact Preview** → optionally add CAPA → **Record Decision**.

### Step 6 – Release to inventory (Quality Engineer)

1. On the approved LPI report, click **Release to Inventory**.
2. The accepted quantity is converted to kg and received into the Finished Goods warehouse as a **Quality Acceptance** transaction under the lot's batch.
3. If the external system integration is enabled, the produced quantity is reported to it automatically.

### Step 7 – Store operations (Store / Inventory staff)

*FG Stock → Stock* ([details](modules/inventory.md))

- **Dispatch** to the customer with the invoice / dispatch order number.
- **Transfer** between locations, **Adjustment** for corrections, **Hold** / **Release** for blocked stock.
- Check movements in **Transactions** and the item **Ledger** (export to Excel when needed).

---

## Workflow 3 – Machine downtime

1. **Operator:** Home → **Downtime → Report Now** → choose **Reason** → **Start Downtime**.
2. **Everyone:** the Dashboard shows the machine as **Down** with the reason; the *Down Machines* count increases.
3. **Operator:** when fixed, open Downtime again → **End Downtime**.
4. **Supervisor/Manager:** review in the machine's **Machine Details** (Downtime Trends, Runtime Analytics, MTBF/MTTR) and in the **Operator Log**.

---

## Workflow 4 – Rework and re-inspection

1. **Quality Engineer** records the decision **Rework Required** (optionally with CAPA).
2. The lot re-appears in the Quality queue with status *Rework Required* and the button **Reopen & Inspect**.
3. After the physical rework, click **Reopen & Inspect** (or **Reopen for Re-Inspection** on the report). A new attempt starts.
4. Measure again and record a new decision.

**Hold:** decision *Hold* keeps the report editable; continue with **Resume** from the queue.

---

## Workflow 5 – Rejection with CAPA

1. On the report choose **Reject** → enter **Qty Rejected** and the required **Rejection Reason**; add **Defects**.
2. Click **+ Add CAPA** → **Corrective Action** (required), Preventive Action, **Owner**, **Due Date** → **Record Decision**.
3. The CAPA appears in **Quality → CAPA Tracker** (and in *Overdue* after its due date).
4. When the action is done: CAPA Tracker → **Close** → **Close CAPA**.

---

## Workflow 6 – Quality observation

1. **Quality Engineer:** Quality → Observation → **Raise Observation** (or from the Inspection queue with type *Observation*). Fill in machine, item, severity and details.
2. **Start Work** → (investigate) → **Mark Resolved** → **Close**. Record the **Corrective Action** on the way.

---

## Workflow 7 – Machine checklist

1. **Administrator:** Configuration → Checklist Templates → create the template (Daily/Weekly/Monthly) → **Assign Machines**.
2. **Operator:** Home → **Open Checklist** → choose Date/Machine → open the checklist → answer every mandatory question → **Submit Checklist**.
3. The submission is locked and marked **OK** or **Needs Attention**.

---

## Workflow 8 – Stock hold for a suspected issue

1. **Store / Quality:** FG Stock → Stock → **Hold** → item, size, batch, location, quantity, **Reason** → save. The quantity moves to *On Hold*.
2. After investigation: FG Stock → **Holds** → **Release** → Remarks → confirm. The quantity returns to Available.

---

## Workflow 9 – Coil consumption and traceability

*Operator app → Coil Info; office → Coil Consumption* ([details](modules/coil-consumption.md))

1. **Operator:** enters **Coil Info** on a job. A new Coil No creates a coil with its **Coil Wt** as opening stock; an existing Coil No re-uses the coil.
2. **Operator / machine:** as production is saved, the produced weight is deducted from the coil (one or many lines can share a coil). Corrections book the difference; a reset gives the weight back.
3. **Planner / manager:** opens **ANALYTICS → Coil Consumption**, sets filters and clicks **View** to see opening, consumed, remaining and utilization per coil.
4. Clicks a coil to see its **FG traceability** – the items, orders, customers, machines and shifts produced from it, and whether the lot reached FG stock – and its **stock ledger**.
5. **If a coil is Over-consumed:** check the Coil Wt entered on the shop floor; if material was really added, book it with **Add stock** (weight + reason).

## Workflow 10 – Production and machine performance review

*Office → Reports* ([details](modules/reports.md))

1. Open **ANALYTICS → Reports**, choose **Production Report**, a range and **Shift-wise / Daily / Weekly**, then **View**.
2. Read Target Achievement and Shortfall, and the highlight cards (trend, lowest machine, largest shortfall).
3. Click the weakest machine to drill down into its periods, downtime events and lines produced.
4. Switch to **Machine Run Time & Downtime** to see whether the shortfall came from downtime (which reasons), idle time or setup.
5. Export **Excel** or **PDF** for the production meeting.

---

## Module dependencies at a glance

| Module | Needs data from | Feeds data to |
|---|---|---|
| Production Orders | Machines, Customers, Items, Shifts | Machine Planning, Operator app, Dashboard |
| Operator app | Production Orders, Downtime Reasons, Checklist Templates, Coil Lookup API | Dashboard, Machine Planning, Quality queue |
| Quality | Operator app (start/complete), Inspection Plans, Defect Catalog, Report Templates | FG Stock (release), Dashboard (Quality factor) |
| FG Stock | Quality release, Warehouses, Items | Ledger, Transactions |
| Dashboard | Machines, Shifts, production, downtime, quality | – |
| Reports | Machine Planning (planned), Operator app (produced, run time), Downtime, Shifts, Machines | Excel / PDF |
| Coil Consumption | Operator app (Coil Info, produced qty), Items, Machines, Quality release | Excel / PDF, coil traceability |

---

# Roles & Permissions

Every user has exactly **one role**. A role is a named set of **permissions**. The sidebar, the tabs inside each module and the actions you can perform all depend on your role's permissions. Administrators manage roles in **Users → Roles & Permissions** (see [Users and Roles](modules/users-and-roles.md)).

> The tables below show the **standard roles as delivered**. Your administrator may have changed them or added new roles – the **Roles & Permissions** screen always shows the current settings.

## 1. Standard roles

| Role (code) | Intended for | Summary |
|---|---|---|
| **Super Administrator** (SUPER_ADMIN) | IT / system owner | Everything, plus **Configuration → System**. Cannot be assigned from the Users screen. |
| **Administrator** (ADMIN) | Application administrator | All modules and all actions except Configuration → System. Cannot be deactivated or edited. |
| **Production Planner** (PLANNER) | Planning team | Import and manage production orders, view planning, dashboard, machines, shifts, checklists, downtime. |
| **Production Supervisor** (SUPERVISOR) | Shift / production supervisors | View-only: dashboard, orders, planning, quality, inventory, machines, shifts, checklists, downtime. |
| **Machine Operator** (OPERATOR) | Machine operators | Operator app: run jobs, record production, log downtime, fill checklists. |
| **Quality Engineer** (QUALITY) | Quality team | Inspections, decisions, release to inventory, observations, CAPA, inspection plans/templates, stock movements. |
| **Viewer** (VIEWER) | Management / read-only users | View-only: dashboard, orders, planning, inventory, machines, checklists. |

## 2. Permission matrix (standard roles)

✅ = granted. Super Administrator has every permission Administrator has (plus the System-only restriction described below).

| Permission | What it allows | Admin | Planner | Supervisor | Operator | Quality | Viewer |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| dashboard.view | Dashboard & Machine Details | ✅ | ✅ | ✅ | | ✅ | ✅ |
| production_plan.view | Production Orders list & details | ✅ | ✅ | ✅ | | | ✅ |
| production_plan.import | Upload / import orders, template | ✅ | ✅ | | | | |
| production_plan.manage | Delete orders | ✅ | ✅ | | | | |
| planning.view | Machine Planning (office & operator app) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| planning.produce | Start/Stop/Resume/Reset, produced qty, coil info | ✅ | ✅ | | ✅ | | |
| planning.manual / planning.auto / planning.confirm | Reserved for planning functions (no screen uses them in this version) | ✅ | ✅ | | | | |
| machine.view | Machines tab | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| machine.manage | Create/edit/delete machines, change status | ✅ | | | | | |
| shift.view / shift.manage | View / change Shifts | ✅ / ✅ | ✅ / | ✅ / | | | |
| downtime.view | Downtime data, Configuration menu, Downtime Reasons tab | ✅ | ✅ | ✅ | ✅ | | |
| downtime.log | Start/End downtime (operator app) | ✅ | | | ✅ | | |
| downtime.manage | Edit downtime reasons | ✅ | | | | | |
| checklist.view | View checklists | ✅ | ✅ | ✅ | ✅ | | ✅ |
| checklist.log | Submit checklists (operator app) | ✅ | | | ✅ | | |
| checklist.manage | Create/edit/assign checklist templates | ✅ | | | | | |
| quality.view | Quality module, reports, PDF/Excel; Defect Catalog / Inspection Plans / Report Templates tabs | ✅ | | ✅ | | ✅ | |
| quality.inspect | Perform inspections, decisions, release, observations, CAPA | ✅ | | | | ✅ | |
| quality.manage | Create/edit inspection plans, report templates, defect catalog | ✅ | | | | ✅ | |
| inventory.view | FG Stock module (shown as **FG Stock** in Roles & Permissions), ledger export, Warehouses tab | ✅ | | ✅ | | ✅ | ✅ |
| inventory.manage | Dispatch, Transfer, Adjustment, Hold, Release Hold; warehouses | ✅ | | | | ✅ | |
| report.view | **Reports** – Production Report, Machine Run Time & Downtime, drill-down, Excel/PDF | ✅ | | | | | |
| coil.view | **Coil Consumption** report, coil traceability, Excel/PDF | ✅ | | | | | |
| coil.manage | **Add stock** to a coil | ✅ | | | | | |
| master_data.view / master_data.manage | Masters menu; Customers, Items, Customer-Item Mapping (view / change) | ✅ / ✅ | | | | | |
| user.manage | Users screen | ✅ | | | | | |
| role.manage | Roles & Permissions screen | ✅ | | | | | |
| audit.view | Audit information | ✅ | | | | | |
| system_settings.view / manage | Configuration → System (also requires the Super Administrator role) | ✅* | | | | | |

\* Administrator holds these permissions, but the System tab additionally requires the **Super Administrator** role.

## 3. Restricted actions

| Action | Restriction |
|---|---|
| Configuration → System | Super Administrator only, and the password must be re-entered. |
| Operator app → Settings (choose the device's machine) | Requires the email and password of an **Administrator** account at the device. |
| Assign the Super Administrator role | Not possible from the Users screen. |
| Deactivate / change Administrator or Super Administrator roles | Not allowed. |
| Deactivate your own user account | Not allowed. |
| Delete a production order | Only if no produced quantity has been recorded on any line. |
| Change a completed production line | The produced count can be corrected until the lot is released to FG stock; a completed line cannot be reset. |
| Release to inventory | Only an approved / approved-with-deviation / partially accepted **LPI**, once. |
| Edit an inspection | Only while *Under Inspection* or *Hold*. |

## 4. Approval responsibilities

| Approval | Who (standard roles) | Where |
|---|---|---|
| Accept / reject production quality (FPI, LPI) | Quality Engineer, Administrator | Quality → inspection report → Record Decision |
| Release accepted material to stock | Quality Engineer, Administrator | Inspection report → Release to Inventory |
| Close CAPA | Quality Engineer, Administrator | Quality → CAPA Tracker |
| Release stock holds | Quality Engineer, Administrator (inventory.manage) | FG Stock → Holds |
| Add additional coil stock | Administrator (coil.manage) | Coil Consumption → coil → Add stock |
| Checklist sign-off | Operator submits; supervisor name recorded on the checklist | Operator app → Checklist |

There is no separate multi-level approval workflow for production orders: an imported order is immediately scheduled.

## 5. Things to know about the standard roles

- **Quality Engineer** has quality permissions but not *master_data.view* or *downtime.view*, so the **Masters** and **Configuration** menu items are hidden for this role even though the Inspection Plans, Report Templates and Defect Catalog tabs belong to quality. An administrator can add those view permissions to the role if quality engineers should open those screens from the menu.
- **Machine Operator** has no *dashboard.view*: in the office application an operator lands on Machine Planning.
- **Production Supervisor** and **Viewer** can open screens but cannot change anything.
- **Reports** (*report.view*) and **Coil Consumption** (*coil.view*, *coil.manage*) are new: as delivered only Administrator and Super Administrator have them. Give them to planners, supervisors or managers in **Users → Roles & Permissions** as needed; users must sign out and back in to see the new menu items.

---

# Troubleshooting & FAQ

Answers below are based on how the application actually works. Error messages are quoted exactly as they appear on screen.

## Access and sign-in

**Why can't I see a module in the sidebar?**
The sidebar shows only modules your role has permission for. Ask an administrator to check your role in **Users → Roles & Permissions**. See [Roles & Permissions](user-roles/roles-and-permissions.md).

**I typed the address of a page directly and was sent back to another page.**
You don't have permission for that page; the application redirects you to the first page you are allowed to see.

**"Invalid email or password".**
Check the email and Caps Lock. If you forgot the password, click **Forgot Password?** on the login page.

**"This account is not active".**
Your account was deactivated or locked. Ask an administrator to activate it in **Users**.

**"Too many login attempts, please try again later".**
Too many sign-in attempts were made in a short time. Wait about 15 minutes.

**I didn't receive the password-reset email.**
Check spam. The link is valid for **30 minutes** and works once – request a new one if it expired. If your company has no email server configured, the dialog shows the reset link directly. An administrator can also send a link from **Users** (lock-reset icon).

**My role was changed but I still see the old menus.**
Changes reach your session when it next refreshes. Log out and log in again to see them immediately.

**Reports or Coil Consumption is missing for an administrator.**
These menus need the *report.view* / *coil.view* permissions, which are added to the database by an update (database migration). If even the Administrator doesn't see them, ask IT to run the pending database update (`npm run migrate`) and restart the server; then log out and log in again.

**Where did "Inventory" go?**
It was renamed **FG Stock** (sidebar group **QUALITY & FG STOCK**). The screens and permissions are the same.

## Production orders and import

**"Unknown machine code(s) …" – nothing was imported.**
A machine in the plan is not in **Masters → Machines**, or its code is spelled differently (spaces, hyphens, brackets). Add/correct the machine or the plan, then upload again.

**"Item … is not registered" / "Customer … is not registered".**
Create the item in **Masters → Items** or the customer in **Masters → Customers** (the name must match the plan exactly), then upload again. Only those rows are invalid – you can still import the valid rows.

**"Plan Qty in MT must be a positive number".**
The quantity cell is empty, zero, negative or text. Correct the source.

**"Size … can't be read as Thick x Width x Length".**
Write sizes as `2.00 x 1250 x 2500`, or `3.80 x 150 x C` for a coil/slit.

**The Import & Schedule button is disabled.**
Select at least one row, choose a **Schedule Date**, and – for an API import – a **Shift**.

**Rows were imported without a shift.**
Rows are matched to a shift by the Excel section title (*DAY SHIFT* / *NIGHT SHIFT*) and the shift's **Description** (*Day* / *Night*) in Configuration → Shifts. Rows that could not be matched use the Shift chosen in **Schedule & Confirm**; if you chose *None*, they stay unscheduled.

**"External Production Plan API is not configured. Use Excel upload instead."**
The API connection has not been set up on the server. Use Excel, or ask IT.

**I can't delete an order: "This order already has produced quantity logged against it and cannot be deleted."**
Production has been recorded on at least one line. Recorded production cannot be erased by deleting the order.

**An order shows "Completed" but production isn't finished.**
On the Production Orders list, *Completed* means every line has been **scheduled**. Check Machine Planning for production progress.

## Machine Planning

**A line is not appearing on Machine Planning.**
Check the **Date**, **Machine** and **Shift** and click **Load** (the dropdowns don't reload by themselves). Try *All machines / All shifts*. Unfinished lines from earlier dates show as **Carried forward**.

**Produced Weight shows "—".**
The item has no Thick/Width/Length, or (slitting machine) the operator hasn't entered Coil Info with **Coil Size** and **Coil Wt**.

**How do I move a line to another machine or date?**
There is no screen for re-assigning lines in this version. Correct the plan and import it again (delete the wrong order first if nothing has been produced on it).

## Operator app

**The Start button is disabled.**
Either Coil Info has not been entered (*Add Coil Info before starting production*), or another job is already running on this machine (*Another order is running on this machine*). Stop or complete the other job first.

**I can't type in Produced Sheets / Slits.**
The job hasn't been started and has no Coil Info (*Add Coil Info and press Start first*), or another job is running. A **completed** job can still be corrected – unless its lot was already released to FG stock (*This lot was already released to inventory (QIR-…) - Produced Qty can no longer be changed*).

**I entered a wrong count and the job became Completed.**
Type the correct count in the same field and click ✓ (*Save correction*). If the corrected weight is below Qty, the job returns to **Stopped**; press **Resume** to continue.

**The QR scanner says "Camera access requires a secure connection (HTTPS)".**
Browsers allow the live camera only on `https://` or `localhost` addresses. Until the operator app is served over HTTPS, on each tablet/PC with Chrome or Edge: open `chrome://flags/#unsafely-treat-insecure-origin-as-secure` (Edge: `edge://flags/…`), enter the operator address exactly as in the address bar without the path (e.g. `http://192.168.1.18:5180`), set it to **Enabled** and click **Relaunch**. Then allow camera access when asked. Alternatively type the Coil No, or use a USB/Bluetooth barcode scanner in the Coil No field.

**Home shows "BETWEEN SHIFTS · TODAY SO FAR".**
The current time is not inside any shift (e.g. Shift A ends 18:00, Shift B starts 20:00). The cards show today's totals until the next shift; OEE appears once a shift starts. If the gap is not intended, correct the times in **Configuration → Shifts**.

**The progress bar shows 99% but the job keeps running.**
The job completes only when Produced Weight ≥ Qty. Hover the bar to see how many kg are still to go – usually one or two more sheets.

**Get Coil Info fails.**
Messages such as *No coil info found for "…"*, *Coil lookup API timed out*, or *Coil lookup API is not configured* mean the external coil system couldn't help – type the Grade, Coil Size and Coil Wt manually. *Division is required to look up coil info* means the line has no division.

**The job didn't become Completed even though we finished.**
Completion is automatic only when the **produced weight reaches the planned Qty (kg)** – e.g. 597 sheets × 24.53 kg = 14,645 kg is still below a 14,680 kg Qty; it completes at 599 sheets. Check the produced count was saved (✓), and that the weight can be calculated (dimensions; Coil Info on slitting lines).

**Downtime: "This machine already has an active downtime - end it before starting another."**
Open Downtime and click **End Downtime** first.

**Downtime / Home says "Select a Machine in Settings first."**
The device has no machine set. An administrator must open **Settings** (with Administrator credentials) and select the machine.

**The Downtime Reason dropdown is empty.**
No active reasons exist. An administrator adds them in **Configuration → Downtime Reasons**.

**"No checklists are assigned to this machine yet."**
An administrator must assign a checklist template to this machine (Configuration → Checklist Templates → **Assign Machines**).

**"This checklist has already been submitted for this Machine and period."**
Each checklist can be submitted once per machine for its period (day/week/month). Open it to view the locked submission.

**The customer shows as "Triveni" on the operator screen.**
That is intended: for division **TRD** lines the operator app shows *Triveni* instead of the actual customer.

## Quality

**A lot is not in the Inspection queue.**
FPI appears only after production has **started**; LPI only after the line is **Completed**. A lot with an FPI/LPI already decided (other than Rework Required / Hold) is no longer pending. Use **All Inspections** to find existing reports.

**"This lot has not started production yet" / "This lot is not yet fully produced".**
Start production (FPI) or complete the line (LPI) in the operator app first.

**The parameters table is empty.**
No Inspection Plan matched this Customer + Item / Item / General. Create one in **Masters → Inspection Plans**, then use **Load Parameters**; or record the decision without parameters.

**I can't edit the inspection.**
Editing is allowed only while the report is *Under Inspection* or *Hold*. After a decision it is read-only. For *Rework Required*, use **Reopen for Re-Inspection**.

**"Quantity accepted + rework + rejected cannot exceed produced sheets / slits".**
Reduce the quantities. For an **FPI** the limit is the plan's **sample size**, not the whole lot.

**"Rejection reason is required when the decision is Rejected".**
Fill in **Rejection Reason**.

**I can't find the Release to Inventory button.**
It appears only on a **Last Piece** inspection whose decision is **Approved**, **Approved with Deviation** or **Partially Accepted**, and that hasn't been released yet.

**Release fails because the weight can't be calculated.**
The lot's dimensions or (slitting) Coil Info are missing, so the accepted kg can't be computed. Complete the data and try again.

**"No active warehouse location is configured for Finished Goods receipts".**
An administrator must create/activate a location in **Configuration → Warehouses**.

**The external Produced Qty update shows pending / failed.**
The stock release is already done and is not affected. The system retries automatically; you can also use **Retry**. If it keeps failing, contact IT.

## FG Stock (Inventory)

**"Insufficient available stock for …".**
You are moving or holding more than is available for that item, size, batch and location. Check the batch detail on the **Stock** tab (type the Item Code).

**My dispatch/transfer was refused with a permission error.**
Your role lacks *inventory.manage*.

**A released lot is not in stock.**
Check that you are searching the right item code and size. Look in **Transactions** for the *Quality Acceptance* with the inspection's QIR number.

**Why is stock in kg and not sheets?**
Stock is counted by weight. The sheets/slits count is kept for reference in the batch detail, transactions and ledger.

## Dashboard

**A machine shows Idle while it is working.**
Status follows the job timer. The operator must press **Start** (or **Resume**).

**OEE is very low although the machine ran all shift.**
Check the **Performance** factor – the machine's **Production Rate** in Masters → Machines may be set higher than realistic.

**OEE and Performance show 0%.**
The machine has no **Production Rate** set in Masters → Machines.

**Target shows "—".**
Nothing is scheduled on that machine in the current shift.

## Reports and Coil Consumption

**The report is empty / didn't change.**
Reports and Coil Consumption load only when you click **View**. Click **View** again (even with the same filters) to fetch the latest figures.

**A coil shows "Over-consumed".**
More weight was produced from it than its opening stock – usually the Coil Wt was typed wrongly on the shop floor. If extra material was genuinely used, record it with **Add stock** in the coil's detail.

**A coil's Consumed is 0 although lines ran on it before the module was installed.**
IT must run the one-time coil stock load (`node scripts/buildCoilStock.js --apply`), which books existing lines. It is safe to run more than once.

**Production Efficiency shows "—" in Reports.**
The machine has no Production Rate in Masters → Machines.

## General

**A dropdown is empty.**
Dropdowns list only **active** master records. Check that the customer/item/machine/reason/warehouse exists and is active in Masters or Configuration.

**A record I just created doesn't appear in a list.**
Clear the search box and filters (several lists have a clear-filters button), check the status filter (Active/Inactive), and the page number.

**Is anything "pending approval"?**
The application has no separate approval queue for orders or stock movements. The only approval steps are quality decisions (and CAPA closure) – see [Roles & Permissions → Approval responsibilities](user-roles/roles-and-permissions.md#4-approval-responsibilities).

---
