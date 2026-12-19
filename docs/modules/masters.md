# Masters

[← Back to index](../README.md)

## 1. Purpose

Masters hold the **reference data** that every other module relies on: customers, items, machines, which items each customer buys, inspection plans and quality report layouts. Imports, planning, quality and inventory all check against these lists – for example, a production plan row is rejected if its customer or item is not registered here.

## 2. How to access

Sidebar → **ADMINISTRATION → Masters**. Tabs: **Customers**, **Items**, **Machines**, **Customer-Item Mapping**, **Inspection Plans**, **Report Templates**. You only see the tabs your role allows.

| Tab | View permission | Change permission |
|---|---|---|
| Customers, Items, Customer-Item Mapping | master_data.view | master_data.manage |
| Machines | machine.view | machine.manage |
| Inspection Plans, Report Templates | quality.view | quality.manage |

> The **Masters** sidebar item itself needs *master_data.view*.

Common behaviour on every tab: a **Search** box, a **New …** button (top-right), and row icons **Edit** ✏, **Deactivate** ⊘ / **Activate**. Deactivated records stay in history but are no longer offered for selection.

---

## 3. Customers

![Customers](../images/masters-customers.png)

| Field | Required | Rules |
|---|---|---|
| **Customer Code** | Yes | Uppercase letters, numbers, underscores or hyphens (e.g. `CUST001`). **Cannot be changed** once created. Must be unique. |
| **Customer Name** | Yes | Must match the name used in production plans exactly – imports look customers up by name. |
| **Contact Person**, **Phone**, **Email**, **Address** | No | Contact details. |

**Columns:** Customer Code, Customer Name, Contact, Phone, Email, Status.

**Create:** click **New Customer**, fill in the form, click **Create Customer**. **Edit:** ✏ icon. **Deactivate/Activate:** ⊘ icon → confirm.

Error: *Customer code "…" already exists*.

---

## 4. Items

![Items](../images/masters-items.png)

| Field | Required | Rules |
|---|---|---|
| **Item Code** | Yes | Cannot be changed once created. Must match the ITEM used in plans. |
| **Item Name** | Yes | Description. |
| **UOM** | – | Unit of measure. |
| **Thick / Width / Length** | No | *Optional – leave blank if this item has no size variant; blank Length = coil.* Dimensions cannot be changed once created. |

The same item code may exist with different sizes. **Columns:** Item Code, Thick, Width, Length, Item Name, UOM, Status.

**Create:** **New Item** → fill → **Create Item**. Error if the same code + size already exists.

---

## 5. Machines

![Machines](../images/masters-machines.png)

| Field | Required | Meaning |
|---|---|---|
| **Machine Code** | Yes | Unique code used in production plans (e.g. `CTL-2 (Rottary)`). Must match the plan's MACHINE NAME exactly. |
| **Machine Name** | Yes | Descriptive name. |
| **Machine Type** | – | Free text. Type **Slitting** for slitting machines – this switches the produced-weight formula to the slitting formula. |
| **Device ID / Slave ID** | – | Identify the machine's automatic production-data device (MQTT / JSON data). |
| **Production Rate (units/hr)** | – | Ideal rate – used for the **Performance** factor of OEE. |
| **Capacity/Day** | – | Daily capacity (shown in the operator app). |

**Columns:** Machine Code, Machine Name, Type, Production Rate/hr, Capacity/Day, **Status** (a dropdown you can change directly in the row: Available, Running, Maintenance, Breakdown, Inactive).

**Actions:** **New Machine**; ✏ Edit; 🗑 **Delete Machine** – *"It will no longer appear anywhere machines are selected, but existing planning history is kept."*

Error: *Machine code "…" already exists*.

---

## 6. Customer-Item Mapping

![Customer-item mapping](../images/masters-customer-item-mapping.png)

Records which items each customer buys. It is used when building **Customer + Item** inspection plans (only mapped items are offered).

1. Choose a **Customer** at the top (*Select a customer above to view and manage their mapped items.*).
2. The table shows the mapped **Item**, **Item Name**, **UOM**.
3. Click **Manage Mapped Items**, search (*by item code or name*) and tick/untick **Items**, then save.
4. Remove a single mapping with the **Remove** icon.

---

## 7. Inspection Plans

![Inspection plans](../images/masters-inspection-plans.png)

An inspection plan is the list of parameters the inspector measures. When an inspection starts, the system picks the plan in this order:

1. **Customer + Item** – used only for this item when produced for this customer.
2. **Item only** – used for this item for any customer.
3. **General (common)** – for any customer and item without a more specific plan.

**Columns:** Plan Name, Applies To (Customer + Item / Item only / General), Customer, Item Code, Sample Size, Parameters, Status.

### Create / edit a plan

![Inspection plan builder](../images/inspection-plan-builder.png)

1. Click **New Inspection Plan** (needs *quality.manage*).
2. Header: **Plan Name**, **Applies to** (Customer + Item / Item only / General), **Customer** (pick a customer first for Customer + Item), **Item** (for Customer + Item only the customer's mapped items are offered), **Sample Size** (the number of pieces checked – this is the quantity limit for an FPI decision).
3. Add parameters: **Parameter Name**, **Category** (Dimension, Weight, Surface Finish, Visual Inspection, Hardness, Color, Thread Check, Functional Test, Custom), **Specification**, **Tolerance** (e.g. `±0.05`), **Unit** (e.g. `mm`), **Mandatory**.
4. Save.

Changes to a plan apply to inspections started afterwards. An inspection already in progress can pull in a newly created plan with **Load Parameters** (see [Quality](quality.md#43-inspection-parameters)).

---

## 8. Report Templates

![Report templates](../images/masters-report-templates.png)

Report templates control the **layout of the downloaded Quality Inspection Report PDF**. Each machine can have its own template; machines without one use the **Default (all machines)** template.

**Columns:** Template Name, Machine, Report Type (First Piece / Last Piece Inspection Report), Status. Actions: ✏ Edit, **Preview PDF**, **Delete Report Template** (*the default template cannot be deleted*).

### Create / edit a template (needs *quality.manage*)

1. Click **New Report Template**.
2. **Template Name**; **Applies To** – *Default (every machine without their own)* or *One specific machine* (then pick the **Machine**); **Report Type** – *First Piece Inspection Report* or *Last Piece Inspection Report* (cannot be changed after creation); **Page Orientation** – Portrait or Landscape (*Landscape gives wide grouped tables more room*).
3. Letterhead: **Company Name**, **Tagline**, **Report Title** (e.g. *QUALITY INSPECTION REPORT*), **Certification Line**.
4. Add sections (**Section Title**, **Section Type**): Field Grid (label/value pairs), Highlight Value (single callout), Grouped Table (Sr. No. × unit × metrics), Grouped Value Grid, Grouped Sub-point Grid, Grouped OK/NG Checks, Other Parameters Table, Visual Checks Table, Slit-wise Width & Weight Table, Remarks / Notes Block. Each section type has its own settings (fields, labels, units, columns, Sr. No. rows, optional total row label).
5. Use **Preview PDF** to check the result, then save.

---

## 9. Dependencies

| Master | Used by |
|---|---|
| Customers, Items, Machines | Production plan import validation; planning; quality; inventory |
| Machine Type / Production Rate | Produced-weight formula; OEE Performance |
| Customer-Item Mapping | Customer + Item inspection plans |
| Inspection Plans | Parameters pre-filled on inspection reports |
| Report Templates | PDF of inspection reports |
