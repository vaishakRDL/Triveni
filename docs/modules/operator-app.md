# Operator App (Shop Floor)

[← Back to index](../README.md)

## 1. Purpose

The **Triveni Operator** application runs on a tablet or PC next to each machine. Operators use it to:

- see the jobs (line items) planned on their machine,
- enter **Coil Info** and **Start / Stop / Resume** jobs,
- record **Produced Sheets / Slits**,
- report **downtime** with a reason,
- fill in machine **checklists**,
- review the shift's activity in the **Operator Log**.

Everything entered here appears immediately in the office application (Dashboard, Machine Planning, Quality).

## 2. How to access

1. Open the operator address (`http://<company-server>/Operator`) on the machine's tablet/PC.
2. Sign in with your **Email** and **Password** and click **Sign In**.
3. The device stays signed in until someone clicks the logout icon.

Required permissions: *planning.view* and *planning.produce* (jobs), *downtime.log* (downtime), *checklist.view* / *checklist.log* (checklists). The standard **Machine Operator** role has all of them.

**First-time setup of a device:** the device must be linked to its machine through **Settings** (see section 9). This needs an **Administrator** login.

## 3. Top bar (on every screen)

| Element | Description |
|---|---|
| 🏠 Home icon | Returns to the Home screen (shown on inner pages). |
| Machine name | The machine this device is set to, e.g. *CTL-3 · Cut To Length Machine -3*. |
| Clock | Current time and date. |
| Theme icon | Switches light / dark appearance. |
| User name | The signed-in operator. |
| Logout icon (→) | Signs out. |

## 4. Home screen

![Operator home](../images/op-home.png)

### 4.1 Live status cards (top)

The line *LIVE · Shift A (08:00–18:00)* shows the shift currently running.

**Between shifts** (or when no shift is set up for the current time) the cards stay visible and show **today's** figures so far. The line then reads, for example, *BETWEEN SHIFTS · TODAY SO FAR · NEXT: Shift B AT 20:00*, and Run Hours says *Running today*. The OEE panel shows *No shift is running right now* until the next shift starts.

![Operator home between shifts](../images/op-home-between-shifts.png)

| Card | Meaning |
|---|---|
| **RUN HOURS** | Time the machine has been running this shift (between shifts: today). |
| **IDLE TIME** | Time with no work running (*No work assigned*). |
| **DOWN TIME** | Downtime + setup time this shift. |
| **DEVICE STATUS** | Running / Idle / Maintenance / Breakdown / Offline, and when it was last updated. |

### 4.2 Menu tiles

| Tile | Link | Opens |
|---|---|---|
| **Machine Planning** | **View Plans** | The machine's job list (section 5). |
| **Checklist** | **Open Checklist** | Checklists assigned to this machine (section 7). |
| **Downtime** | **Report Now** | The Downtime pop-up (section 6). |
| **Settings** | **Manage Settings** | Machine selection for this device – requires an Administrator login (section 9). |
| **Operator Log** | **View Log** | The shift activity summary (section 8). |

### 4.3 OEE Performance panel

Shows **Availability** (run time vs. planned time), **Performance** (actual vs. ideal rate), **Quality** (accepted vs. inspected quantity), the overall **OEE** ring, **Production Rate** (/hr), **Capacity** (/day), **Last Updated**, **Good Count** and **Reject Count** for the current shift. See [OEE](../reports/dashboard-and-reports.md#oee-overall-equipment-effectiveness).

If no machine has been chosen for the device, the screen asks you to **Select a Machine**.

## 5. Machine Planning (job list)

![Operator Machine Planning](../images/op-machine-planning.png)

The plan for today loads automatically. You can change **Date**, **Machine** or **Shift** (leave Shift empty for *All Shifts*) and click **Load** ①.

### 5.1 Columns

| Column | Description |
|---|---|
| **Order** | The line's own order number from the plan (e.g. `6311`) and its priority (**H**/**M**/**L**). |
| **Customer** | Customer name. For division **TRD** the customer is shown as **Triveni**; for other divisions (e.g. SSD) the actual customer name is shown. |
| **Div** | Division. |
| **Item / Size** | Item code and `Thick × Width × Length`. |
| **Schedule / Operator / Lot** | Planned date and shift, operator and lot number. *Carried from <date>* means the job is pending from an earlier day. *Produced <date>* shows when it was completed. |
| **Qty** | Planned quantity (kg). |
| **Production** ② | Status chip (**Running**, **Stopped**, **Completed**), a running timer, the action buttons and a progress bar (% of planned weight). The % is rounded **down**, so it shows *99%* until the job really reaches its Qty. Hover the bar to see e.g. *14,645.16 of 14,680 kg · 34.84 kg to go*. |
| **Produced Sheets / Slits (Nos)** ③ | The produced count field and its ✓ Save button. |
| **Produced Weight (KG)** | Calculated automatically after each save. |
| **Coil Info** ④ | **Add** button, or the coil number (green) once entered – click to view/edit. |

Completed jobs are shown faded. The job currently running is highlighted.

### 5.2 Running a job – step by step

1. **Enter Coil Info** (required before Start): click **Add** in the *Coil Info* column ④.
   - Type the **Coil No**, or tap the **QR** icon and scan the coil's QR code. (The live camera scanner needs a secure connection – see [Troubleshooting](../troubleshooting/faq.md#operator-app) if it says *Camera access requires a secure connection (HTTPS)*.)
   - Click **Get Coil Info** to fetch **Grade**, **Coil Size** and **Coil Wt** from the external coil system. (Needs the line's division; if the lookup fails, type the details manually.)
   - Check/complete **Grade**, **Coil Size** (e.g. `2.0 x 1250` or just the width `1250`) and **Coil Wt** (kg).
   - Click **Save**. The coil is added to (or linked with) **coil stock** automatically – see [Coil Consumption](coil-consumption.md).
2. **Start** ⑤ – click **Start** on the job. The status changes to **Running** and the timer starts.
3. **Record production** – type the total produced count in **Produced Sheets / Slits (Nos)** ③ and click the ✓ icon to save. (If the machine sends readings automatically, the field updates by itself; your own unsaved typing is never overwritten.)
4. **Pause** – click the red ■ **Stop** button to halt the job *without* completing it (status **Stopped**). Click ▶ **Resume** to continue the timer.
5. **Completion** – the job becomes **Completed** automatically, and its timer stops, the moment the **produced weight reaches the planned Qty (kg)** (Produced Weight ≥ Qty).
   - **Correcting a mistake after completion:** the Produced Sheets / Slits field stays editable. Type the correct count and click ✓ (*Save correction*; afterwards *Saved - you can still correct it*). The weight is recalculated; if it is now **below** Qty the job goes back to **Stopped** (timer frozen at its end time) and can be resumed; if it is still ≥ Qty the job stays Completed.
   - Once the lot's Last Piece Inspection has been **released to FG stock**, the count can no longer be changed: *This lot was already released to inventory (QIR-…) - Produced Qty can no longer be changed*.
6. **Reset** (circular arrow) – *discards this run and starts the timer over*: status goes back to Not Started and produced quantity to 0. Not possible on a completed job.

### 5.3 Rules

| Rule | Message you may see |
|---|---|
| Coil Info must be entered before Start | *Add Coil Info before starting production* / *Add Coil Info and press Start first* |
| Only one job can run on a machine at a time | *Another order is running on this machine* / *Order … is already running on this machine - complete it before starting another* |
| Only a stopped job can be resumed | *Only a stopped order can be resumed* |
| A completed job cannot be reset (its count can still be corrected) | *This order has already been completed and cannot be reset* |
| The count cannot change after the lot is released to FG stock | *This lot was already released to inventory (QIR-…) - Produced Qty can no longer be changed* |
| Coil lookup problems | *No coil info found for "…"*, *Coil lookup API timed out. Enter coil details manually.*, *Division is required to look up coil info. Enter coil details manually.* |

### 5.4 What happens next

- Starting a job puts the line in the **Quality → Inspection** queue for a **First Piece Inspection (FPI)**.
- Completing the job puts it in the queue for a **Last Piece Inspection (LPI)**.
- The Dashboard shows the machine as **Running** while a job's timer runs.
- Every saved count (and every machine reading) deducts the produced weight from the job's coil in **Coil Consumption**.

## 6. Downtime

![Downtime pop-up](../images/op-downtime-dialog.png)

1. On Home, click **Report Now** on the **Downtime** tile.
2. Choose a **Reason** (reasons are maintained in **Configuration → Downtime Reasons**).
3. Click **Start Downtime**. The machine shows as **Down** on the Dashboard with the reason.
4. When the machine is working again, open the pop-up again and click **End Downtime**.

Rules: a machine can have only one active downtime (*This machine already has an active downtime - end it before starting another.*). A machine must be selected in Settings first (*Select a Machine in Settings first.*). The reason **Changeover / Setup** is counted as *setup* time, not as a failure, in the reliability figures.

## 7. Checklist

![Operator checklist](../images/op-checklist.png)

1. On Home, click **Open Checklist**.
2. Choose the **Date** and **Machine**. The checklists assigned to that machine are listed. (*No checklists are assigned to this machine yet.* means an administrator has not assigned any – see [Checklist Templates](configuration.md#5-checklist-templates).)
3. Tap a checklist to open it.
4. For each **Question**, choose the **Response** (Yes/No, OK/Not OK, Pass/Fail, a number, text, a checkbox or a dropdown value, depending on the question) and add **Remarks** if needed. Mandatory questions must be answered.
5. Fill in **Comments** and **Supervisor Name** if required.
6. Click **Submit Checklist**.

After submission the checklist is **Locked** and shows the submitted values with an overall result: **OK** (green) or **Needs Attention** (red, when one or more answers were not OK). A checklist can be submitted only once per machine and period (*This checklist has already been submitted for this Machine and period.*). **Supervisor Name** and **Comments** are optional.

## 8. Operator Log

![Operator log](../images/op-operator-log.png)

1. On Home, click **View Log**.
2. Choose **Date**, **Machine** and **Shift**.

The page shows:

- **Produced Sheets / Slits (Nos)** – total **Produced**, **Target** and **% Complete** for the shift, and a table of each order (**Order No**, **Item**, **Qty**, **Produced Sheets / Slits (Nos)**).
- **Downtime** – number of **Events**, **Total Down** time and a table of each event (**Reason**, **Started**, **Ended**, **Duration**). Ongoing downtime is marked **Ongoing**.

## 9. Settings (device machine) – Administrator only

1. On Home, click **Manage Settings**.
2. An administrator enters their **email and password** and clicks **Unlock**. (Only an account with the Administrator role is accepted; the operator stays signed in.)
3. In **Settings**, choose **Select Machine**. The machine's **Machine Name**, **Type**, **Device ID** and **Slave ID** are shown for confirmation.
4. Click **Close**.

From then on, Home, Downtime and the plan default to that machine.

## 10. Dependencies

- Jobs come from imported **Production Orders**.
- Downtime reasons: **Configuration → Downtime Reasons**. Checklists: **Configuration → Checklist Templates** (assigned to machines).
- Coil lookup uses the external Coil Lookup API (optional).
- Produced weight needs the item's Thick/Width/Length; on **Slitting** machines it also needs Coil Size and Coil Wt.
