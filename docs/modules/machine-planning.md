# Machine Planning

[← Back to index](../README.md)

## 1. Purpose

Machine Planning shows **what is planned on each machine for a date and shift**, together with live production progress for every line: produced sheets/slits, produced weight against the planned quantity, and the line's status. Lines that were not finished on their planned date are **carried forward** and keep showing on later dates until they are completed.

In the office application this screen is **for viewing and monitoring**. Lines are scheduled when the plan is imported (see [Production Orders](production-orders.md)), and production is recorded by operators in the [Operator app](operator-app.md).

## 2. How to access

- Sidebar → **OPERATIONS → Machine Planning** (permission *planning.view*), or
- the **Machine Planning** button on an order's details page.

## 3. Screen layout

![Machine Planning](../images/machine-planning.png)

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
- Production progress comes from the **Operator app** and/or automatic machine readings (see [Configuration → System](configuration.md#8-system)).
- Machines and shifts come from **Masters → Machines** and **Configuration → Shifts**.
