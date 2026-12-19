# Triveni Steel ERP – User Documentation

Welcome. This documentation explains how to use the Triveni Steel production planning, quality and inventory application. It is written for everyday users: planners, supervisors, machine operators, quality engineers, store staff and administrators.

If you are new, read the documents in this order:

1. [Application Overview](application-overview.md) – what the application does and how the pieces fit together.
2. [Getting Started](getting-started.md) – signing in, the screen layout, navigation, theme and logout.
3. The module guide for the work you do (see below).
4. [End-to-End Workflows](workflows/end-to-end-workflows.md) – how an order travels from import to finished-goods stock.
5. [Troubleshooting & FAQ](troubleshooting/faq.md) – when something does not work as expected.

A single-file version of everything is also available: **[Complete User Manual](user-manual.md)**, and as a printable / emailable PDF: **[Triveni-User-Manual.pdf](Triveni-User-Manual.pdf)**.

New users should start with the 5-page **[Quick User Guide (PDF)](Application_Quick_User_Guide.pdf)** ([editable Markdown](Application_Quick_User_Guide.md)). For a screenshot-based introduction to the six main modules, see the **[Visual Application Overview (PDF)](Application_Visual_Overview.pdf)**.

---

## What's new in this version (December 2026)

| Change | Where to read |
|---|---|
| **Reports** module – Production Report and Machine Run Time & Downtime (shift-wise / daily / weekly, charts, machine drill-down, Excel / PDF) | [Reports](modules/reports.md) |
| **Coil Consumption & Tracking** – coil stock built from Coil Info, live consumption, utilization, FG traceability, stock ledger, Add stock | [Coil Consumption](modules/coil-consumption.md) |
| **Inventory renamed FG Stock**; sidebar groups are now OPERATIONS, QUALITY & FG STOCK, ANALYTICS, ADMINISTRATION | [Getting Started](getting-started.md#sidebar-menu), [FG Stock](modules/inventory.md) |
| Produced Qty can be **corrected after a job is completed** (until the lot is released to FG stock) | [Operator App](modules/operator-app.md#52-running-a-job--step-by-step) |
| Operator Home keeps machine info visible **between shifts**; progress % never shows 100% before completion | [Operator App](modules/operator-app.md#4-home-screen) |
| Quality queue: summary cards removed, new **View** (eye) quick view of a lot's report; produced quantities follow the shop floor live | [Quality](modules/quality.md#3-inspection-tab-work-queue) |
| Units shown everywhere: **Produced Sheets / Slits (Nos)**, **Produced Weight (KG)**; Machine Details now compares kg with kg | [Dashboard](modules/dashboard.md) |
| Machine Planning shows each line's **own order number** | [Machine Planning](modules/machine-planning.md) |
| New permissions *report.view*, *coil.view*, *coil.manage* | [Roles & Permissions](user-roles/roles-and-permissions.md) |
| Triveni AI Assistant redesigned | [Getting Started](getting-started.md#7-triveni-ai-assistant) |

---

## Documentation index

### General

| Document | What it covers |
|---|---|
| [Application Overview](application-overview.md) | Purpose, key features, the two apps (office and shop floor), overall workflow, intended users |
| [Getting Started](getting-started.md) | Accessing the application, login, forgot password, home screen, sidebar, header, theme, logout |
| [Dashboard & Reports](reports/dashboard-and-reports.md) | How to read the dashboard metrics (OEE, runtime, downtime), and every report/export the application offers |
| [Roles & Permissions](user-roles/roles-and-permissions.md) | The standard roles, what each one can see and do, and restricted actions |
| [End-to-End Workflows](workflows/end-to-end-workflows.md) | Step-by-step business flows across modules |
| [Troubleshooting & FAQ](troubleshooting/faq.md) | Common problems, error messages and how to resolve them |

### Module guides – office application

| Module | Document | Main users |
|---|---|---|
| Dashboard (Production Floor & Machine Details) | [modules/dashboard.md](modules/dashboard.md) | Managers, supervisors, planners |
| Production Plans (Production Orders & Upload) | [modules/production-orders.md](modules/production-orders.md) | Planners |
| Machine Planning | [modules/machine-planning.md](modules/machine-planning.md) | Planners, supervisors |
| Quality (Inspection, Observation, All Inspections, CAPA) | [modules/quality.md](modules/quality.md) | Quality engineers |
| FG Stock – finished goods (Stock, Ledger, Transactions, Holds) | [modules/inventory.md](modules/inventory.md) | Store / inventory staff, quality engineers |
| Reports (Production Report, Machine Run Time & Downtime) | [modules/reports.md](modules/reports.md) | Managers, planners, supervisors |
| Coil Consumption & Tracking (raw-material coil stock, FG traceability) | [modules/coil-consumption.md](modules/coil-consumption.md) | Planning engineers, managers, stores |
| Masters (Customers, Items, Machines, Customer-Item Mapping, Inspection Plans, Report Templates) | [modules/masters.md](modules/masters.md) | Administrators, quality engineers |
| Configuration (Shifts, Downtime Reasons, Checklist Templates, Defect Catalog, Warehouses, System) | [modules/configuration.md](modules/configuration.md) | Administrators |
| Users and Roles & Permissions | [modules/users-and-roles.md](modules/users-and-roles.md) | Administrators |

### Module guide – shop-floor (operator) application

| Module | Document | Main users |
|---|---|---|
| Operator App (Home, Machine Planning, Coil Info, Downtime, Checklist, Operator Log, Settings) | [modules/operator-app.md](modules/operator-app.md) | Machine operators |

---

## About the screenshots

All screenshots were taken in December 2026 from the real application running against a **demonstration database** (not live production data). The numbers, orders and dates you see will be different in your system. Customer names in the screenshots come from the demonstration data; blur or retake them before sharing this manual outside the company. Red numbered markers (①, ②, …) have been added to the screenshots to point out the parts explained in the text below each image.

## Conventions used in this guide

- **Bold text** is something you see on screen – a button, a tab, a field or a column name.
- "Click" means a mouse click on the office application, or a tap on the shop-floor tablet.
- **kg** – stock, production targets and produced weight are all measured in kilograms.
- **Sheets / Slits** – the piece count. A cut-to-length machine produces *sheets*; a slitting machine produces *slits*.
- **FPI / LPI** – First Piece Inspection / Last Piece Inspection (see [Quality](modules/quality.md)).

## Items that could not be fully verified

These are listed honestly so nobody relies on them without checking:

- The exact web address (URL) of your company's installation is set up by your IT team. The guide describes the address *pattern* only.
- The external **Production Plan API** (used by *Import from API*), the external **Coil Lookup API** (used by Coil Info) and the external **Produced Qty update** that runs on *Release to Inventory* depend on your company's other systems. Their behaviour is described from the application side only; they were switched off while the screenshots were taken.
- Password-reset emails depend on the company email server being configured.
- The Excel template's quantity column is headed **PLAN QTY IN MT**, while every screen shows and compares the planned quantity as **kg** (*Qty (kg)*). Confirm with the planning team which unit your planning sheets use before relying on the template header.
- A few screenshots of pages that did not change (login, password reset, user menu, upload, inspection-report actions/decision/release, dispatch dialog, inspection-plan and checklist builders, operator login / downtime / checklist, Configuration → System) were kept from the previous edition and may still show the old sidebar names (*QUALITY & INVENTORY*, *Inventory*) or no *ANALYTICS* group.
