# Quality

[← Back to index](../README.md)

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

![Inspection queue](../images/quality-inspection-queue.png)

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

![Inspection quick view](../images/quality-quick-view.png)

Click the eye icon on a row. A pop-up shows, read-only:

- **Header** – report number, First Piece / Last Piece, status, *Released to inventory* tag, inspection date and inspector.
- **Line details** – order, lot, item and size, machine, customer, coil, **Produced Sheets / Slits (Nos)** and **Produced Weight (KG)**.
- **Inspection Parameters** – specification, tolerance, UOM, actual value, Pass/Fail and remarks, with the Pass / Fail totals.
- **Quality Decision** – accepted, rework, rejected, accepted weight, reasons and remarks (or a note that no decision is recorded yet), and **Defects** if any.

When the lot has both reports, use the **First Piece** / **Last Piece** tabs. **Open full report** ① opens the full inspection report page.

---

## 4. Inspection report

![Inspection report – under inspection](../images/inspection-report-under-inspection.png)

### 4.1 Header

QIR number, stage chip (**First Piece** / **Last Piece**), status chip, item code, customer and inspection date/time. The header stays visible while you scroll. The **←** button returns to Quality.

| # | Button | Description |
|---|---|---|
| 2 | **PDF** | Downloads the inspection report as PDF (layout from **Report Templates**). |
| 3 | **Excel** | Downloads the inspection report as Excel. |

### 4.2 Line Item Details

Shows **Order No**, **Lot No**, **Item + Size**, **Machine**, and – in the green panel – **Produced Sheets / Slits (Nos)** and **Produced Weight (KG)**. **View Full Details** ① expands **Other Information**: Coil No, Grade, Coil Size, Coil Wt (kg), Operator, Shift, Stage, Inspection Type, Sample Size, Attempt, Inspector and Released to Inventory. (The inspection date appears in the header, so it is not repeated here.) While the report is open, the produced figures refresh automatically every 10 seconds.

### 4.3 Inspection Parameters

The parameters are pre-filled from the matching **Inspection Plan** (Customer + Item plan first, then Item-only, then General – see [Masters → Inspection Plans](masters.md#7-inspection-plans)).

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

![Report actions](../images/inspection-report-actions.png)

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

![Quality decision](../images/inspection-decision-dialog.png)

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

![Ready to release](../images/inspection-report-ready-to-release.png)

When an **LPI** is **Approved**, **Approved with Deviation** or **Partially Accepted**, a green banner *Ready to release* shows the accepted weight in kg and sheets/slits.

1. Click **Release to Inventory**.
2. The accepted quantity is converted to **kg** and posted to the **Finished Goods Warehouse** (default location) under the lot's batch, as a **Quality Acceptance** transaction.
3. The banner changes to **Released to Finished Goods Store** with a link to the stock transaction.

![Released](../images/inspection-report-released.png)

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

![Observations](../images/quality-observations.png)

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

![All inspections](../images/quality-all-inspections.png)

Every inspection report ever recorded.

**Filters:** stage (**All stages / First Piece / Last Piece**), **Status** (Under Inspection, Approved, Approved with Deviation, Partially Accepted, Rework Required, Rejected, Hold), **Released**, **From / To** date, **Item code**, **Customer**, and a clear-filters button.

**Columns:** Inspection (number + date), Stage, Order / Lot, Item / Customer, Machine / Inspector, Produced (sheets/slits and kg), Accepted / Rejected (result bar), Status, Stock (**Released** chip with date, or *Not released*).

Click a row to open the report.

---

## 7. CAPA Tracker tab

![CAPA tracker](../images/quality-capa.png)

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
