# Reports – Production & Machine Performance

[← Back to index](../README.md)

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

![Production Report](../images/reports-production.png)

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
- **Produced** – produced weight credited to the time it was actually produced (every operator save or machine reading is recorded), so production spread over several shifts is split correctly between them. Weight comes from the same formula as everywhere else (see [How produced weight is calculated](../reports/dashboard-and-reports.md#how-produced-weight-is-calculated)).

## 5. Machine Run Time & Downtime

![Machine Run Time & Downtime](../images/reports-runtime.png)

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

![Machine drill-down](../images/reports-drilldown.png)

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
