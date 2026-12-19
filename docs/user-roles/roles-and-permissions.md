# Roles & Permissions

[← Back to index](../README.md)

Every user has exactly **one role**. A role is a named set of **permissions**. The sidebar, the tabs inside each module and the actions you can perform all depend on your role's permissions. Administrators manage roles in **Users → Roles & Permissions** (see [Users and Roles](../modules/users-and-roles.md)).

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
