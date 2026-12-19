# Dashboard & Reports

[← Back to index](../README.md)

This guide explains how to **read** the numbers shown by the application and lists **every report or export** that is available.

## 1. Dashboard metrics

See also the screen guide: [Dashboard](../modules/dashboard.md).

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
| **Production Report** | Reports → Production Report → **View** → **Excel** / **PDF** | Screen, Excel, PDF | Planned vs produced, achievement, shortfall, efficiency – shift-wise, daily or weekly; machine drill-down. See [Reports](../modules/reports.md). |
| **Machine Run Time & Downtime** | Reports → Machine Run Time & Downtime → **View** → **Excel** / **PDF** | Screen, Excel, PDF | Run, idle, downtime, setup, utilization, downtime reasons; machine drill-down. |
| **Coil Consumption & Tracking** | Coil Consumption → **View** → **Excel** / **PDF** | Screen, Excel, PDF | Coil-wise opening, consumed, remaining, utilization, status; per-coil FG traceability and stock ledger. See [Coil Consumption](../modules/coil-consumption.md). |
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

> For management reporting use the **Reports** menu (see [Reports](../modules/reports.md)) and **Coil Consumption** (see [Coil Consumption](../modules/coil-consumption.md)).
