# Configuration

[← Back to index](../README.md)

## 1. Purpose

Configuration holds the **shared set-up** used by Machine Planning, the operator app, Quality and Inventory: shift timings, downtime reasons, machine checklists, the defect catalog, warehouses and locations, and (for Super Administrators) the source of live production data.

## 2. How to access

Sidebar → **ADMINISTRATION → Configuration**. Tabs: **Shifts**, **Downtime Reasons**, **Checklist Templates**, **Defect Catalog**, **Warehouses**, **System**. You only see the tabs your role allows.

| Tab | Permission to view |
|---|---|
| Shifts | shift.view (changes: shift.manage) |
| Downtime Reasons | downtime.view (changes: downtime.manage) |
| Checklist Templates | checklist.view (changes: checklist.manage) |
| Defect Catalog | quality.view (changes: quality.manage) |
| Warehouses | inventory.view (changes: inventory.manage) |
| System | **Super Administrator only** (system_settings.view / manage) |

> The **Configuration** sidebar item itself needs *downtime.view*.

Every list tab has **New …**, ✏ **Edit** and ⊘ **Deactivate / Activate**. Deactivated entries stay in history but are no longer offered for selection.

---

## 3. Shifts

![Shifts](../images/config-shifts.png)

*Shift codes and timings used across Machine Planning, the operator app, and OEE reporting.*

| Field | Required | Meaning |
|---|---|---|
| **Shift Name** | Yes | e.g. *Shift A*. |
| **Start Time** / **End Time** | Yes | Shift timing. |
| **Overnight** | – | Tick when the shift ends after midnight (e.g. 20:00–04:00). |
| **Description** | – | *Type Day or Night here to have Production Order imports auto-match this shift to the file's Day/Night Shift sections.* |

**Columns:** Shift Name, Start, End, Description, Status. **New Shift** → **Create Shift**.

> Shift times drive the dashboard's "current shift", planned production time (OEE Availability) and the operator app's *LIVE · Shift* line. Change them carefully.

---

## 4. Downtime Reasons

![Downtime reasons](../images/config-downtime-reasons.png)

*Reasons operators can select when logging machine downtime.* One field: **Reason** (e.g. *Machine Breakdown*, *Material Shortage*, *Changeover / Setup*).

**New Downtime Reason** → enter **Reason** → save. Deactivated reasons disappear from the operator's list.

> *Changeover / Setup* is treated as planned set-up time (not a failure) in reliability figures.

---

## 5. Checklist Templates

![Checklist templates](../images/config-checklist-templates.png)

*Inspection/maintenance checklists, assignable to one or more machines.*

**Columns:** Title, Department, Frequency, Questions, Machines Assigned, Status. Row icons: ✏ Edit, 👥 **Assign Machines**, ⊘ Deactivate.

### Create a checklist template

![Checklist template builder](../images/checklist-template-builder.png)

1. Click **New Checklist Template** (needs *checklist.manage*).
2. Header: **Title**, **Department**, **Frequency** (**Daily**, **Weekly**, **Monthly**).
3. Add questions. For each: **Question**, **Response Type** – *Yes / No*, *OK / Not OK*, *Pass / Fail*, *Numeric Value*, *Text*, *Checkbox*, *Dropdown* (enter **Dropdown Options (comma separated)**) – and **Mandatory**.
4. Save.
5. On the list, click **Assign Machines** and tick the machines that must use this checklist.

Operators then fill it in from **Checklist** in the [Operator app](operator-app.md#7-checklist). A checklist can be submitted once per machine per period (day/week/month).

---

## 6. Defect Catalog

![Defect catalog](../images/config-defect-catalog.png)

*Standard defect codes inspectors select when logging rejected quantity.*

| Field | Required | Meaning |
|---|---|---|
| **Defect Code** | Yes | Short code. |
| **Defect Name** | Yes | e.g. *Camber*, *Rust / Oxidation*. |
| **Category** | Yes | **Critical**, **Major** or **Minor**. |
| **Description** | – | Explanation. |

Used by the **Defects** window of an inspection report and by **Observations**.

---

## 7. Warehouses

![Warehouses](../images/config-warehouses.png)

*Where Finished Goods stock physically lives - referenced by every stock movement.*

- **Warehouses:** **Warehouse Code** (cannot be changed once created) and **Warehouse Name**. **New Warehouse**.
- **Locations:** inside a warehouse – **Warehouse**, **Location Code** (e.g. `RACK-A-01`), **Location Name** (e.g. *Rack A, Bin 01*). **New Location**.

Release to Inventory posts into the Finished Goods warehouse's default location. If no active location exists, releases fail with *No active warehouse location is configured for Finished Goods receipts* – keep at least one active.

---

## 8. System

![System – password check](../images/config-system.png)

Only a **Super Administrator** can open this tab. Because it controls how live production data reaches the system, you must **re-enter your password** and click **Unlock** first.

After unlocking, choose the **production data source**:

| Source | Description | Details shown |
|---|---|---|
| **MQTT** | *Subscribes to the broker and receives readings as they're published.* | Status (Connected / Connecting… / Stopped), **Broker**, **Topic** |
| **JSON Data** | *Polls the raw_data table for unprocessed records.* | Status (Running / Starting… / Stopped), **Unprocessed** records, **Batch size**, **Idle delay** |

Click the source you want and confirm **Switch**:

- Switching to JSON Data *disconnects MQTT immediately and starts polling raw_data instead. No further MQTT messages will be processed until you switch back.*
- Switching to MQTT *stops polling raw_data immediately and connects to MQTT instead. Any unprocessed raw_data records stay queued until JSON Data is selected again.*

Broker address, topic and polling settings are set by IT in the server configuration, not on this screen.

---

## 9. Dependencies

| Setting | Affects |
|---|---|
| Shifts | Import shift matching, Machine Planning, operator app, dashboard/OEE |
| Downtime Reasons | Operator downtime, dashboard, reliability |
| Checklist Templates | Operator checklists |
| Defect Catalog | Inspection defects, observations |
| Warehouses | Release to Inventory and all stock movements |
| System | Automatic produced-quantity readings |
