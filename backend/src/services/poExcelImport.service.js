const ExcelJS = require('exceljs');
const dayjs = require('dayjs');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { mkdirp } = require('mkdirp');
const { withTransaction } = require('../config/database');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

const excelColumnMappingRepository = require('../repositories/excelColumnMapping.repository');
const poOrderRepository = require('../repositories/poOrder.repository');
const poDetailRepository = require('../repositories/poDetail.repository');
const machineRepository = require('../repositories/machine.repository');
const shiftRepository = require('../repositories/shift.repository');
const itemRepository = require('../repositories/item.repository');
const customerRepository = require('../repositories/customer.repository');

const { generateOrderNo, generateNextPriority } = require('../utils/productionOrderNoGenerator');
const { normalizeHeader, parseQuantity, parseFlexibleDate } = require('../validators/productionPlanImport.validator');
const auditService = require('./audit.service');

const STAGED_DIR = path.join(process.cwd(), 'uploads', 'staged');
const INSERT_BATCH_SIZE = 500;

// Excel imports are not tracked in the database at all - a "pending" import lives only as a
// staged JSON file (validated rows + row-level errors) on disk between validate and confirm.
// Nothing here persists an import record, so an abandoned validation (never confirmed) simply
// leaves an orphaned file rather than a dangling DB row; nothing reads it again either way.

function stagedPathFor(importId) {
  // importId comes from req.params - reject anything that isn't the uuid we generated to
  // avoid it being used as a path traversal payload.
  if (!/^[0-9a-f-]{36}$/i.test(importId)) throw ApiError.badRequest('Invalid import id');
  return path.join(STAGED_DIR, `po-${importId}.json`);
}

function readStaged(importId) {
  const stagedPath = stagedPathFor(importId);
  if (!fs.existsSync(stagedPath)) {
    throw ApiError.notFound('This import was not found or has already been confirmed');
  }
  return { stagedPath, staged: JSON.parse(fs.readFileSync(stagedPath, 'utf8')) };
}

function cellValue(row, headerIndex, fieldKey, columnHeaderByField) {
  const header = columnHeaderByField.get(fieldKey);
  if (!header) return undefined;
  const colIndex = headerIndex.get(normalizeHeader(header));
  if (!colIndex) return undefined;
  const cell = row.getCell(colIndex);
  return cell.value && typeof cell.value === 'object' && 'text' in cell.value ? cell.value.text : cell.value;
}

const SUMMARY_ROW_LABELS = new Set(['total', 'target', 'grand total', 'target total']);

// parseMachineWiseWorkbook's `raw` objects are keyed in camelCase (consumed that way everywhere
// downstream, including the final validRows pushed to the DB) - this translates a mapping row's
// snake_case field_key to the matching raw property, for the one place (the generic required-
// field loop in validateExcel) that needs to look a field up by its DB-configured key.
const RAW_KEY_BY_FIELD = {
  customer_name: 'customerName',
  item_code: 'itemCode',
  size: 'size',
  quantity: 'quantity',
  remarks: 'remarks',
  lot_no: 'lotNo',
  division: 'division',
  do_date: 'doDateRaw',
};

/** The sheet's own section-title row, e.g. "PROCESS PLAN MACHINE WISE DAY SHIFT AS ON 12.08.26" -
 * merged across every column, so ExcelJS replicates the value into each cell on read, meaning any
 * column holds the full text. Extracts which shift period the rows below it belong to and the
 * date every row under it is scheduled on - this is the only source of schedule_date; a row's own
 * DO DATE column is a different, informational-only field (see parseMachineWiseWorkbook below). */
function parseSectionTitle(text) {
  const str = String(text ?? '');
  const periodMatch = str.match(/\b(DAY|NIGHT)\s+SHIFT\b/i);
  if (!/PROCESS PLAN/i.test(str) || !periodMatch) return null;
  const dateMatch = str.match(/AS\s+ON\s+([\d]{1,4}[.\-/][\d]{1,2}[.\-/][\d]{2,4})/i);
  return {
    shiftPeriod: periodMatch[1].toUpperCase(),
    sectionDate: dateMatch ? parseFlexibleDate(dateMatch[1]) : null,
  };
}

/** Splits the sheet's combined "<machine> OP:<operator>" cell (actual separators seen in real
 * files: "OP:", "OP-", "OP :", or reversed as "<machine>:OP <operator>") into the two values the
 * rest of the app already has separate columns for. Falls back to treating the whole string as
 * the machine label (no operator) if "OP" never appears - e.g. a machine with no operator typed
 * in at all. Also collapses spaced-out hyphens ("CTL - 4" -> "CTL-4") since machine_code in the
 * Machines master never has them, and MySQL's ci collation means case doesn't need normalizing. */
function splitMachineOperator(label) {
  const str = String(label ?? '').trim();
  if (!str) return { machineCode: null, operatorName: null };
  const match = str.match(/^(.*?)\s*[:-]?\s*OP\s*[:-]?\s*(.*)$/i);
  const rawMachine = match ? match[1] : str;
  const operator = match ? match[2].trim() : '';
  const machineCode = rawMachine.trim().replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ');
  return { machineCode: machineCode || null, operatorName: operator || null };
}

/**
 * Parses the "Process Plan Machine Wise" workbook: every worksheet, every DAY SHIFT / NIGHT SHIFT
 * section in it (a file can hold several - one per day exported, or a day+night pair, or a long
 * history of both), machine-grouped rows where the machine/operator cell is only filled in on
 * some rows within a group (forward-filled here) and TOTAL/TARGET/GRAND TOTAL/TARGET TOTAL
 * summary rows (with live formulas, never real orders) are skipped rather than parsed as data.
 * Returns flat { rowNumber, sheetName, shiftPeriod, sectionDate, machineLabel, operatorName, raw }
 * records - validateExcel still does all the existence/required-field checking on these exactly
 * as it did on the old flat template's rows.
 */
async function parseMachineWiseWorkbook(filePath, columnHeaderByField) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  if (!workbook.worksheets.length) throw ApiError.badRequest('The uploaded file has no worksheets');

  const parsedRows = [];
  let totalRows = 0;

  for (const worksheet of workbook.worksheets) {
    let headerIndex = null;
    let section = null; // { shiftPeriod, sectionDate }
    let awaitingHeaderRow = false;
    let currentMachineLabel = null;
    let currentOperatorName = null;

    worksheet.eachRow((row, rowNumber) => {
      const isBlank = row.cellCount === 0 || row.values.every((v) => v == null || String(v).trim() === '');
      if (isBlank) return;

      const firstCellText = row.values.find((v) => v != null && String(v).trim() !== '');
      const title = parseSectionTitle(firstCellText);
      if (title) {
        section = title;
        headerIndex = null;
        awaitingHeaderRow = true;
        currentMachineLabel = null;
        currentOperatorName = null;
        return;
      }

      if (awaitingHeaderRow) {
        headerIndex = new Map();
        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          headerIndex.set(normalizeHeader(cell.value), colNumber);
        });
        awaitingHeaderRow = false;
        return;
      }

      if (!section || !headerIndex) return; // preamble before the first section title - not data

      const sizeValue = cellValue(row, headerIndex, 'size', columnHeaderByField);
      if (SUMMARY_ROW_LABELS.has(normalizeHeader(sizeValue))) return; // TOTAL/TARGET/... row

      const machineCell = cellValue(row, headerIndex, 'machine_operator', columnHeaderByField);
      if (machineCell != null && String(machineCell).trim() !== '') {
        const split = splitMachineOperator(machineCell);
        currentMachineLabel = split.machineCode;
        currentOperatorName = split.operatorName;
      }
      if (!currentMachineLabel) return; // nothing to forward-fill from yet - not a parseable row

      const raw = {
        priority: cellValue(row, headerIndex, 'priority', columnHeaderByField),
        customerName: cellValue(row, headerIndex, 'customer_name', columnHeaderByField),
        itemCode: cellValue(row, headerIndex, 'item_code', columnHeaderByField),
        size: sizeValue,
        quantity: cellValue(row, headerIndex, 'quantity', columnHeaderByField),
        remarks: cellValue(row, headerIndex, 'remarks', columnHeaderByField),
        lotNo: cellValue(row, headerIndex, 'lot_no', columnHeaderByField),
        division: cellValue(row, headerIndex, 'division', columnHeaderByField),
        doDateRaw: cellValue(row, headerIndex, 'do_date', columnHeaderByField),
      };

      // A machine-group row with nothing actually ordered (a machine that's idle that shift, kept
      // in the sheet purely as a placeholder - either entirely blank, or just "NO ORDER" typed
      // into the Customer cell) - nothing to import, and not an error either.
      const isNoOrderPlaceholder = normalizeHeader(raw.customerName) === 'no order' && !raw.itemCode && raw.quantity == null;
      const hasOrderData =
        !isNoOrderPlaceholder &&
        ((raw.customerName && String(raw.customerName).trim()) ||
          (raw.itemCode && String(raw.itemCode).trim()) ||
          (raw.quantity != null && String(raw.quantity).trim() !== ''));
      if (!hasOrderData) return;

      totalRows += 1;
      parsedRows.push({
        rowNumber,
        sheetName: worksheet.name,
        shiftPeriod: section.shiftPeriod,
        sectionDate: section.sectionDate,
        machineLabel: currentMachineLabel,
        operatorName: currentOperatorName,
        raw,
      });
    });
  }

  return { parsedRows, totalRows };
}

/**
 * Validation pipeline for the "Process Plan Machine Wise" Production Order template: machine
 * blocks (machine+operator parsed from one combined cell, forward-filled across rows that leave
 * it blank), one row per priority slot, grouped under DAY SHIFT / NIGHT SHIFT sections, with
 * TOTAL/TARGET/GRAND TOTAL rows skipped entirely - see parseMachineWiseWorkbook above for the
 * structural parsing. From here on this mirrors the old flat template's validation rules:
 * Customer and Item are each checked against their master table (Customers/Items, active rows
 * only) in one bulk lookup - a row naming a customer or item that isn't registered is a row-level
 * error (same tier as an invalid Qty or a missing required field: that one row is skipped and
 * listed in the error report, the rest of the file still imports) rather than failing the whole
 * upload, so one typo doesn't block every other valid row. Machine is the one exception: an
 * unrecognized Machine code fails the whole upload (see the unknownMachineRows check below)
 * rather than being reported as a soft per-row error - there's no sensible partial import when
 * the row's target machine doesn't exist. Every valid row resolves to a real machine, so it's
 * created already assigned (see confirmImport) instead of waiting for a later manual assignment.
 * Each row's schedule date is its section's "AS ON" date (its own DO DATE column is a separate,
 * informational-only field - see parseSectionTitle) - and its shift is resolved from DAY/NIGHT to
 * a real shift_id only at confirm time (auto-matched from Shift Master, see confirmImport).
 * Valid rows + row errors are staged to a JSON file keyed by a generated importId; nothing is
 * written to the database until confirmImport().
 */
async function validateExcel(filePath, originalName) {
  const importId = crypto.randomUUID();

  try {
    const mapping = await excelColumnMappingRepository.findActiveMapping('PRODUCTION_PLAN');
    if (!mapping.length) throw ApiError.internal('Excel column mapping is not configured');

    const columnHeaderByField = new Map(mapping.map((m) => [m.field_key, m.column_header]));
    // machine_operator is validated by the parser itself (a row never reaches here without one -
    // see parseMachineWiseWorkbook's forward-fill/skip logic), so it's excluded from this generic
    // per-row required-field loop to avoid checking a field name (`machine_operator`) the parsed
    // row shape doesn't actually have under `raw`.
    const requiredFields = mapping.filter((m) => m.is_required && m.field_key !== 'machine_operator').map((m) => m.field_key);

    const { parsedRows, totalRows } = await parseMachineWiseWorkbook(filePath, columnHeaderByField);

    if (!totalRows) {
      const errors = [
        {
          row_no: 1,
          column_name: null,
          error_message:
            'No "PROCESS PLAN MACHINE WISE ... SHIFT AS ON ..." section was found, or it had no order rows - check this is the right file/sheet.',
          raw_data: null,
        },
      ];
      await stageResult(importId, { fileName: originalName, validRows: [], errors });
      return { importId, status: 'ValidationFailed', totalRows: 0, validRows: 0, invalidRows: 1 };
    }

    const machineCodes = new Set();
    const customerNames = new Set();
    const itemCodes = new Set();
    for (const { machineLabel, raw } of parsedRows) {
      if (machineLabel) machineCodes.add(machineLabel);
      if (raw.customerName) customerNames.add(String(raw.customerName).trim());
      if (raw.itemCode) itemCodes.add(String(raw.itemCode).trim());
    }

    const machineMap = await machineRepository.findCodesMap([...machineCodes]);

    const unknownMachineRows = parsedRows
      .filter(({ machineLabel }) => machineLabel && !machineMap.has(machineLabel))
      .map(({ rowNumber, sheetName, machineLabel }) => `${sheetName} row ${rowNumber} ("${machineLabel}")`);
    if (unknownMachineRows.length) {
      throw ApiError.badRequest(
        `Unknown machine code(s): ${[...new Set(unknownMachineRows)].join(', ')}. Add the machine in Machine Master or correct the Excel, then re-upload.`
      );
    }

    const customerMap = await customerRepository.findNamesMap([...customerNames]);
    const itemMap = await itemRepository.findCodesMap([...itemCodes]);

    const errors = [];
    const validRows = [];

    for (const { rowNumber, sheetName, shiftPeriod, sectionDate, machineLabel, operatorName, raw } of parsedRows) {
      const rowErrors = [];

      for (const field of requiredFields) {
        const v = raw[RAW_KEY_BY_FIELD[field] ?? field];
        if (v == null || String(v).trim() === '') {
          rowErrors.push({
            rowNo: rowNumber,
            columnName: columnHeaderByField.get(field),
            message: `${columnHeaderByField.get(field)} is required`,
          });
        }
      }

      const itemCode = raw.itemCode ? String(raw.itemCode).trim() : null;
      if (itemCode && !itemMap.has(itemCode)) {
        rowErrors.push({
          rowNo: rowNumber,
          columnName: columnHeaderByField.get('item_code') || 'Item',
          message: `Item "${itemCode}" is not registered - add it in Items Master before importing`,
        });
      }

      const machine = machineMap.get(machineLabel);

      const quantity = parseQuantity(raw.quantity);
      if (raw.quantity != null && String(raw.quantity).trim() !== '' && (quantity == null || quantity <= 0)) {
        rowErrors.push({ rowNo: rowNumber, columnName: 'Plan Qty in MT', message: 'Plan Qty in MT must be a positive number' });
      }

      const customerName = raw.customerName ? String(raw.customerName).trim() : null;
      if (customerName && !customerMap.has(customerName.toLowerCase())) {
        rowErrors.push({
          rowNo: rowNumber,
          columnName: columnHeaderByField.get('customer_name') || 'Customer',
          message: `Customer "${customerName}" is not registered - add it in Customer Master before importing`,
        });
      }
      const priority = raw.priority ? String(raw.priority).trim() : null;

      if (rowErrors.length) {
        errors.push(
          ...rowErrors.map((e) => ({ row_no: e.rowNo, column_name: e.columnName, error_message: e.message, raw_data: { sheetName, ...raw } }))
        );
        continue;
      }

      validRows.push({
        customerName,
        priority,
        itemCode,
        machineId: machine.id,
        machineCode: machine.machine_code,
        operatorName,
        division: raw.division ? String(raw.division).trim() : null,
        size: raw.size ? String(raw.size).trim() : null,
        lotNo: raw.lotNo ? String(raw.lotNo).trim() : null,
        remarks: raw.remarks ? String(raw.remarks).trim() : null,
        quantity,
        sourceRowNo: rowNumber,
        shiftPeriod,
        // The schedule date is always the sheet's own section date ("AS ON 12.08.26") - DO DATE is
        // a different thing (kept below, informational only) and never drives scheduling.
        scheduleDate: sectionDate,
        doDate: parseFlexibleDate(raw.doDateRaw),
        sourceOrderNo: null,
      });
    }

    await stageResult(importId, { fileName: originalName, validRows, errors });

    const status = validRows.length > 0 ? 'Validated' : 'ValidationFailed';
    // Lets the upload screen pre-fill Schedule Date/Shift from the file itself (its first row's
    // own section - "AS ON <date>" and DAY/NIGHT) instead of defaulting to today/blank, so what's
    // shown before confirming matches what every row will actually get. Still just a starting
    // point the planner can change - confirmImport resolves each row's real date/shift itself
    // regardless of what ends up selected here (see its own shiftIdForPeriod/scheduleDate logic).
    const firstRow = validRows[0];
    const defaultShift = firstRow?.shiftPeriod ? await shiftRepository.findByPeriodDescription(firstRow.shiftPeriod.toLowerCase()) : null;
    return {
      importId,
      status,
      totalRows,
      validRows: validRows.length,
      invalidRows: errors.length,
      defaultScheduleDate: firstRow?.scheduleDate ?? null,
      defaultShiftPeriod: firstRow?.shiftPeriod ?? null,
      defaultShiftId: defaultShift?.id ?? null,
      defaultShiftName: defaultShift?.shift_name ?? null,
    };
  } catch (err) {
    logger.error('Production order Excel validation failed', { error: err.message, importId });
    throw err;
  } finally {
    fs.unlink(filePath, () => {});
  }
}

async function stageResult(importId, payload) {
  await mkdirp(STAGED_DIR);
  fs.writeFileSync(stagedPathFor(importId), JSON.stringify(payload));
}

async function getImportErrors(importId) {
  const { staged } = readStaged(importId);
  return staged.errors || [];
}

async function buildErrorWorkbookBuffer(importId) {
  const { staged } = readStaged(importId);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Errors');
  sheet.columns = [
    { header: 'Row No', key: 'row_no', width: 10 },
    { header: 'Column', key: 'column_name', width: 25 },
    { header: 'Error', key: 'error_message', width: 60 },
    { header: 'Raw Data', key: 'raw_data', width: 60 },
  ];
  (staged.errors || []).forEach((e) => {
    sheet.addRow({ row_no: e.row_no, column_name: e.column_name, error_message: e.error_message, raw_data: JSON.stringify(e.raw_data) });
  });
  return workbook.xlsx.writeBuffer();
}

/** Builds an example .xlsx matching the "Process Plan Machine Wise" structure the parser expects:
 * a section title (merged across the row, "PROCESS PLAN MACHINE WISE DAY SHIFT AS ON <today>"),
 * the header row driven by excel_column_mappings (so it always matches whatever headers are
 * actually configured there), one example machine with two priority rows, and the TOTAL/TARGET
 * rows every machine block ends with - so a planner filling this in sees the whole shape, not
 * just a flat header row. */
async function buildTemplateWorkbookBuffer() {
  const mapping = await excelColumnMappingRepository.findActiveMapping('PRODUCTION_PLAN');
  const columnCount = mapping.length;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Process Plan');
  sheet.columns = mapping.map((m) => ({ width: m.field_key === 'customer_name' ? 24 : 18 }));

  const titleRow = sheet.addRow([`PROCESS PLAN MACHINE WISE DAY SHIFT AS ON ${dayjs().format('DD.MM.YY')}`]);
  sheet.mergeCells(titleRow.number, 1, titleRow.number, columnCount);
  titleRow.font = { bold: true };

  const headerRow = sheet.addRow(mapping.map((m) => m.column_header));
  headerRow.font = { bold: true };

  const sizeColIndex = mapping.findIndex((m) => m.field_key === 'size') + 1;
  const byField = (values) => mapping.map((m) => values[m.field_key] ?? null);

  sheet.addRow(
    byField({
      machine_operator: 'SLITTING-1 OP:EXAMPLE',
      priority: 'P1',
      customer_name: 'Example Customer',
      item_code: 'CR',
      size: '1.2X1250XC',
      quantity: 5,
      remarks: '',
      lot_no: 'L-100',
      division: 'SSD',
      do_date: dayjs().format('DD-MM-YY'),
    })
  );
  const totalRow = {};
  totalRow[sizeColIndex] = 'TOTAL';
  const targetRow = {};
  targetRow[sizeColIndex] = 'TARGET';
  sheet.addRow(Array.from({ length: columnCount }, (_, i) => totalRow[i + 1] ?? null));
  sheet.addRow(Array.from({ length: columnCount }, (_, i) => targetRow[i + 1] ?? null));

  return workbook.xlsx.writeBuffer();
}

/**
 * Confirms a previously validated import: creates one Production_Order (master), auto-generating
 * Order No and priority (previous priority + 1). Each row's DAY SHIFT / NIGHT SHIFT section is
 * resolved to a real shift automatically via shiftRepository.findByPeriodDescription (whichever
 * active shift has "Day"/"Night" in its own Description, set once in Shift Master - see migration
 * 050) - shiftId here is only a fallback for a row whose period has no matching description yet,
 * not applied to every row. Each row keeps its own schedule date resolved at validate time (its
 * section's "AS ON" date, never its DO DATE cell - see parseSectionTitle) - orderDate here is
 * only the parent Production_Order's own record-keeping date, not applied to the rows. Every
 * valid row becomes a Machine_Planning detail row already assigned to the machine its Excel row
 * named - the order's
 * status is recomputed immediately, no manual assignment step needed for rows that did resolve a
 * schedule date and shift (see poOrderRepository.recomputeStatus). The staged file is deleted once
 * the order is created - there is no lasting database record of the import itself.
 */
async function confirmImport(importId, { orderDate, shiftId }, userId, req) {
  if (!orderDate) throw ApiError.badRequest('Order Date is required');
  if (shiftId && !(await shiftRepository.findById(shiftId))) throw ApiError.badRequest('Invalid shift');

  const { stagedPath, staged } = readStaged(importId);
  const validRows = staged.validRows;
  if (!validRows.length) throw ApiError.badRequest('There are no valid rows to import');

  const [autoDayShift, autoNightShift] = await Promise.all([
    shiftRepository.findByPeriodDescription('day'),
    shiftRepository.findByPeriodDescription('night'),
  ]);
  const shiftIdForPeriod = (period) =>
    (period === 'DAY' ? autoDayShift?.id : period === 'NIGHT' ? autoNightShift?.id : null) ?? shiftId ?? null;

  const result = await withTransaction(async (connection) => {
    const orderNo = await generateOrderNo(connection);
    const priority = await generateNextPriority(connection);
    const totalQuantity = validRows.reduce((sum, r) => sum + r.quantity, 0);

    const order = await poOrderRepository.create(
      {
        orderNo,
        orderDate,
        priority,
        sourceFileName: staged.fileName,
        totalRows: validRows.length,
        totalQuantity,
        createdBy: userId,
      },
      connection
    );

    for (let i = 0; i < validRows.length; i += INSERT_BATCH_SIZE) {
      const batch = validRows.slice(i, i + INSERT_BATCH_SIZE).map((r) => ({
        ...r,
        orderId: order.id,
        // r.scheduleDate was already resolved per row in validateExcel to its section's "AS ON"
        // date - a row whose section had no parseable date simply stays unscheduled, same as any
        // other row with no Schedule Date/Shift (see machine_planning.schedule_date being
        // nullable, and poDetailRepository.findUnassigned).
        shiftId: shiftIdForPeriod(r.shiftPeriod),
      }));
      await poDetailRepository.bulkInsert(batch, connection);
    }

    // Keep the Items master in sync with what's actually being produced - one row per unique
    // (Item, Size) combination seen in this upload, skipping any combination that already exists
    // rather than creating a duplicate (see item.repository.js#ensureExist).
    const itemsSeen = new Map();
    for (const r of validRows) {
      const key = JSON.stringify([r.itemCode, r.size || '']);
      if (!itemsSeen.has(key)) itemsSeen.set(key, { itemCode: r.itemCode, size: r.size });
    }
    await itemRepository.ensureExist([...itemsSeen.values()], connection);

    // Every row was created with its machine already resolved, so the order is fully planned -
    // flip its status from the default "Imported" to reflect that immediately.
    await poOrderRepository.recomputeStatus(order.id, connection);

    return poOrderRepository.findById(order.id, connection);
  });

  await auditService.fromRequest(req, {
    action: 'IMPORT',
    module: 'production_order',
    recordId: result.id,
    newValue: { orderNo: result.order_no, priority: result.priority, totalRows: result.total_rows },
    remarks: `Imported from ${staged.fileName}`,
  });

  fs.unlink(stagedPath, () => {});

  return result;
}

module.exports = { validateExcel, confirmImport, getImportErrors, buildErrorWorkbookBuffer, buildTemplateWorkbookBuffer };
