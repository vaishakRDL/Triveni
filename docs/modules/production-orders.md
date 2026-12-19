# Production Plans – Production Orders & Upload

[← Back to index](../README.md)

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

![Production Orders](../images/production-orders.png)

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

![Order details](../images/production-order-details.png)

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

The table is read-only. Production is recorded in the [Operator app](operator-app.md).

---

## 5. Upload Production Order

![Upload Production Order](../images/upload-production-order.png)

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
