# End-to-End Business Workflows

[← Back to index](../README.md)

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
| Reports and Analytics | ✅ **Reports** module (Production Report, Machine Run Time & Downtime), Dashboard analytics, inspection PDF/Excel, ledger Excel, import error report | [Reports](../modules/reports.md), [Dashboard & Reports](../reports/dashboard-and-reports.md) |
| BOM Management | ❌ Not available | – |
| Material Requirements Planning (MRP) | ❌ Not available | – |
| Job Card Generation | ❌ Not available as a separate document (the operator app's job list serves this purpose) | – |
| Raw-material (coil) stock, consumption & FG traceability | ✅ Yes – built automatically from Coil Info; live consumption | [Coil Consumption](../modules/coil-consumption.md) |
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

*Production Plans → Upload Order* ([details](../modules/production-orders.md#5-upload-production-order))

1. Choose **Import from Excel** (select the workbook) or **Import from API** (pick the date, **Fetch Plan**).
2. Review the **Validation Summary**. Fix any invalid rows at the source (usually a missing customer/item/machine in the masters) and re-upload, or continue with the valid rows.
3. **Review & Schedule** → tick rows → **Schedule & Confirm** → choose **Schedule Date** (and **Shift**) → **Import & Schedule n Rows**.

**Result:** a Production Order `ORD-YYWW-NNNN` is created. Its lines appear on **Machine Planning**, on the **operator app** of each machine, and as **targets** on the Dashboard.

### Step 2 – Monitor the plan (Planner / Supervisor)

*Machine Planning* – choose date/machine/shift → **Load**. Lines not finished on their date are **Carried forward**.

### Step 3 – Produce (Operator)

*Operator app → Machine Planning* ([details](../modules/operator-app.md#5-machine-planning-job-list))

1. **Coil Info → Add** – coil no (type, scan QR or **Get Coil Info**), grade, coil size, coil weight → **Save**. A new coil number creates a coil stock record (opening stock = Coil Wt); a known one is linked to its existing record.
2. **Start**. The Dashboard shows the machine as **Running**; the line appears in the Quality queue for **FPI**.
3. Record **Produced Sheets / Slits (Nos)** and save (or readings arrive automatically). Each save deducts the produced weight from the coil.
4. Use **Stop / Resume** for pauses; report stoppages with **Downtime** (see Workflow 3).
5. When the produced weight reaches the planned quantity (Produced Weight ≥ Qty), the line becomes **Completed**, its timer stops, and it moves to the Quality queue for **LPI**.
6. A wrong count can still be corrected on a completed line (until the lot is released to FG stock); the job returns to **Stopped** if the corrected weight is below Qty.

### Step 4 – First Piece Inspection (Quality Engineer)

*Quality → Inspection* ([details](../modules/quality.md))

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

*FG Stock → Stock* ([details](../modules/inventory.md))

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

*Operator app → Coil Info; office → Coil Consumption* ([details](../modules/coil-consumption.md))

1. **Operator:** enters **Coil Info** on a job. A new Coil No creates a coil with its **Coil Wt** as opening stock; an existing Coil No re-uses the coil.
2. **Operator / machine:** as production is saved, the produced weight is deducted from the coil (one or many lines can share a coil). Corrections book the difference; a reset gives the weight back.
3. **Planner / manager:** opens **ANALYTICS → Coil Consumption**, sets filters and clicks **View** to see opening, consumed, remaining and utilization per coil.
4. Clicks a coil to see its **FG traceability** – the items, orders, customers, machines and shifts produced from it, and whether the lot reached FG stock – and its **stock ledger**.
5. **If a coil is Over-consumed:** check the Coil Wt entered on the shop floor; if material was really added, book it with **Add stock** (weight + reason).

## Workflow 10 – Production and machine performance review

*Office → Reports* ([details](../modules/reports.md))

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
