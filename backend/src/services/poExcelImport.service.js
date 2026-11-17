const ExcelJS = require('exceljs');
const dayjs = require('dayjs');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { mkdirp } = require('mkdirp');
const { withTransaction } = require('../config/database');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const env = require('../config/env');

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

function stagedPathFor(importId) {
  if (!/^[0-9a-f-]{36}$/i.test(importId)) throw ApiError.badRequest('Invalid import id');
  return path.join(STAGED_DIR, `po-${importId}.json`);
}

// Small in-memory cache of recently staged imports. An API import can stage thousands of rows,
// and the review dialog pages through them one request at a time - re-reading and re-parsing the
// whole staged JSON from disk on every page (synchronously, blocking the event loop) was the main
// server-side cost. The file on disk stays the source of truth (survives restarts); this only
// skips the re-read. Derived views ('all' merges valid + grouped invalid rows) are computed once
// per import and memoised here too.
const STAGED_CACHE_LIMIT = 20;
const stagedCache = new Map(); // importId -> { staged, views: {} }

function cacheStaged(importId, staged) {
  stagedCache.delete(importId);
  stagedCache.set(importId, { staged, views: {} });
  while (stagedCache.size > STAGED_CACHE_LIMIT) stagedCache.delete(stagedCache.keys().next().value);
  return stagedCache.get(importId);
}

async function readStagedEntry(importId) {
  const stagedPath = stagedPathFor(importId);
  const cached = stagedCache.get(importId);
  if (cached) return { stagedPath, entry: cached };
  let text;
  try {
    text = await fs.promises.readFile(stagedPath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') throw ApiError.notFound('This import was not found or has already been confirmed');
    throw err;
  }
  return { stagedPath, entry: cacheStaged(importId, JSON.parse(text)) };
}

async function readStaged(importId) {
  const { stagedPath, entry } = await readStagedEntry(importId);
  return { stagedPath, staged: entry.staged };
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

function splitMachineOperator(label) {
  const str = String(label ?? '').trim();
  if (!str) return { machineCode: null, operatorName: null };
  const match = str.match(/^(.*?)\s*[:-]?\s*OP\s*[:-]?\s*(.*)$/i);
  const rawMachine = match ? match[1] : str;
  const operator = match ? match[2].trim() : '';
  const machineCode = rawMachine.trim().replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ');
  return { machineCode: machineCode || null, operatorName: operator || null };
}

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
      const isNoOrderPlaceholder = normalizeHeader(raw.customerName) === 'no order' && !raw.itemCode && raw.quantity == null;
      const hasOrderData =
        !isNoOrderPlaceholder &&
        ((raw.customerName && String(raw.customerName).trim()) ||
          (raw.itemCode && String(raw.itemCode).trim()) ||
          (raw.quantity != null && String(raw.quantity).trim() !== ''));
      if (!hasOrderData) return;

      totalRows += 1;
      parsedRows.push({
        // The physical Excel row number (title/header rows included) isn't what a planner means
        // by "row 1" - they mean the first line item. Numbering sequentially from 1 here, across
        // every section/sheet in the file, is what shows up as "Row No" on the Upload screen.
        rowNumber: totalRows,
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

async function validateExcel(filePath, originalName) {
  try {
    const mapping = await excelColumnMappingRepository.findActiveMapping('PRODUCTION_PLAN');
    if (!mapping.length) throw ApiError.internal('Excel column mapping is not configured');

    const columnHeaderByField = new Map(mapping.map((m) => [m.field_key, m.column_header]));
    const requiredFields = mapping.filter((m) => m.is_required && m.field_key !== 'machine_operator').map((m) => m.field_key);

    const { parsedRows, totalRows } = await parseMachineWiseWorkbook(filePath, columnHeaderByField);

    return await validateAndStage(parsedRows, totalRows, columnHeaderByField, requiredFields, {
      sourceLabel: originalName,
      noRowsMessage:
        'No "PROCESS PLAN MACHINE WISE ... SHIFT AS ON ..." section was found, or it had no order rows - check this is the right file/sheet.',
    });
  } finally {
    fs.unlink(filePath, () => {});
  }
}

/** Reads one field off an external API row, tolerating whatever casing/naming convention that
 * API happens to use - same tolerance coilLookup.service.js#pick applies, since the external
 * Production Plan API's exact response shape isn't nailed down ahead of time either. */
function pick(obj, keys) {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
  }
  return null;
}

/** Maps one external-API row into the same { rowNumber, sheetName, shiftPeriod, sectionDate,
 * machineLabel, operatorName, raw } shape parseMachineWiseWorkbook() produces from an Excel file,
 * so both sources can run through the exact same validateAndStage() below. Unlike the Excel
 * format, the external API already returns one flat row per order (no machine/operator label to
 * split, no section title to detect). The API has no concept of shift at all - shiftPeriod is
 * left null here and resolved later, from the shift the user picks at confirm time
 * (confirmImport's shiftIdForPeriod falls back to that explicit shiftId whenever a row's own
 * shiftPeriod is null). coilNo, UniqueID and LineId are part of the real response but aren't
 * mapped to anything - there's no lot_no (or other) equivalent for coilNo, and the other two are
 * just the source system's own bookkeeping ids. */
function mapExternalRowToParsedRow(row, index, date) {
  return {
    rowNumber: index + 1,
    sheetName: 'External API',
    shiftPeriod: null,
    sectionDate: date,
    machineLabel: pick(row, ['machine', 'Machine', 'machineCode', 'machine_code']),
    operatorName: pick(row, ['operatorName', 'operator_name', 'operator', 'Operator']),
    raw: {
      priority: pick(row, ['priority', 'Priority']),
      customerName: pick(row, ['customer', 'Customer', 'customerName', 'customer_name']),
      itemCode: pick(row, ['item', 'Item', 'itemCode', 'item_code']),
      size: pick(row, ['size', 'Size']),
      quantity: pick(row, ['quantity', 'qty', 'Quantity']),
      remarks: pick(row, ['remarks', 'Remarks']),
      lotNo: pick(row, ['lotNo', 'lot_no', 'LotNo']),
      division: pick(row, ['division', 'Division']),
      doDateRaw: pick(row, ['doDate', 'do_date', 'DoDate']),
      sourceOrderNo: pick(row, ['orderNo', 'OrderNo', 'order_no']),
    },
  };
}

/**
 * Calls the external "Schedule Details API" (GET {PRODUCTION_PLAN_API_URL}?date=YYYY-MM-DD) as
 * an alternative to uploading an Excel file - same validate-then-confirm flow either way, this
 * just supplies the "parsedRows" differently. The API only takes a date (it has no concept of
 * shift - the user picks that at confirm time) and returns { success, message, Details: [...] },
 * one flat object per order line; also accepts a plain array or { data/rows/result } for
 * tolerance, same as before. Sends a static bearer token when PRODUCTION_PLAN_API_TOKEN is set.
 */
async function fetchExternalPlan({ date }) {
  if (!env.productionPlanApi.url) {
    throw ApiError.badRequest('External Production Plan API is not configured. Use Excel upload instead.');
  }

  const url = new URL(env.productionPlanApi.url);
  url.searchParams.set('date', date);

  const headers = { Accept: 'application/json' };
  if (env.productionPlanApi.token) {
    headers.Authorization = `Bearer ${env.productionPlanApi.token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.productionPlanApi.timeoutMs);

  let response;
  try {
    response = await fetch(url, { method: 'GET', headers, signal: controller.signal });
  } catch (err) {
    if (err.name === 'AbortError') throw ApiError.internal('External Production Plan API timed out.');
    logger.error('External Production Plan API request failed', { error: err.message });
    throw ApiError.internal('Could not reach the external Production Plan API.');
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    logger.error('External Production Plan API returned an error status', { status: response.status });
    throw ApiError.internal(`External Production Plan API returned an error (${response.status}).`);
  }

  const body = await response.json();
  const rawRows = Array.isArray(body)
    ? body
    : Array.isArray(body?.Details)
      ? body.Details
      : Array.isArray(body?.data)
        ? body.data
        : Array.isArray(body?.rows)
          ? body.rows
          : Array.isArray(body?.result)
            ? body.result
            : null;
  if (rawRows === null) throw ApiError.internal('External Production Plan API returned an unexpected response format.');

  const mapping = await excelColumnMappingRepository.findActiveMapping('PRODUCTION_PLAN');
  if (!mapping.length) throw ApiError.internal('Excel column mapping is not configured');
  const columnHeaderByField = new Map(mapping.map((m) => [m.field_key, m.column_header]));
  const requiredFields = mapping.filter((m) => m.is_required && m.field_key !== 'machine_operator').map((m) => m.field_key);

  const parsedRows = rawRows.map((row, i) => mapExternalRowToParsedRow(row, i, date));

  return validateAndStage(parsedRows, parsedRows.length, columnHeaderByField, requiredFields, {
    sourceLabel: `External API (${date})`,
    noRowsMessage: `The external Production Plan API returned no rows for ${date}.`,
  });
}

async function validateAndStage(parsedRows, totalRows, columnHeaderByField, requiredFields, { sourceLabel, noRowsMessage }) {
  const importId = crypto.randomUUID();

  try {
    if (!totalRows) {
      const errors = [{ row_no: 1, column_name: null, error_message: noRowsMessage, raw_data: null }];
      await stageResult(importId, { fileName: sourceLabel, validRows: [], errors });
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

    // Grouped by machine code (not one entry per row) and capped - with thousands of API rows, a
    // single unknown machine used to produce a multi-thousand-entry error message.
    const unknownMachines = new Map(); // machineLabel -> { count, firstRow }
    for (const { rowNumber, sheetName, machineLabel } of parsedRows) {
      if (!machineLabel || machineMap.has(machineLabel)) continue;
      const entry = unknownMachines.get(machineLabel);
      if (entry) entry.count += 1;
      else unknownMachines.set(machineLabel, { count: 1, firstRow: `${sheetName} row ${rowNumber}` });
    }
    if (unknownMachines.size) {
      const MAX_LISTED = 10;
      const listed = [...unknownMachines.entries()]
        .slice(0, MAX_LISTED)
        .map(([code, { count, firstRow }]) => `"${code}" (${count} row${count === 1 ? '' : 's'}, first at ${firstRow})`);
      const more = unknownMachines.size > MAX_LISTED ? ` and ${unknownMachines.size - MAX_LISTED} more` : '';
      throw ApiError.badRequest(
        `Unknown machine code(s): ${listed.join(', ')}${more}. Add the machine in Machine Master or correct the source data, then try again.`
      );
    }

    const customerMap = await customerRepository.findNamesMap([...customerNames]);
    const itemMap = await itemRepository.findCodesMap([...itemCodes]);

    const errors = [];
    const validRows = [];

    for (const { rowNumber, sheetName, shiftPeriod, sectionDate, machineLabel, operatorName, raw } of parsedRows) {
      const rowErrors = [];

      if (!machineLabel) {
        // Always true for an Excel row (parseMachineWiseWorkbook never emits one without a
        // forward-filled machine label) - only reachable from the external-API path, where a row
        // can simply omit its machine field.
        rowErrors.push({ rowNo: rowNumber, columnName: columnHeaderByField.get('machine_operator') || 'Machine', message: 'Machine code is required' });
      }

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
        scheduleDate: sectionDate,
        doDate: parseFlexibleDate(raw.doDateRaw),
        sourceOrderNo: raw.sourceOrderNo ? String(raw.sourceOrderNo).trim() : null,
      });
    }

    await stageResult(importId, { fileName: sourceLabel, validRows, errors });

    const status = validRows.length > 0 ? 'Validated' : 'ValidationFailed';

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
    logger.error('Production order import validation failed', { error: err.message, importId, sourceLabel });
    throw err;
  }
}

async function stageResult(importId, payload) {
  await mkdirp(STAGED_DIR);
  await fs.promises.writeFile(stagedPathFor(importId), JSON.stringify(payload));
  cacheStaged(importId, payload);
}

async function getImportErrors(importId) {
  const { staged } = await readStaged(importId);
  return staged.errors || [];
}

const ROW_VIEWS = ['all', 'valid', 'invalid'];
const MAX_ROWS_PAGE_SIZE = 500;

/** Builds (once per import, then memoised in the staged cache) the full row list behind one
 * Total/Valid/Invalid KPI card. 'all' merges valid rows with invalid rows grouped by row number
 * (one entry per source row, all of that row's messages together), sorted by row number. */
function buildRowView(entry, view) {
  if (entry.views[view]) return entry.views[view];
  const { validRows = [], errors = [] } = entry.staged;
  let rows;
  if (view === 'valid') {
    rows = validRows;
  } else if (view === 'invalid') {
    rows = errors;
  } else {
    const groups = new Map();
    for (const e of errors) {
      let g = groups.get(e.row_no);
      if (!g) {
        g = { rowNo: e.row_no, status: 'Invalid', row: e.raw_data, messages: [] };
        groups.set(e.row_no, g);
      }
      g.messages.push(e.error_message);
    }
    rows = [...validRows.map((r) => ({ rowNo: r.sourceRowNo, status: 'Valid', row: r })), ...groups.values()].sort(
      (a, b) => (a.rowNo ?? 0) - (b.rowNo ?? 0)
    );
  }
  entry.views[view] = rows;
  return rows;
}

/** One page of the rows behind a Total/Valid/Invalid KPI card on the Upload Production Order
 * screen. Paged server-side so an import with thousands of rows (typical for the external API)
 * never ships - or renders - the whole set at once. */
async function getImportRows(importId, { view = 'all', page = 1, pageSize = 50 } = {}) {
  if (!ROW_VIEWS.includes(view)) throw ApiError.badRequest(`view must be one of: ${ROW_VIEWS.join(', ')}`);
  const size = Math.min(Math.max(parseInt(pageSize, 10) || 50, 1), MAX_ROWS_PAGE_SIZE);
  const { entry } = await readStagedEntry(importId);
  const all = buildRowView(entry, view);
  const total = all.length;
  const lastPage = Math.max(Math.ceil(total / size), 1);
  const current = Math.min(Math.max(parseInt(page, 10) || 1, 1), lastPage);
  return {
    rows: all.slice((current - 1) * size, current * size),
    meta: { page: current, pageSize: size, total },
    hasErrors: (entry.staged.errors || []).length > 0,
  };
}

async function buildErrorWorkbookBuffer(importId) {
  const { staged } = await readStaged(importId);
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

/**
 * "S No" and "PER %" are decorative-only columns required by the paper form this template
 * mirrors - the parser (parseMachineWiseWorkbook) looks up columns by header text per mapped
 * field, so an extra unmapped header is simply never read, wherever it sits in the row. They're
 * not in excel_column_mappings (nothing to validate or store), so they're spliced into the
 * template's column list here rather than becoming real fields.
 */
function buildTemplateColumnSlots(mapping) {
  const slots = [{ kind: 'static', columnHeader: 'S No', width: 8, example: 1 }];
  for (const m of mapping) {
    slots.push({ kind: 'field', ...m, columnHeader: m.column_header, width: m.field_key === 'customer_name' ? 24 : 18 });
    if (m.field_key === 'remarks') {
      slots.push({ kind: 'static', columnHeader: 'PER %', width: 10, example: null });
    }
  }
  return slots;
}

async function buildTemplateWorkbookBuffer() {
  const mapping = await excelColumnMappingRepository.findActiveMapping('PRODUCTION_PLAN');
  const slots = buildTemplateColumnSlots(mapping);
  const columnCount = slots.length;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Process Plan');
  sheet.columns = slots.map((s) => ({ width: s.width }));

  const titleRow = sheet.addRow([`PROCESS PLAN MACHINE WISE DAY SHIFT AS ON ${dayjs().format('DD.MM.YY')}`]);
  sheet.mergeCells(titleRow.number, 1, titleRow.number, columnCount);
  titleRow.font = { bold: true };

  const headerRow = sheet.addRow(slots.map((s) => s.columnHeader));
  headerRow.font = { bold: true };

  const exampleByField = {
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
  };
  sheet.addRow(slots.map((s) => (s.kind === 'static' ? s.example : (exampleByField[s.field_key] ?? null))));

  const sizeColIndex = slots.findIndex((s) => s.field_key === 'size') + 1;
  const totalRow = {};
  totalRow[sizeColIndex] = 'TOTAL';
  const targetRow = {};
  targetRow[sizeColIndex] = 'TARGET';
  sheet.addRow(Array.from({ length: columnCount }, (_, i) => totalRow[i + 1] ?? null));
  sheet.addRow(Array.from({ length: columnCount }, (_, i) => targetRow[i + 1] ?? null));

  return workbook.xlsx.writeBuffer();
}

async function confirmImport(importId, { orderDate, shiftId }, userId, req) {
  if (!orderDate) throw ApiError.badRequest('Order Date is required');
  if (shiftId && !(await shiftRepository.findById(shiftId))) throw ApiError.badRequest('Invalid shift');

  const { stagedPath, staged } = await readStaged(importId);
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
        shiftId: shiftIdForPeriod(r.shiftPeriod),
      }));
      await poDetailRepository.bulkInsert(batch, connection);
    }

    const itemsSeen = new Map();
    for (const r of validRows) {
      const key = JSON.stringify([r.itemCode, r.size || '']);
      if (!itemsSeen.has(key)) itemsSeen.set(key, { itemCode: r.itemCode, size: r.size });
    }
    await itemRepository.ensureExist([...itemsSeen.values()], connection);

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

  stagedCache.delete(importId);
  fs.unlink(stagedPath, () => {});

  return result;
}

module.exports = {
  validateExcel,
  fetchExternalPlan,
  confirmImport,
  getImportErrors,
  getImportRows,
  buildErrorWorkbookBuffer,
  buildTemplateWorkbookBuffer,
};