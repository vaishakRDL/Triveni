# Application Overview

[← Back to index](README.md)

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
| **Inventory** | Finished-goods stock by item, size, batch and location (kg); automatic receipt on Release to Inventory; Dispatch, Transfer, Adjustment, Hold and Release Hold; transaction list; item ledger with running balance and Excel export |
| **Masters & Configuration** | Customers, Items (with Thick/Width/Length), Machines, Customer-Item mapping, Inspection Plans, Report Templates, Shifts, Downtime Reasons, Checklist Templates, Defect Catalog, Warehouses & Locations, System data source |
| **Administration** | Users, roles and fine-grained permissions |

## How the application works – the big picture

```
 ┌──────────────────┐    ┌────────────────────┐    ┌───────────────────────┐
 │ 1. Import plan   │ →  │ 2. Machine Planning│ →  │ 3. Production on the  │
 │ (Excel or API)   │    │ (date/shift/machine)│    │ shop floor (Operator) │
 └──────────────────┘    └────────────────────┘    └───────────────────────┘
                                                              │
                         ┌────────────────────┐               ▼
                         │ 5. Release to      │ ←  ┌───────────────────────┐
                         │ Inventory (kg)     │    │ 4. Quality: FPI → LPI │
                         └────────────────────┘    └───────────────────────┘
                                   │
                                   ▼
                         ┌────────────────────────────────────────────┐
                         │ 6. Store: Dispatch / Transfer / Adjust /   │
                         │ Hold — every movement in the Ledger        │
                         └────────────────────────────────────────────┘
```

1. **Import the plan.** A planner uploads the day's machine-wise process plan (Excel) or fetches it from the external Production Plan API. Every row is validated (machine, customer and item must exist in the masters). The planner picks the rows, a Schedule Date and Shift, and imports them. The system creates a **Production Order** with a generated **Order No**, and each row becomes a **line item** scheduled on a machine.
2. **Machine Planning.** Anyone with access can see what is planned on each machine for a date and shift.
3. **Production.** At the machine, the operator opens the plan, enters **Coil Info**, presses **Start**, records the **Produced Sheets / Slits** (or the machine sends readings automatically), and logs any **downtime**. A line is **Completed** automatically when its produced weight reaches the planned quantity.
4. **Quality.** As soon as a line starts, it appears in the Quality queue for a **First Piece Inspection (FPI)**. When the line is completed, it needs a **Last Piece Inspection (LPI)**. The inspector records measurements and a decision.
5. **Release to Inventory.** An approved (or partially accepted) LPI is released to the **Finished Goods** store. The accepted quantity is converted to **kg** and added to stock.
6. **Store operations.** The store dispatches, transfers, adjusts or holds stock. Every movement appears in **Transactions** and in the item **Ledger** with a running balance.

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
| **Carried forward** | A line that was not finished on its planned date and still shows on later dates until it is done. |
