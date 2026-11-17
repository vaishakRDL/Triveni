const PDFDocument = require('pdfkit');
const qualityInspectionRepository = require('../repositories/qualityInspection.repository');
const qualityReportTemplateRepository = require('../repositories/qualityReportTemplate.repository');
const ApiError = require('../utils/ApiError');
const {
  SLIT_LETTERS,
  THICKNESS_POINTS,
  resolveField,
  computeConsumedParameterNames,
  fmtDateTime,
  paramValue,
  paramOkNg,
} = require('./qualityReportFields');

// Draws whatever quality_report_templates.layout_json resolves to for this inspection's machine
// (qualityReportTemplate.repository.js#resolveTemplate) - one generic renderer walking a
// machine-configurable list of sections, instead of one report hard-coded for every machine.
// machine_id is always set on quality_inspections (unlike customer_name, which is free text), so
// resolution is a direct match, no best-effort name lookup needed. Everything a layout can say is
// limited to the SECTION_TYPES/FIELD_SOURCES whitelist in qualityReportFields.js, so this file
// never evaluates anything from the database as code - it only ever switches on a fixed set of
// known section "type" strings below.

const PAGE_MARGIN = 40;
const INK = '#161B33';
const MUTED = '#5B6584';
const LINE = '#C7CEDD';
const ACCENT = '#2F5CDE';

/** A label/value grid, N columns wide, auto-wrapping to the next row - the coil-info block and
 * the decision summary both use this. */
function drawFieldGrid(doc, fields, { columns = 2 } = {}) {
  const usableWidth = doc.page.width - PAGE_MARGIN * 2;
  const width = usableWidth / columns;
  let col = 0;
  let rowStartY = doc.y;
  let maxRowHeight = 0;

  fields.forEach(([label, value]) => {
    const x = PAGE_MARGIN + col * width;
    doc.font('Helvetica-Bold').fontSize(8).fillColor(MUTED).text(label.toUpperCase(), x, rowStartY, { width: width - 10 });
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .fillColor(INK)
      .text(value ?? '—', x, rowStartY + 11, { width: width - 10 });
    maxRowHeight = Math.max(maxRowHeight, doc.heightOfString(value ?? '—', { width: width - 10 }) + 11);
    col += 1;
    if (col >= columns) {
      col = 0;
      rowStartY += maxRowHeight + 12;
      maxRowHeight = 0;
    }
  });
  doc.y = col === 0 ? rowStartY : rowStartY + maxRowHeight + 12;
  doc.x = PAGE_MARGIN;
}

/** A simple bordered table: header row (shaded) + data rows, column widths given as fractions
 * of the usable page width. */
function drawTable(doc, { columns, rows, rowHeight = 18 }) {
  const usableWidth = doc.page.width - PAGE_MARGIN * 2;
  const widths = columns.map((c) => c.width * usableWidth);
  const startX = PAGE_MARGIN;
  let y = doc.y;

  const drawRow = (cells, { header = false } = {}) => {
    if (y + rowHeight > doc.page.height - PAGE_MARGIN) {
      doc.addPage();
      y = PAGE_MARGIN;
    }
    let x = startX;
    if (header) {
      doc.rect(startX, y, usableWidth, rowHeight).fill('#EEF1F9');
    }
    cells.forEach((text, i) => {
      doc
        .font(header ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .fillColor(header ? MUTED : INK)
        .text(String(text ?? ''), x + 4, y + rowHeight / 2 - 4.5, { width: widths[i] - 8, align: columns[i].align || 'left' });
      x += widths[i];
    });
    doc
      .rect(startX, y, usableWidth, rowHeight)
      .strokeColor(LINE)
      .lineWidth(0.5)
      .stroke();
    let xLine = startX;
    columns.forEach((c, i) => {
      if (i > 0) doc.moveTo(xLine, y).lineTo(xLine, y + rowHeight).strokeColor(LINE).lineWidth(0.5).stroke();
      xLine += widths[i];
    });
    y += rowHeight;
  };

  drawRow(columns.map((c) => c.label), { header: true });
  rows.forEach((r) => drawRow(r));
  doc.y = y + 8;
  doc.x = PAGE_MARGIN;
}

/** A two-row-header table for lines with multiple parallel physical units per lot (e.g.
 * CTL/Shearing's packets): a narrow left "label" column, then `groups.length` group headers each
 * spanning `metrics.length` sub-columns labelled with `metrics`. Backs unitTable/
 * unitSubpointGrid/unitValueGrid/unitCheckGrid - they differ only in what `groups`/`metrics`/
 * `rows` mean, not in how the grid itself is drawn. */
function drawGroupedTable(doc, { groups, metrics, rows, srLabel = '', rowHeight = 16 }) {
  const usableWidth = doc.page.width - PAGE_MARGIN * 2;
  const srWidth = Math.max(usableWidth * 0.13, 100);
  const groupWidth = (usableWidth - srWidth) / groups.length;
  const metricWidth = groupWidth / metrics.length;
  const startX = PAGE_MARGIN;
  let y = doc.y;

  const ensureSpace = (h) => {
    if (y + h > doc.page.height - PAGE_MARGIN) {
      doc.addPage();
      y = PAGE_MARGIN;
    }
  };

  const drawVerticalLines = (top, height) => {
    let x = startX + srWidth;
    doc.moveTo(x, top).lineTo(x, top + height).strokeColor(LINE).lineWidth(0.5).stroke();
    groups.forEach(() => {
      x += groupWidth;
      doc.moveTo(x, top).lineTo(x, top + height).strokeColor(LINE).lineWidth(0.5).stroke();
    });
  };

  ensureSpace(rowHeight * 2);
  const headerTop = y;
  doc.rect(startX, y, usableWidth, rowHeight * 2).fill('#EEF1F9');
  doc
    .font('Helvetica-Bold')
    .fontSize(7.5)
    .fillColor(MUTED)
    .text(srLabel.toUpperCase(), startX + 2, y + rowHeight - 4, { width: srWidth - 4, align: 'center' });
  let gx = startX + srWidth;
  groups.forEach((g) => {
    doc.font('Helvetica-Bold').fontSize(7).fillColor(MUTED).text(String(g).toUpperCase(), gx + 2, y + rowHeight / 2 - 4, {
      width: groupWidth - 4,
      align: 'center',
    });
    gx += groupWidth;
  });
  y += rowHeight;
  let mx = startX + srWidth;
  groups.forEach(() => {
    metrics.forEach((m) => {
      doc.font('Helvetica-Bold').fontSize(6.5).fillColor(MUTED).text(m, mx + 1, y + rowHeight / 2 - 3.5, {
        width: metricWidth - 2,
        align: 'center',
      });
      mx += metricWidth;
    });
  });
  doc.rect(startX, headerTop, usableWidth, rowHeight * 2).strokeColor(LINE).lineWidth(0.5).stroke();
  doc.moveTo(startX, y).lineTo(startX + usableWidth, y).strokeColor(LINE).lineWidth(0.5).stroke();
  drawVerticalLines(headerTop, rowHeight * 2);
  y += rowHeight;

  doc.font('Helvetica').fontSize(7.5);
  rows.forEach(({ sr, values }) => {
    const srText = String(sr ?? '');
    // The row label ("Thickness - Start", "Actual Width of I/P Coil", "Burr on Cut Edges", ...)
    // can be wider than a narrow unit sub-column - wrapping it at a fixed rowHeight would spill
    // into the row below (or across a page break) instead of growing the row, so every row's
    // actual height is however tall its own label needs, never less than rowHeight.
    const cellHeight = Math.max(rowHeight, doc.heightOfString(srText, { width: srWidth - 4 }) + 6);
    ensureSpace(cellHeight);
    doc.fillColor(INK).text(srText, startX + 2, y + cellHeight / 2 - doc.heightOfString(srText, { width: srWidth - 4 }) / 2, {
      width: srWidth - 4,
      align: 'center',
    });
    let x = startX + srWidth;
    values.forEach((v) => {
      doc.fillColor(INK).text(v ?? '—', x + 1, y + cellHeight / 2 - 4, {
        width: metricWidth - 2,
        align: 'center',
      });
      x += metricWidth;
    });
    doc.rect(startX, y, usableWidth, cellHeight).strokeColor(LINE).lineWidth(0.5).stroke();
    drawVerticalLines(y, cellHeight);
    y += cellHeight;
  });

  doc.y = y + 8;
  doc.x = PAGE_MARGIN;
}

function sectionTitle(doc, text) {
  if (doc.y > doc.page.height - PAGE_MARGIN - 40) doc.addPage();
  doc.moveDown(0.3);
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(ACCENT)
    .text(text.toUpperCase(), PAGE_MARGIN, doc.y, { characterSpacing: 0.4 });
  const lineY = doc.y + 2;
  doc.moveTo(PAGE_MARGIN, lineY).lineTo(doc.page.width - PAGE_MARGIN, lineY).strokeColor(LINE).lineWidth(0.75).stroke();
  doc.moveDown(0.6);
}

// ---------- Per-section-type renderers ----------
// Each takes (doc, section, ctx) and draws itself (or draws nothing, if it has no data to show -
// same "only show what's actually there" behavior the original hard-coded report had).

function renderFieldGrid(doc, section, ctx) {
  const fields = section.fields.map((f) => [f.label, resolveField(f.source, ctx)]);
  if (section.title) sectionTitle(doc, section.title);
  drawFieldGrid(doc, fields, { columns: section.columns || 2 });
}

function renderSlitTable(doc, section, ctx) {
  const rows = SLIT_LETTERS.map((letter, i) => {
    const width = paramValue(ctx.parameterResults, `Slit ${letter} - Width`);
    const weight = paramValue(ctx.parameterResults, `Slit ${letter} - Weight`);
    if (!width && !weight) return null;
    return [i + 1, letter, width || '—', weight || '—'];
  }).filter(Boolean);
  if (!rows.length) return;
  if (section.title) sectionTitle(doc, section.title);
  drawTable(doc, {
    columns: [
      { label: 'Sr. No.', width: 0.12, align: 'center' },
      { label: 'Slit No.', width: 0.18, align: 'center' },
      { label: 'Width (mm)', width: 0.35, align: 'center' },
      { label: 'Weight (Kgs)', width: 0.35, align: 'center' },
    ],
    rows,
  });
}

function renderThicknessGrid(doc, section, ctx) {
  if (section.title) sectionTitle(doc, section.title);
  drawTable(doc, {
    columns: [{ label: 'Reading', width: 0.25 }, ...THICKNESS_POINTS.map((p) => ({ label: p, width: 0.25, align: 'center' }))],
    rows: ['Start', 'End'].map((phase) => [
      phase,
      ...THICKNESS_POINTS.map((p) => paramValue(ctx.parameterResults, `Thickness - ${p} - ${phase}`) || '—'),
    ]),
  });
}

function renderHighlightValue(doc, section, ctx) {
  const value = resolveField(section.source, ctx);
  if (!value) return;
  doc.font('Helvetica-Bold').fontSize(8).fillColor(MUTED).text((section.label || '').toUpperCase(), PAGE_MARGIN, doc.y);
  doc
    .font('Helvetica')
    .fontSize(10.5)
    .fillColor(INK)
    .text(section.unit ? `${value} ${section.unit}` : value, PAGE_MARGIN, doc.y + 2);
  doc.moveDown(0.8);
}

function renderVisualChecks(doc, section, ctx) {
  const checks = section.checks || [];
  if (!checks.length) return;
  if (section.title) sectionTitle(doc, section.title);
  drawTable(doc, {
    columns: [{ label: 'Check', width: 0.6 }, { label: 'Result', width: 0.4, align: 'center' }],
    rows: checks.map((c) => [c, paramOkNg(ctx.parameterResults, c) || '—']),
  });
}

/** Sr No 1..rowCount x (unit x metric) grid, e.g. CTL/Shearing's Packet 1-4 x Length/Pcs/Wt - the
 * per-piece table. Like the other grouped-unit grids (unitSubpointGrid/unitValueGrid/
 * unitCheckGrid), this always renders every configured row - it's meant to reproduce the paper
 * form's fixed structure (12 blank rows ready to fill in), not to hide itself just because no
 * inspection has recorded matching parameters yet. An optional totals row (e.g. "Total Output
 * Wt.") is read as one value per unit, not per Sr row. */
function renderUnitTable(doc, section, ctx) {
  const units = section.units || [];
  const metrics = section.metrics || [];
  const rowCount = section.rowCount || 0;
  if (!units.length || !metrics.length || !rowCount) return;

  const rows = [];
  for (let n = 1; n <= rowCount; n += 1) {
    const values = units.flatMap((unit) => metrics.map((metric) => paramValue(ctx.parameterResults, `${unit} - Sr ${n} - ${metric}`) || '—'));
    rows.push({ sr: n, values });
  }
  if (section.totalRowLabel) {
    // One value per unit, but drawGroupedTable lays out `metrics.length` sub-columns per unit -
    // padding to that width and placing the total under the last sub-column (the weight metric,
    // by convention) keeps it aligned under the right unit instead of drifting into the next
    // unit's columns the way a bare per-unit array would.
    const totals = units.map((unit) => paramValue(ctx.parameterResults, `${unit} - ${section.totalRowLabel}`));
    const values = totals.flatMap((v) => metrics.map((_, i) => (i === metrics.length - 1 ? v || '—' : '')));
    rows.push({ sr: section.totalRowLabel, values });
  }
  if (section.title) sectionTitle(doc, section.title);
  drawGroupedTable(doc, { groups: units, metrics, rows, srLabel: 'Sr. No.' });
}

/** A handful of named rows, each needing sub-points (e.g. W.S./Center/D.S.) per unit - Thickness
 * Start/End and Actual Width all use this shape. Unlike unitTable's Sr rows, these always render
 * (same "always show" behavior thicknessGrid already has), since they're a small fixed checklist
 * rather than a variable-length piece count. */
function renderUnitSubpointGrid(doc, section, ctx) {
  const units = section.units || [];
  const subpoints = section.subpoints || [];
  const rowLabels = section.rows || [];
  if (!units.length || !subpoints.length || !rowLabels.length) return;
  const rows = rowLabels.map((label) => ({
    sr: label,
    values: units.flatMap((unit) => subpoints.map((sp) => paramValue(ctx.parameterResults, `${unit} - ${label} - ${sp}`) || '—')),
  }));
  if (section.title) sectionTitle(doc, section.title);
  drawGroupedTable(doc, { groups: units, metrics: subpoints, rows, srLabel: 'Reading' });
}

/** One plain value per unit per named row - e.g. Actual Length, Coil Start/End Time. */
function renderUnitValueGrid(doc, section, ctx) {
  const units = section.units || [];
  const rowLabels = section.rows || [];
  if (!units.length || !rowLabels.length) return;
  const rows = rowLabels.map((label) => ({
    sr: label,
    values: units.map((unit) => paramValue(ctx.parameterResults, `${unit} - ${label}`) || '—'),
  }));
  if (section.title) sectionTitle(doc, section.title);
  drawGroupedTable(doc, { groups: units, metrics: ['Value'], rows, srLabel: 'Reading' });
}

/** OK/NG visual checks repeated per unit, e.g. CTL/Shearing's Burr/Rust/Waviness/Damage/Scratch
 * checked once per packet rather than once for the whole coil (visualChecks' shared column). */
function renderUnitCheckGrid(doc, section, ctx) {
  const units = section.units || [];
  const checks = section.checks || [];
  if (!units.length || !checks.length) return;
  const rows = checks.map((check) => ({
    sr: check,
    values: units.map((unit) => paramOkNg(ctx.parameterResults, `${unit} - ${check}`) || '—'),
  }));
  if (section.title) sectionTitle(doc, section.title);
  drawGroupedTable(doc, { groups: units, metrics: ['OK/NG'], rows, srLabel: 'Check' });
}

/** Any recorded parameter not already surfaced by the slit table, thickness grid, visual checks,
 * or a grouped-unit section - keeps the report useful for a non-slitting inspection plan too. */
function renderOtherParameters(doc, section, ctx, siblingSections) {
  const consumedNames = computeConsumedParameterNames(siblingSections);
  const otherParams = ctx.parameterResults.filter(
    (r) => !consumedNames.has(r.parameter_name) && !consumedNames.has(r.parameter_name.toLowerCase())
  );
  if (!otherParams.length) return;
  if (section.title) sectionTitle(doc, section.title);
  drawTable(doc, {
    columns: [
      { label: 'Parameter', width: 0.32 },
      { label: 'Specification', width: 0.22 },
      { label: 'Actual', width: 0.18, align: 'center' },
      { label: 'Result', width: 0.14, align: 'center' },
      { label: 'Remarks', width: 0.14 },
    ],
    rows: otherParams.map((r) => [r.parameter_name, r.specification || '—', r.actual_value || '—', r.result || '—', r.remarks || '']),
  });
}

function renderRemarks(doc, section, ctx) {
  const value = resolveField(section.source, ctx);
  if (!value) return;
  doc.font('Helvetica-Bold').fontSize(8).fillColor(MUTED).text((section.title || 'Remarks').toUpperCase(), PAGE_MARGIN, doc.y);
  doc.font('Helvetica').fontSize(10).fillColor(INK).text(value, PAGE_MARGIN, doc.y + 2, { width: doc.page.width - PAGE_MARGIN * 2 });
  doc.moveDown(0.6);
}

function renderSignatures(doc, section) {
  const labels = section.labels?.length ? section.labels : ['Signature'];
  if (doc.y > doc.page.height - PAGE_MARGIN - 90) doc.addPage();
  doc.moveDown(1.5);
  const sigY = doc.y;
  const gap = 30;
  const sigWidth = (doc.page.width - PAGE_MARGIN * 2 - gap * (labels.length - 1)) / labels.length;
  labels.forEach((label, i) => {
    const x = PAGE_MARGIN + i * (sigWidth + gap);
    doc.moveTo(x, sigY + 30).lineTo(x + sigWidth, sigY + 30).strokeColor(LINE).lineWidth(0.75).stroke();
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(label, x, sigY + 34);
  });
}

const SECTION_RENDERERS = {
  fieldGrid: renderFieldGrid,
  slitTable: renderSlitTable,
  thicknessGrid: renderThicknessGrid,
  highlightValue: renderHighlightValue,
  visualChecks: renderVisualChecks,
  otherParameters: renderOtherParameters,
  remarks: renderRemarks,
  signatures: renderSignatures,
  unitTable: renderUnitTable,
  unitSubpointGrid: renderUnitSubpointGrid,
  unitValueGrid: renderUnitValueGrid,
  unitCheckGrid: renderUnitCheckGrid,
};

function renderReport(doc, layout, ctx) {
  // ---------- Letterhead ----------
  const letterhead = layout.letterhead || {};
  doc.font('Helvetica-Bold').fontSize(19).fillColor(INK).text(letterhead.companyName || 'Company Name', PAGE_MARGIN, PAGE_MARGIN);
  if (letterhead.tagline) doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(letterhead.tagline, PAGE_MARGIN, doc.y + 1);
  if (letterhead.certification) doc.font('Helvetica-Oblique').fontSize(8).fillColor(MUTED).text(letterhead.certification, PAGE_MARGIN, doc.y + 1);

  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(INK)
    .text(ctx.inspection.inspection_no, PAGE_MARGIN, PAGE_MARGIN, { width: doc.page.width - PAGE_MARGIN * 2, align: 'right' });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(MUTED)
    .text(`Date: ${resolveField('inspection_datetime', ctx) || '—'}`, { width: doc.page.width - PAGE_MARGIN * 2, align: 'right' });
  doc.text(`Attempt: ${ctx.inspection.attempt_no}`, { width: doc.page.width - PAGE_MARGIN * 2, align: 'right' });

  doc.moveDown(1.2);
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(INK)
    .text(layout.title || 'Quality Inspection Report', PAGE_MARGIN, doc.y, { width: doc.page.width - PAGE_MARGIN * 2, align: 'center' });
  doc.moveDown(0.4);
  doc.moveTo(PAGE_MARGIN, doc.y).lineTo(doc.page.width - PAGE_MARGIN, doc.y).strokeColor(ACCENT).lineWidth(1.5).stroke();
  doc.moveDown(0.8);
  doc.x = PAGE_MARGIN;

  // ---------- Sections, in whatever order this customer's layout defines ----------
  const sections = layout.sections || [];
  sections.forEach((section) => {
    const renderer = SECTION_RENDERERS[section.type];
    if (!renderer) return; // unknown type - skip rather than fail the whole report
    renderer(doc, section, ctx, sections);
  });

  // ---------- Footer on every page ----------
  // Writing this close to the bottom edge is inside pdfkit's own bottom margin, so a plain
  // .text() call here reads as "content overflowed the page" and silently starts a new one -
  // zeroing the bottom margin for just this call keeps the footer from spawning extra blank
  // pages after the real content.
  const pageRange = doc.bufferedPageRange();
  const originalBottomMargin = doc.page.margins.bottom;
  for (let i = 0; i < pageRange.count; i += 1) {
    doc.switchToPage(pageRange.start + i);
    doc.page.margins.bottom = 0;
    doc
      .font('Helvetica')
      .fontSize(7)
      .fillColor(MUTED)
      .text(`Generated ${fmtDateTime(new Date())} — Tiveni Quality Management`, PAGE_MARGIN, doc.page.height - 26, {
        width: doc.page.width - PAGE_MARGIN * 2 - 60,
        align: 'left',
        lineBreak: false,
      });
    doc.text(`Page ${i + 1} of ${pageRange.count}`, doc.page.width - PAGE_MARGIN - 100, doc.page.height - 26, {
      width: 100,
      align: 'right',
      lineBreak: false,
    });
    doc.page.margins.bottom = originalBottomMargin;
  }
}

async function loadContext(inspectionId) {
  const inspection = await qualityInspectionRepository.findById(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  const [parameterResults, lot] = await Promise.all([
    qualityInspectionRepository.findParameterResults(inspection.id, inspection.attempt_no),
    qualityInspectionRepository.findMachinePlanningRow(inspection.machine_planning_id),
  ]);
  return { inspection, lot, parameterResults };
}

async function generateInspectionPdf(inspectionId, res) {
  const ctx = await loadContext(inspectionId);
  const reportType = ctx.inspection.stage === 'FPI' ? 'FPI_REPORT' : 'INSPECTION_REPORT';
  const template = await qualityReportTemplateRepository.resolveTemplate(ctx.inspection.machine_id, reportType);
  if (!template) throw ApiError.badRequest('No Quality Report template is configured');

  const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN, bufferPages: true, layout: template.layout_json.pageLayout === 'landscape' ? 'landscape' : 'portrait' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${ctx.inspection.inspection_no}.pdf"`);
  doc.pipe(res);
  renderReport(doc, template.layout_json, ctx);
  doc.end();
}

/** Renders a given (possibly unsaved) layout against the most recent real inspection for that
 * machine, so the template builder can show a live preview before saving. Falls back to the most
 * recent inspection overall when the machine has none yet. Streamed inline, not as a download. */
async function previewLayout(machineId, layoutJson, res) {
  const inspection =
    (machineId && (await qualityInspectionRepository.findLatestForPreview(machineId))) ||
    (await qualityInspectionRepository.findLatestForPreview(null));
  if (!inspection) throw ApiError.badRequest('No inspection exists yet to preview a report against');

  const [parameterResults, lot] = await Promise.all([
    qualityInspectionRepository.findParameterResults(inspection.id, inspection.attempt_no),
    qualityInspectionRepository.findMachinePlanningRow(inspection.machine_planning_id),
  ]);

  const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN, bufferPages: true, layout: layoutJson.pageLayout === 'landscape' ? 'landscape' : 'portrait' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="preview.pdf"');
  doc.pipe(res);
  renderReport(doc, layoutJson, { inspection, lot, parameterResults });
  doc.end();
}

module.exports = { generateInspectionPdf, previewLayout };
