# Dashboard – Production Floor & Machine Details

[← Back to index](../README.md)

## 1. Purpose

The Dashboard gives a **live picture of the shop floor**: which machines are running, idle or down, how much each has produced today (in kg), and how efficiently each one is working (OEE). Clicking a machine opens a detailed performance page for that machine.

## 2. How to access

Sidebar → **OPERATIONS → Dashboard**. It is also the first page you see after login if your role has the *dashboard.view* permission.

## 3. Production Floor screen

![Production Floor](../images/dashboard.png)

The page refreshes automatically every **10 seconds** – you do not need to reload it.

### 3.1 Summary cards

| # | Card | What it shows |
|---|---|---|
| 1 | **Running Machines** | `running / total` active machines. A machine counts as *running* only when one of its jobs is actually started (timer running) in the operator app and it is not in downtime. |
| 2 | **Idle Machines** | Machines that are available but not producing (no job running, no downtime). |
| 3 | **Down Machines** | Machines with an active downtime logged from the operator app. Caption reads *Needs attention* (or *No active downtime*). |
| 4 | **OEE Efficiency** | Average real OEE of the machines that are in a shift right now. See [how OEE is calculated](../reports/dashboard-and-reports.md#oee-overall-equipment-effectiveness). |

### 3.2 Machine filter

| # | Control | Description |
|---|---|---|
| 5 | **All / Running / Idle / Down** | Shows only the machines in that state. The number in brackets is the count. |

### 3.3 Machine cards

Each active machine has a card (marker 6 shows one):

| Element | Meaning |
|---|---|
| Machine code and name | e.g. *CTL-3 – Cut To Length Machine -3*. |
| **Status badge** (top-right) | **Running** (green), **Idle** (grey), **Down** (red), **Maintenance** (amber), **Breakdown** (red) or **Offline** (grey). *Maintenance/Breakdown/Offline* come from the machine's status in the Machine master. |
| Downtime reason (red tag) | Shown while the machine is down, e.g. *Material Shortage*, *Machine Breakdown*. Hover to see the start time. |
| **OEE ring** | The machine's OEE % for the current shift (— when not available). |
| **Produced / Target (kg)** | The produced weight in large type (e.g. **13,541 kg**), with *of 34,260 kg target* underneath – the planned quantity for the current shift (*no target* when nothing is scheduled). A *+X% / –X% vs target* indicator follows. |
| **Runtime** | Time spent actually running today (from Start/Resume to Stop/Complete). |
| **Downtime** | Downtime logged today. |
| **Availability** / **Performance** | The two OEE factors for the current shift. |
| **Updated …** | When the last production reading or update arrived. |

Running machines have a blue outline so they stand out.

**Action:** click a machine card to open its **Machine Details** page.

## 4. Machine Details screen

![Machine details](../images/machine-details.png)

Opened by clicking a machine card. Use the **←** arrow (top-left) to return to the Production Floor, and the **refresh** icon (top-right) to reload immediately. The page also refreshes every **20 seconds**.

### 4.1 KPI strip (top row)

| Tile | Meaning |
|---|---|
| **OEE** | OEE for this shift. |
| **Availability** | Running time ÷ planned production time. |
| **Performance** | Actual production rate ÷ the machine's ideal **Production Rate** (Masters → Machines), capped at 100%. If no Production Rate is set, Performance – and therefore OEE – shows 0%. |
| **Quality** | Accepted ÷ (accepted + rejected) quantity from this shift's inspections (100% when nothing has been inspected). |
| **Machine Status** | Running / Idle / Maintenance / Breakdown / Offline. |
| **Shift Production** | Produced weight (kg) for the current shift, with *of <target> kg · <n>%* underneath. |
| **Today's Downtime** | Total downtime today. |

The small coloured dot on each tile shows whether the value is healthy (green) or needs attention (red).

### 4.2 Sections

| Section | What it shows |
|---|---|
| **Live Production** | For the current shift, all in **kg**: Produced Quantity (with the sheets / slits count in Nos underneath), Target Quantity, Remaining Quantity, Production Efficiency (produced kg ÷ target kg), Current Rate (**kg/hr**) and Est. Completion. |
| **Runtime Analytics** | How the elapsed shift time split into **Running**, **Idle**, **Downtime** and **Setup** (changeover). |
| **OEE Dashboard** | OEE ring with Availability, Performance and Quality bars, plus Good and Reject counts. |
| **Production Trend** | **Produced (kg)** vs **Target (kg)** over time. **Today**: per hour, the target being the kg per hour needed to meet the current shift's plan; **Weekly / Monthly**: per day. |
| **Downtime Trends** | Total downtime, number of events, longest event, availability and trend for **Today / Weekly / Monthly**. |
| **Shift Performance** | One card per shift (the current one is marked **Current**): **Produced / Target (kg)** with a progress bar and the sheets / slits count (Nos), then Efficiency, Runtime and Downtime. |
| **Reliability & Utilization** | **Machine Utilization** (running ÷ elapsed today), **MTBF** (mean time between failures, last 14 days) and **MTTR** (mean time to repair, with number of failures). |

A section that has no data for the period shows a message such as *No production recorded in this period yet.*

## 5. Status indicators – summary

| Indicator | Meaning |
|---|---|
| Green **Running** | A job is started on the machine and no downtime is active. |
| Grey **Idle** | Machine available, nothing running. |
| Red **Down** | Downtime is active (logged in the operator app). |
| Amber **Maintenance** / Red **Breakdown** / Grey **Offline** | Machine status set in the Machine master. |

## 6. Common questions

| Question | Answer |
|---|---|
| A machine is producing but shows **Idle**. | The operator has not pressed **Start** (or pressed **Stop**) in the operator app. Status follows the job timer, not the machine's power. |
| **Produced / Target** shows `—` for target. | No line is scheduled for this machine in the current shift. |
| OEE shows `—`. | The machine is not in a shift right now (e.g. a gap between shifts), or there is no data yet for the shift. |
| OEE and Performance show **0%** although the machine produced. | The machine has no **Production Rate** in Masters → Machines. Enter its rated sheets per hour. |
| A machine is missing from the dashboard. | Only *active* machines are shown. Check the machine in **Masters → Machines**. |

## 7. Dependencies

- **Machine master** – machines, ideal production rate, status.
- **Shifts** – the current shift and its timing.
- **Machine Planning / Operator app** – job start/stop, produced quantity and targets.
- **Downtime** – logged by operators; reasons from **Configuration → Downtime Reasons**.
- **Quality** – the Quality factor of OEE.
