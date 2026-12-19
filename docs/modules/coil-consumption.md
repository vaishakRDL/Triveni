# Coil Consumption & Tracking

[← Back to index](../README.md)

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

![Coil Consumption](../images/coil-consumption.png)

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

![Coil traceability](../images/coil-trace.png)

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

![Coil stock ledger and Add stock](../images/coil-ledger.png)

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
