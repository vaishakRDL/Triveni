const ExcelJS = require('exceljs');
const qualityInspectionRepository = require('../repositories/qualityInspection.repository');
const qualityReportTemplateRepository = require('../repositories/qualityReportTemplate.repository');
const ApiError = require('../utils/ApiError');
const {
  SLIT_LETTERS,
  THICKNESS_POINTS,
  resolveField,
  computeConsumedParameterNames,
  fmtDate,
  paramValue,
  paramOkNg,
} = require('./qualityReportFields');

// Same quality_report_templates row the PDF renderer resolves and draws
// (qualityInspectionPdf.service.js) - this walks the identical layout_json and writes the same
// sections as Excel table blocks instead of drawn PDF tables, so a machine's Excel export and PDF
// always agree on what fields/sections it includes. Blank cells stay genuinely empty here (not
// pdfkit's "—" placeholder) since a spreadsheet is meant to stay sortable/filterable.

const LABEL_FONT = { bold: true, color: { argb: 'FF64748B' } };
const SECTION_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
const SECTION_FONT = { bold: true, color: { argb: 'FF0F172A' }, size: 11 };
const TABLE_HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
const TABLE_HEADER_FONT = { bold: true, color: { argb: 'FFFFFFFF' } };
const THIN_BORDER = { style: 'thin', color: { argb: 'FFCBD5E1' } };
const CELL_BORDER = { top: THIN_BORDER, left: THIN_BORDER, bottom: THIN_BORDER, right: THIN_BORDER };

/** `cursor` is a plain mutable row-index tracker passed by reference (an object, not a number) so
 * every writer below can advance it without the caller re-threading a return value through every
 * call - same convention this file used before the template-driven rewrite. */

function writeSectionTitle(sheet, cursor, title) {
  cursor.row += 1;
  sheet.mergeCells(cursor.row, 1, cursor.row, 8);
  const cell = sheet.getRow(cursor.row).getCell(1);
  cell.value = title.toUpperCase();
  cell.font = SECTION_FONT;
  cell.fill = SECTION_FILL;
  cell.alignment = { vertical: 'middle', indent: 1 };
  sheet.getRow(cursor.row).height = 20;
  cursor.row += 1;
}

/** `pairsPerRow` label/value pairs across each row - the field grid's `columns` setting maps
 * directly onto this (same idea as the PDF's N-column field grid). */
function writeFieldPairs(sheet, cursor, pairs, pairsPerRow = 2) {
  for (let i = 0; i < pairs.length; i += pairsPerRow) {
    const row = sheet.getRow(cursor.row);
    for (let j = 0; j < pairsPerRow; j += 1) {
      const pair = pairs[i + j];
      if (!pair) break;
      const [label, value] = pair;
      const baseCol = j * 2;
      row.getCell(baseCol + 1).value = label;
      row.getCell(baseCol + 1).font = LABEL_FONT;
      row.getCell(baseCol + 2).value = value ?? '';
    }
    cursor.row += 1;
  }
}

function writeTable(sheet, cursor, { columns, rows }) {
  const headerRow = sheet.getRow(cursor.row);
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.label;
    cell.font = TABLE_HEADER_FONT;
    cell.fill = TABLE_HEADER_FILL;
    cell.border = CELL_BORDER;
  });
  cursor.row += 1;

  rows.forEach((values) => {
    const row = sheet.getRow(cursor.row);
    values.forEach((v, i) => {
      const cell = row.getCell(i + 1);
      cell.value = v ?? '';
      cell.border = CELL_BORDER;
    });
    cursor.row += 1;
  });
  cursor.row += 1;
}

/** Two-row header (a label column, then each group spanning `metrics.length` sub-columns) -
 * mirrors drawGroupedTable's layout in qualityInspectionPdf.service.js, using real merged cells
 * instead of drawn boxes. Backs unitTable/unitSubpointGrid/unitValueGrid/unitCheckGrid. */
function writeGroupedTable(sheet, cursor, { groups, metrics, rows, srLabel = '' }) {
  const headerRow1 = sheet.getRow(cursor.row);
  const headerRow2 = sheet.getRow(cursor.row + 1);

  sheet.mergeCells(cursor.row, 1, cursor.row + 1, 1);
  const srCell = headerRow1.getCell(1);
  srCell.value = srLabel;
  srCell.font = TABLE_HEADER_FONT;
  srCell.fill = TABLE_HEADER_FILL;
  srCell.border = CELL_BORDER;

  let col = 2;
  groups.forEach((g) => {
    const cell = headerRow1.getCell(col);
    cell.value = g;
    cell.font = TABLE_HEADER_FONT;
    cell.fill = TABLE_HEADER_FILL;
    cell.border = CELL_BORDER;
    if (metrics.length > 1) sheet.mergeCells(cursor.row, col, cursor.row, col + metrics.length - 1);
    for (let i = 0; i < metrics.length; i += 1) {
      const metricCell = headerRow2.getCell(col + i);
      metricCell.value = metrics[i];
      metricCell.font = TABLE_HEADER_FONT;
      metricCell.fill = TABLE_HEADER_FILL;
      metricCell.border = CELL_BORDER;
    }
    col += metrics.length;
  });
  cursor.row += 2;

  rows.forEach(({ sr, values }) => {
    const row = sheet.getRow(cursor.row);
    const srCellData = row.getCell(1);
    srCellData.value = sr;
    srCellData.border = CELL_BORDER;
    values.forEach((v, i) => {
      const cell = row.getCell(i + 2);
      cell.value = v ?? '';
      cell.border = CELL_BORDER;
    });
    cursor.row += 1;
  });
  cursor.row += 1;
}

// ---------- Per-section-type writers ----------
// Same contract as qualityInspectionPdf.service.js's SECTION_RENDERERS: (sheet, cursor, section,
// ctx, siblingSections) => void, writing nothing when a section has no data to show.

function writeFieldGridSection(sheet, cursor, section, ctx) {
  const pairs = section.fields.map((f) => [f.label, resolveField(f.source, ctx)]);
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeFieldPairs(sheet, cursor, pairs, section.columns || 2);
  cursor.row += 1;
}

function writeSlitTableSection(sheet, cursor, section, ctx) {
  const rows = SLIT_LETTERS.map((letter, i) => {
    const width = paramValue(ctx.parameterResults, `Slit ${letter} - Width`);
    const weight = paramValue(ctx.parameterResults, `Slit ${letter} - Weight`);
    if (!width && !weight) return null;
    return [i + 1, letter, width, weight];
  }).filter(Boolean);
  if (!rows.length) return;
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeTable(sheet, cursor, {
    columns: [{ label: 'Sr. No.' }, { label: 'Slit No.' }, { label: 'Width (mm)' }, { label: 'Weight (Kgs)' }],
    rows,
  });
}

function writeThicknessGridSection(sheet, cursor, section, ctx) {
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeTable(sheet, cursor, {
    columns: [{ label: 'Reading' }, ...THICKNESS_POINTS.map((p) => ({ label: p }))],
    rows: ['Start', 'End'].map((phase) => [phase, ...THICKNESS_POINTS.map((p) => paramValue(ctx.parameterResults, `Thickness - ${p} - ${phase}`))]),
  });
}

function writeHighlightValueSection(sheet, cursor, section, ctx) {
  const value = resolveField(section.source, ctx);
  if (!value) return;
  writeFieldPairs(sheet, cursor, [[section.label, section.unit ? `${value} ${section.unit}` : value]], 1);
  cursor.row += 1;
}

function writeVisualChecksSection(sheet, cursor, section, ctx) {
  const checks = section.checks || [];
  if (!checks.length) return;
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeTable(sheet, cursor, {
    columns: [{ label: 'Check' }, { label: 'Result' }],
    rows: checks.map((c) => [c, paramOkNg(ctx.parameterResults, c)]),
  });
}

function writeUnitTableSection(sheet, cursor, section, ctx) {
  const units = section.units || [];
  const metrics = section.metrics || [];
  const rowCount = section.rowCount || 0;
  if (!units.length || !metrics.length || !rowCount) return;

  const rows = [];
  for (let n = 1; n <= rowCount; n += 1) {
    const values = units.flatMap((unit) => metrics.map((metric) => paramValue(ctx.parameterResults, `${unit} - Sr ${n} - ${metric}`)));
    rows.push({ sr: n, values });
  }
  if (section.totalRowLabel) {
    const totals = units.map((unit) => paramValue(ctx.parameterResults, `${unit} - ${section.totalRowLabel}`));
    const values = totals.flatMap((v) => metrics.map((_, i) => (i === metrics.length - 1 ? v : null)));
    rows.push({ sr: section.totalRowLabel, values });
  }
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeGroupedTable(sheet, cursor, { groups: units, metrics, rows, srLabel: 'Sr. No.' });
}

function writeUnitSubpointGridSection(sheet, cursor, section, ctx) {
  const units = section.units || [];
  const subpoints = section.subpoints || [];
  const rowLabels = section.rows || [];
  if (!units.length || !subpoints.length || !rowLabels.length) return;
  const rows = rowLabels.map((label) => ({
    sr: label,
    values: units.flatMap((unit) => subpoints.map((sp) => paramValue(ctx.parameterResults, `${unit} - ${label} - ${sp}`))),
  }));
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeGroupedTable(sheet, cursor, { groups: units, metrics: subpoints, rows, srLabel: 'Reading' });
}

function writeUnitValueGridSection(sheet, cursor, section, ctx) {
  const units = section.units || [];
  const rowLabels = section.rows || [];
  if (!units.length || !rowLabels.length) return;
  const rows = rowLabels.map((label) => ({ sr: label, values: units.map((unit) => paramValue(ctx.parameterResults, `${unit} - ${label}`)) }));
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeGroupedTable(sheet, cursor, { groups: units, metrics: ['Value'], rows, srLabel: 'Reading' });
}

function writeUnitCheckGridSection(sheet, cursor, section, ctx) {
  const units = section.units || [];
  const checks = section.checks || [];
  if (!units.length || !checks.length) return;
  const rows = checks.map((check) => ({ sr: check, values: units.map((unit) => paramOkNg(ctx.parameterResults, `${unit} - ${check}`)) }));
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeGroupedTable(sheet, cursor, { groups: units, metrics: ['OK/NG'], rows, srLabel: 'Check' });
}

/** Any recorded parameter not already surfaced by another section - same
 * computeConsumedParameterNames() the PDF's otherParameters uses, so both stay in sync. */
function writeOtherParametersSection(sheet, cursor, section, ctx, siblingSections) {
  const consumedNames = computeConsumedParameterNames(siblingSections);
  const otherParams = ctx.parameterResults.filter(
    (r) => !consumedNames.has(r.parameter_name) && !consumedNames.has(r.parameter_name.toLowerCase())
  );
  if (!otherParams.length) return;
  if (section.title) writeSectionTitle(sheet, cursor, section.title);
  writeTable(sheet, cursor, {
    columns: [
      { label: 'Parameter' },
      { label: 'Category' },
      { label: 'Specification' },
      { label: 'Actual' },
      { label: 'Result' },
      { label: 'Remarks' },
    ],
    rows: otherParams.map((r) => [r.parameter_name, r.parameter_category, r.specification, r.actual_value, r.result, r.remarks]),
  });
}

function writeRemarksSection(sheet, cursor, section, ctx) {
  const value = resolveField(section.source, ctx);
  if (!value) return;
  writeFieldPairs(sheet, cursor, [[section.title || 'Remarks', value]], 1);
  cursor.row += 1;
}

/** No spreadsheet equivalent of a blank signature line - just labels each signatory, left for a
 * printed copy to be signed by hand, same as the PDF's blank lines. */
function writeSignaturesSection(sheet, cursor, section) {
  const labels = section.labels?.length ? section.labels : ['Signature'];
  writeFieldPairs(sheet, cursor, labels.map((l) => [l, '']), 2);
  cursor.row += 1;
}

const SECTION_WRITERS = {
  fieldGrid: writeFieldGridSection,
  slitTable: writeSlitTableSection,
  thicknessGrid: writeThicknessGridSection,
  highlightValue: writeHighlightValueSection,
  visualChecks: writeVisualChecksSection,
  otherParameters: writeOtherParametersSection,
  remarks: writeRemarksSection,
  signatures: writeSignaturesSection,
  unitTable: writeUnitTableSection,
  unitSubpointGrid: writeUnitSubpointGridSection,
  unitValueGrid: writeUnitValueGridSection,
  unitCheckGrid: writeUnitCheckGridSection,
};

/**
 * One Quality Inspection Report as a single Excel sheet, driven by the exact same
 * quality_report_templates row (resolved by machine, same tiering) the PDF uses - a machine's
 * Excel export and its PDF always show the same fields/sections, just as a sortable/filterable
 * table instead of a print layout. Defects stay an unconditional trailing section (no PDF
 * equivalent section type exists for them, and this data is worth keeping regardless of layout).
 */
async function generateInspectionExcel(inspectionId, res) {
  const inspection = await qualityInspectionRepository.findById(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  const [parameterResults, defects, lot] = await Promise.all([
    qualityInspectionRepository.findParameterResults(inspection.id, inspection.attempt_no),
    qualityInspectionRepository.findDefects(inspection.id, inspection.attempt_no),
    qualityInspectionRepository.findMachinePlanningRow(inspection.machine_planning_id),
  ]);
  const reportType = inspection.stage === 'FPI' ? 'FPI_REPORT' : 'INSPECTION_REPORT';
  const template = await qualityReportTemplateRepository.resolveTemplate(inspection.machine_id, reportType);
  if (!template) throw ApiError.badRequest('No Quality Report template is configured');
  const layout = template.layout_json;
  const ctx = { inspection, lot, parameterResults };

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Tiveni Quality Management';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Inspection Report');
  // Wide enough for the densest grouped table (label + 4 units x 3 metrics = 13 columns) while
  // still reading fine for the narrower field-grid/table sections that reuse the same columns.
  [26, ...Array(13).fill(14)].forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });

  const letterhead = layout.letterhead || {};
  sheet.mergeCells('A1:N1');
  sheet.getCell('A1').value = letterhead.companyName || 'Company Name';
  sheet.getCell('A1').font = { bold: true, size: 14 };
  if (letterhead.tagline) {
    sheet.mergeCells('A2:N2');
    sheet.getCell('A2').value = letterhead.tagline;
    sheet.getCell('A2').font = { size: 9, color: { argb: 'FF64748B' } };
  }
  sheet.mergeCells('A3:N3');
  sheet.getCell('A3').value = layout.title || 'Quality Inspection Report';
  sheet.getCell('A3').font = { bold: true, size: 12 };
  sheet.mergeCells('A4:N4');
  sheet.getCell('A4').value = `${inspection.inspection_no}   ·   Attempt ${inspection.attempt_no}   ·   ${fmtDate(inspection.inspection_datetime)}`;
  sheet.getCell('A4').font = { size: 10, color: { argb: 'FF64748B' } };

  const cursor = { row: 6 };
  const sections = layout.sections || [];
  sections.forEach((section) => {
    const writer = SECTION_WRITERS[section.type];
    if (!writer) return; // unknown type - skip rather than fail the whole export
    writer(sheet, cursor, section, ctx, sections);
  });

  if (defects.length) {
    writeSectionTitle(sheet, cursor, 'Defects');
    writeTable(sheet, cursor, {
      columns: [{ label: 'Defect Code' }, { label: 'Defect Name' }, { label: 'Category' }, { label: 'Qty Rejected' }, { label: 'Notes' }],
      rows: defects.map((d) => [d.defect_code, d.defect_name, d.category, d.quantity_rejected, d.notes]),
    });
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${inspection.inspection_no}.xlsx"`);
  await workbook.xlsx.write(res);
  res.end();
}

module.exports = { generateInspectionExcel };
