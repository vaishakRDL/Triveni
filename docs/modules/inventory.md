# FG Stock (Finished Goods Inventory)

[← Back to index](../README.md)

## 1. Purpose

The **FG Stock** module (called *Inventory* in earlier versions) keeps the **finished-goods stock** – what is in the store, in which warehouse and location, by item, size and batch – and records **every stock movement**. Stock is counted in **kilograms (kg)**. The number of sheets/slits is kept alongside for reference.

Stock comes **in** only when a quality-approved Last Piece Inspection is **released to inventory** (see [Quality](quality.md#46-release-to-inventory-lpi-only)). Store staff then **dispatch**, **transfer**, **adjust** or **hold** it.

## 2. How to access

Sidebar → **QUALITY & FG STOCK → FG Stock**. Tabs: **Stock**, **Ledger**, **Transactions**, **Holds**.

| Action | Permission |
|---|---|
| View all tabs, export ledger | inventory.view |
| Dispatch, Transfer, Adjustment, Hold, Release Hold | inventory.manage |

> The action buttons are visible to everyone who can open Inventory, but saving a movement without *inventory.manage* is refused by the system.

---

## 3. Stock tab

![Stock](../images/inventory-stock.png)

| # | Button | Opens |
|---|---|---|
| 1 | **Dispatch** | Stock Dispatch – send stock out to a customer. |
| 2 | **Transfer** | Stock Transfer – move stock between locations. |
| 3 | **Adjustment** | Stock Adjustment – correct stock up or down. |
| 4 | **Hold** | Stock Hold – block a quantity from use. |

**Cards:** **SKUs in Stock** (number of items), **Total Available Qty (KG)**, **Total On Hold Qty (KG)**.

**Stock Summary table** (one row per item + size):

| Column | Meaning |
|---|---|
| **Item** | Item code. |
| **Thick / Width / Length** | Size (mm). |
| **Available (kg)** | Free stock that can be dispatched/transferred. |
| **Reserved (kg)** | Reserved quantity. |
| **On Hold (kg)** | Quantity blocked by a hold. |
| **Total (kg)** | Available + reserved + on hold. |

**Batch detail:** type an **Item Code** in the search box (*Search to see batch detail below*) to see the stock of that item broken down by **Batch / Lot**, **Warehouse** and **Location**, with Available, On Hold, Total (kg) and **Sheets / Slits Released**.

---

## 4. Stock movements

All four dialogs identify the stock the same way:

| Field | Required | Notes |
|---|---|---|
| **Item Code** | Yes | Start typing – suggestions come from the Items master; picking one also fills the size. |
| **Thick (mm) / Width (mm) / Length (mm)** | – | The size of the stock. Leave Length blank for coil/slit. |
| **Batch / Lot No** | – | Pick from the batches that hold this item. |
| **Quantity (kg)** | Yes | Must be greater than zero. |
| **Warehouse** | – | Defaults to the Finished Goods warehouse. |
| **Location** | – | Location inside the warehouse. |

### 4.1 Dispatch

![Stock dispatch](../images/inventory-dispatch-dialog.png)

1. Click **Dispatch**.
2. Fill in the item, size, batch, **Quantity (kg)**, warehouse and location.
3. Enter **Reference No** (dispatch order / invoice number) and **Remarks**.
4. Click **Dispatch**.

Result: available stock decreases; a **Dispatch** transaction is recorded.

### 4.2 Transfer

1. Click **Transfer**.
2. Fill in the item, size, batch and **Quantity (kg)**.
3. Choose the **From** warehouse/location and the **To** warehouse/location (they must differ – *Source and destination location must be different.*).
4. Add **Remarks** and click **Transfer**.

Result: a **Transfer Out** and a matching **Transfer In** transaction.

### 4.3 Adjustment

1. Click **Adjustment**.
2. Choose **Increase** or **Decrease**.
3. Fill in the item, size, batch, location and **Quantity (kg)**.
4. Enter a **Reason** (required), e.g. *Cycle count correction, damaged stock write-off*.
5. Save.

Result: an **Adjustment In** or **Adjustment Out** transaction.

### 4.4 Hold and Release Hold

1. Click **Hold**, fill in item, size, batch, location and **Quantity (kg)**.
2. Enter a **Reason** (required), e.g. *Suspected quality issue, pending customer approval*.
3. Save. The quantity moves from Available to **On Hold**.

To release, go to the **Holds** tab (section 7).

---

## 5. Ledger tab

![Ledger](../images/inventory-ledger.png)

The ledger shows every movement of one item in date order with a **running balance**.

1. Enter the **Item Code** (required). Optionally narrow by **Thick / Width / Length**, **Batch / Lot No** and **From / To** date.
2. The table fills automatically.
3. Click **Export to Excel** to download the ledger.
4. Click a row to see the full transaction details.

| Column | Meaning |
|---|---|
| **Date** | Date and time of the movement. |
| **Transaction** | Type: Quality Acceptance, Dispatch, Transfer Out/In, Adjustment In/Out, Hold, Hold Release. |
| **Reference** | Source document – the QIR number for a Quality Acceptance, or the inventory transaction number (`INV-…`). |
| **Order No** | Production order number (for receipts from production). |
| **Coil No**, **Lot No** | Coil and batch. |
| **Location** | Warehouse / location. |
| **Sheets / Slits** | Pieces received (for quality receipts). |
| **In (kg)** / **Out (kg)** | Quantity in or out. |
| **Balance (kg)** | Running balance after the movement. |

---

## 6. Transactions tab

![Transactions](../images/inventory-transactions.png)

A list of all stock transactions. Filter by **Type**, **Item Code**, **From** and **To** date.

Columns: **Transaction No**, **Date**, **Type**, **Item**, **Lot No**, **Order No**, **Coil No**, **Location**, **Quantity (kg)**, **Sheets / Slits**, **User**.

Click a row to open the **transaction details**: Item Details (item, Thick × Width × Length, lot, quantity in kg, sheets/slits), Coil Info (coil no, grade, size, weight), References (order no, machine, quality report), location and the Audit block (posted by, posted at, remarks).

---

## 7. Holds tab

![Holds](../images/inventory-holds.png)

Lists stock holds. Filter by **Status** (**On Hold** / **Released**).

Columns: **Hold No**, **Item**, **Batch**, **Location**, **Quantity (kg)**, **Reason**, **Held By**, **Held At**, **Status**.

**Release a hold**

1. Click **Release** on an *On Hold* row.
2. Enter **Remarks** (e.g. *Cleared by QA*).
3. Confirm. The quantity returns to Available; status becomes **Released**. (A hold can be released only once – *This hold has already been released*.)

---

## 8. Common errors

| Message | Meaning / fix |
|---|---|
| *Quantity must be greater than zero* | Enter a positive kg quantity. |
| *A reason is required for a stock adjustment* / *…to place stock on hold* | Fill in **Reason**. |
| *Source and destination location must be different* | Choose a different To location. |
| *That location does not belong to the given warehouse* / *Invalid warehouse location* | Re-select warehouse and location. |
| *No active warehouse location is configured…* | An administrator must create/activate a warehouse location (Configuration → Warehouses). |
| *Insufficient available stock for <item> (<size>): have X, need Y* | You cannot move or hold more than is available for that item / size / batch / location. Check the batch detail on the Stock tab. |
| Permission error on save | Your role lacks *inventory.manage*. |

## 9. Dependencies

- Receipts come only from **Quality → Release to Inventory** (LPI).
- Warehouses and locations: **Configuration → Warehouses**.
- Item suggestions: **Masters → Items**.
