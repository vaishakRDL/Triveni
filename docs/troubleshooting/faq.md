# Troubleshooting & FAQ

[← Back to index](../README.md)

Answers below are based on how the application actually works. Error messages are quoted exactly as they appear on screen.

## Access and sign-in

**Why can't I see a module in the sidebar?**
The sidebar shows only modules your role has permission for. Ask an administrator to check your role in **Users → Roles & Permissions**. See [Roles & Permissions](../user-roles/roles-and-permissions.md).

**I typed the address of a page directly and was sent back to another page.**
You don't have permission for that page; the application redirects you to the first page you are allowed to see.

**"Invalid email or password".**
Check the email and Caps Lock. If you forgot the password, click **Forgot Password?** on the login page.

**"This account is not active".**
Your account was deactivated or locked. Ask an administrator to activate it in **Users**.

**"Too many login attempts, please try again later".**
Too many sign-in attempts were made in a short time. Wait about 15 minutes.

**I didn't receive the password-reset email.**
Check spam. The link is valid for **30 minutes** and works once – request a new one if it expired. If your company has no email server configured, the dialog shows the reset link directly. An administrator can also send a link from **Users** (lock-reset icon).

**My role was changed but I still see the old menus.**
Changes reach your session when it next refreshes. Log out and log in again to see them immediately.

**Reports or Coil Consumption is missing for an administrator.**
These menus need the *report.view* / *coil.view* permissions, which are added to the database by an update (database migration). If even the Administrator doesn't see them, ask IT to run the pending database update (`npm run migrate`) and restart the server; then log out and log in again.

**Where did "Inventory" go?**
It was renamed **FG Stock** (sidebar group **QUALITY & FG STOCK**). The screens and permissions are the same.

## Production orders and import

**"Unknown machine code(s) …" – nothing was imported.**
A machine in the plan is not in **Masters → Machines**, or its code is spelled differently (spaces, hyphens, brackets). Add/correct the machine or the plan, then upload again.

**"Item … is not registered" / "Customer … is not registered".**
Create the item in **Masters → Items** or the customer in **Masters → Customers** (the name must match the plan exactly), then upload again. Only those rows are invalid – you can still import the valid rows.

**"Plan Qty in MT must be a positive number".**
The quantity cell is empty, zero, negative or text. Correct the source.

**"Size … can't be read as Thick x Width x Length".**
Write sizes as `2.00 x 1250 x 2500`, or `3.80 x 150 x C` for a coil/slit.

**The Import & Schedule button is disabled.**
Select at least one row, choose a **Schedule Date**, and – for an API import – a **Shift**.

**Rows were imported without a shift.**
Rows are matched to a shift by the Excel section title (*DAY SHIFT* / *NIGHT SHIFT*) and the shift's **Description** (*Day* / *Night*) in Configuration → Shifts. Rows that could not be matched use the Shift chosen in **Schedule & Confirm**; if you chose *None*, they stay unscheduled.

**"External Production Plan API is not configured. Use Excel upload instead."**
The API connection has not been set up on the server. Use Excel, or ask IT.

**I can't delete an order: "This order already has produced quantity logged against it and cannot be deleted."**
Production has been recorded on at least one line. Recorded production cannot be erased by deleting the order.

**An order shows "Completed" but production isn't finished.**
On the Production Orders list, *Completed* means every line has been **scheduled**. Check Machine Planning for production progress.

## Machine Planning

**A line is not appearing on Machine Planning.**
Check the **Date**, **Machine** and **Shift** and click **Load** (the dropdowns don't reload by themselves). Try *All machines / All shifts*. Unfinished lines from earlier dates show as **Carried forward**.

**Produced Weight shows "—".**
The item has no Thick/Width/Length, or (slitting machine) the operator hasn't entered Coil Info with **Coil Size** and **Coil Wt**.

**How do I move a line to another machine or date?**
There is no screen for re-assigning lines in this version. Correct the plan and import it again (delete the wrong order first if nothing has been produced on it).

## Operator app

**The Start button is disabled.**
Either Coil Info has not been entered (*Add Coil Info before starting production*), or another job is already running on this machine (*Another order is running on this machine*). Stop or complete the other job first.

**I can't type in Produced Sheets / Slits.**
The job hasn't been started and has no Coil Info (*Add Coil Info and press Start first*), or another job is running. A **completed** job can still be corrected – unless its lot was already released to FG stock (*This lot was already released to inventory (QIR-…) - Produced Qty can no longer be changed*).

**I entered a wrong count and the job became Completed.**
Type the correct count in the same field and click ✓ (*Save correction*). If the corrected weight is below Qty, the job returns to **Stopped**; press **Resume** to continue.

**The QR scanner says "Camera access requires a secure connection (HTTPS)".**
Browsers allow the live camera only on `https://` or `localhost` addresses. Until the operator app is served over HTTPS, on each tablet/PC with Chrome or Edge: open `chrome://flags/#unsafely-treat-insecure-origin-as-secure` (Edge: `edge://flags/…`), enter the operator address exactly as in the address bar without the path (e.g. `http://192.168.1.18:5180`), set it to **Enabled** and click **Relaunch**. Then allow camera access when asked. Alternatively type the Coil No, or use a USB/Bluetooth barcode scanner in the Coil No field.

**Home shows "BETWEEN SHIFTS · TODAY SO FAR".**
The current time is not inside any shift (e.g. Shift A ends 18:00, Shift B starts 20:00). The cards show today's totals until the next shift; OEE appears once a shift starts. If the gap is not intended, correct the times in **Configuration → Shifts**.

**The progress bar shows 99% but the job keeps running.**
The job completes only when Produced Weight ≥ Qty. Hover the bar to see how many kg are still to go – usually one or two more sheets.

**Get Coil Info fails.**
Messages such as *No coil info found for "…"*, *Coil lookup API timed out*, or *Coil lookup API is not configured* mean the external coil system couldn't help – type the Grade, Coil Size and Coil Wt manually. *Division is required to look up coil info* means the line has no division.

**The job didn't become Completed even though we finished.**
Completion is automatic only when the **produced weight reaches the planned Qty (kg)** – e.g. 597 sheets × 24.53 kg = 14,645 kg is still below a 14,680 kg Qty; it completes at 599 sheets. Check the produced count was saved (✓), and that the weight can be calculated (dimensions; Coil Info on slitting lines).

**Downtime: "This machine already has an active downtime - end it before starting another."**
Open Downtime and click **End Downtime** first.

**Downtime / Home says "Select a Machine in Settings first."**
The device has no machine set. An administrator must open **Settings** (with Administrator credentials) and select the machine.

**The Downtime Reason dropdown is empty.**
No active reasons exist. An administrator adds them in **Configuration → Downtime Reasons**.

**"No checklists are assigned to this machine yet."**
An administrator must assign a checklist template to this machine (Configuration → Checklist Templates → **Assign Machines**).

**"This checklist has already been submitted for this Machine and period."**
Each checklist can be submitted once per machine for its period (day/week/month). Open it to view the locked submission.

**The customer shows as "Triveni" on the operator screen.**
That is intended: for division **TRD** lines the operator app shows *Triveni* instead of the actual customer.

## Quality

**A lot is not in the Inspection queue.**
FPI appears only after production has **started**; LPI only after the line is **Completed**. A lot with an FPI/LPI already decided (other than Rework Required / Hold) is no longer pending. Use **All Inspections** to find existing reports.

**"This lot has not started production yet" / "This lot is not yet fully produced".**
Start production (FPI) or complete the line (LPI) in the operator app first.

**The parameters table is empty.**
No Inspection Plan matched this Customer + Item / Item / General. Create one in **Masters → Inspection Plans**, then use **Load Parameters**; or record the decision without parameters.

**I can't edit the inspection.**
Editing is allowed only while the report is *Under Inspection* or *Hold*. After a decision it is read-only. For *Rework Required*, use **Reopen for Re-Inspection**.

**"Quantity accepted + rework + rejected cannot exceed produced sheets / slits".**
Reduce the quantities. For an **FPI** the limit is the plan's **sample size**, not the whole lot.

**"Rejection reason is required when the decision is Rejected".**
Fill in **Rejection Reason**.

**I can't find the Release to Inventory button.**
It appears only on a **Last Piece** inspection whose decision is **Approved**, **Approved with Deviation** or **Partially Accepted**, and that hasn't been released yet.

**Release fails because the weight can't be calculated.**
The lot's dimensions or (slitting) Coil Info are missing, so the accepted kg can't be computed. Complete the data and try again.

**"No active warehouse location is configured for Finished Goods receipts".**
An administrator must create/activate a location in **Configuration → Warehouses**.

**The external Produced Qty update shows pending / failed.**
The stock release is already done and is not affected. The system retries automatically; you can also use **Retry**. If it keeps failing, contact IT.

## FG Stock (Inventory)

**"Insufficient available stock for …".**
You are moving or holding more than is available for that item, size, batch and location. Check the batch detail on the **Stock** tab (type the Item Code).

**My dispatch/transfer was refused with a permission error.**
Your role lacks *inventory.manage*.

**A released lot is not in stock.**
Check that you are searching the right item code and size. Look in **Transactions** for the *Quality Acceptance* with the inspection's QIR number.

**Why is stock in kg and not sheets?**
Stock is counted by weight. The sheets/slits count is kept for reference in the batch detail, transactions and ledger.

## Dashboard

**A machine shows Idle while it is working.**
Status follows the job timer. The operator must press **Start** (or **Resume**).

**OEE is very low although the machine ran all shift.**
Check the **Performance** factor – the machine's **Production Rate** in Masters → Machines may be set higher than realistic.

**OEE and Performance show 0%.**
The machine has no **Production Rate** set in Masters → Machines.

**Target shows "—".**
Nothing is scheduled on that machine in the current shift.

## Reports and Coil Consumption

**The report is empty / didn't change.**
Reports and Coil Consumption load only when you click **View**. Click **View** again (even with the same filters) to fetch the latest figures.

**A coil shows "Over-consumed".**
More weight was produced from it than its opening stock – usually the Coil Wt was typed wrongly on the shop floor. If extra material was genuinely used, record it with **Add stock** in the coil's detail.

**A coil's Consumed is 0 although lines ran on it before the module was installed.**
IT must run the one-time coil stock load (`node scripts/buildCoilStock.js --apply`), which books existing lines. It is safe to run more than once.

**Production Efficiency shows "—" in Reports.**
The machine has no Production Rate in Masters → Machines.

## General

**A dropdown is empty.**
Dropdowns list only **active** master records. Check that the customer/item/machine/reason/warehouse exists and is active in Masters or Configuration.

**A record I just created doesn't appear in a list.**
Clear the search box and filters (several lists have a clear-filters button), check the status filter (Active/Inactive), and the page number.

**Is anything "pending approval"?**
The application has no separate approval queue for orders or stock movements. The only approval steps are quality decisions (and CAPA closure) – see [Roles & Permissions → Approval responsibilities](../user-roles/roles-and-permissions.md#4-approval-responsibilities).
