const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const dayjs = require('dayjs');
const reportService = require('./report.service');
const ApiError = require('../utils/ApiError');

// Excel / PDF exports of the two reports - built from exactly the same payload the screen shows
// (report.service.js), so an export always matches what the user was looking at.

const NAVY = '0B2545';
const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2545' } };
const HEADER_FONT = { bold: true, color: { argb: 'FFFFFFFF' } };
const THIN = { style: 'thin', color: { argb: 'FFCBD5E1' } };
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
const GROUP_LABEL = { shift: 'Shift-wise', day: 'Daily', week: 'Weekly' };

const num = (v, d = 0) => (v == null ? '' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: 0 }));
const pctText = (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`);
const hrs = (min) => (min == null ? '' : `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`);

// ---- Column definitions shared by Excel and PDF --------------------------------------------
const PROD_COLS = [
  { header: 'Planned (kg)', key: 'plannedKg', num: 0, width: 14 },
  { header: 'Produced (kg)', key: 'producedKg', num: 0, width: 14 },
  { header: 'Achievement %', key: 'achievementPct', pct: true, width: 13 },
  { header: 'Shortfall (kg)', key: 'shortfallKg', num: 0, width: 14 },
  { header: 'Deviation (kg)', key: 'deviationKg', num: 0, width: 14 },
  { header: 'Efficiency %', key: 'efficiencyPct', pct: true, width: 12 },
  { header: 'Sheets / Slits', key: 'producedSheets', num: 0, width: 13 },
  { header: 'Lines Planned', key: 'plannedLines', num: 0, width: 12 },
];
const RUN_COLS = [
  { header: 'Available', key: 'availableMinutes', time: true, width: 12 },
  { header: 'Run Time', key: 'runningMinutes', time: true, width: 12 },
  { header: 'Idle', key: 'idleMinutes', time: true, width: 11 },
  { header: 'Downtime', key: 'downtimeMinutes', time: true, width: 12 },
  { header: 'Setup', key: 'setupMinutes', time: true, width: 11 },
  { header: 'Utilization %', key: 'utilizationPct', pct: true, width: 12 },
  { header: 'Availability %', key: 'availabilityPct', pct: true, width: 13 },
  { header: 'Events', key: 'downtimeEvents', num: 0, width: 9 },
  { header: 'Longest', key: 'longestDowntimeMinutes', time: true, width: 11 },
];

const machineCol = { header: 'Machine', key: 'machineCode', width: 18, text: true };
const periodCol = { header: 'Period', key: 'periodLabel', width: 24, text: true };
const shiftCol = { header: 'Shift', key: 'shiftName', width: 14, text: true };

function excelValue(col, row) {
  const v = row[col.key];
  if (col.text) return v ?? '';
  if (v == null) return null;
  if (col.time) return Math.round(Number(v)); // minutes - number format adds "min"
  return Number(v);
}

function pdfValue(col, row) {
  const v = row[col.key];
  if (col.text) return v ?? '';
  if (col.pct) return pctText(v);
  if (col.time) return hrs(v);
  return num(v, col.num ?? 0);
}

function filterLine(f) {
  return `${dayjs(f.from).format('DD MMM YYYY')} – ${dayjs(f.to).format('DD MMM YYYY')}  ·  ${GROUP_LABEL[f.groupBy]}  ·  ${f.machines.join(', ')}  ·  ${f.shifts.join(', ')}`;
}

// ---- Excel ----------------------------------------------------------------------------------
function addTableSheet(workbook, name, title, filters, cols, rows) {
  const sheet = workbook.addWorksheet(name);
  sheet.getCell('A1').value = title;
  sheet.getCell('A1').font = { bold: true, size: 14, color: { argb: `FF${NAVY}` } };
  sheet.getCell('A2').value = filterLine(filters);
  sheet.getCell('A2').font = { size: 10, color: { argb: 'FF64748B' } };
  const header = sheet.getRow(4);
  cols.forEach((c, i) => {
    sheet.getColumn(i + 1).width = c.width;
    const cell = header.getCell(i + 1);
    cell.value = c.time ? `${c.header} (min)` : c.header;
    cell.font = HEADER_FONT;
    cell.fill = HEADER_FILL;
    cell.border = BORDER;
    cell.alignment = { vertical: 'middle', wrapText: true };
  });
  header.height = 30;
  rows.forEach((r, ri) => {
    const row = sheet.getRow(5 + ri);
    cols.forEach((c, ci) => {
      const cell = row.getCell(ci + 1);
      cell.value = excelValue(c, r);
      cell.border = BORDER;
      if (c.pct) cell.numFmt = '0.0"%"';
      else if (!c.text) cell.numFmt = '#,##0';
    });
  });
  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  return sheet;
}

function addSummarySheet(workbook, title, filters, kpiRows) {
  const sheet = workbook.addWorksheet('Summary');
  sheet.getColumn(1).width = 32;
  sheet.getColumn(2).width = 22;
  sheet.getCell('A1').value = title;
  sheet.getCell('A1').font = { bold: true, size: 15, color: { argb: `FF${NAVY}` } };
  sheet.getCell('A2').value = filterLine(filters);
  sheet.getCell('A2').font = { size: 10, color: { argb: 'FF64748B' } };
  sheet.getCell('A3').value = `Generated ${dayjs().format('DD MMM YYYY, hh:mm A')}`;
  sheet.getCell('A3').font = { size: 9, color: { argb: 'FF94A3B8' } };
  kpiRows.forEach(([label, value], i) => {
    const row = sheet.getRow(5 + i);
    row.getCell(1).value = label;
    row.getCell(1).font = { bold: true };
    row.getCell(2).value = value;
    row.getCell(1).border = BORDER;
    row.getCell(2).border = BORDER;
  });
}

function productionKpiRows(k) {
  return [
    ['Planned Quantity (kg)', num(k.plannedKg)],
    ['Produced Quantity (kg)', num(k.producedKg)],
    ['Target Achievement', pctText(k.achievementPct)],
    ['Shortfall (kg)', num(k.shortfallKg)],
    ['Production Efficiency', pctText(k.efficiencyPct)],
    ['Produced Sheets / Slits (Nos)', num(k.producedSheets)],
    ['Lines Planned / Completed', `${k.plannedLines} / ${k.completedLines}`],
  ];
}

function runtimeKpiRows(k) {
  return [
    ['Total Available Time', hrs(k.availableMinutes)],
    ['Actual Run Time', hrs(k.runningMinutes)],
    ['Idle Time', hrs(k.idleMinutes)],
    ['Downtime', hrs(k.downtimeMinutes)],
    ['Setup / Changeover', hrs(k.setupMinutes)],
    ['Machine Utilization', pctText(k.utilizationPct)],
    ['Availability', pctText(k.availabilityPct)],
    ['Downtime Events', num(k.downtimeEvents)],
    ['Mean Time To Repair', k.mttrMinutes != null ? hrs(k.mttrMinutes) : '—'],
  ];
}

async function writeExcel(type, data, res) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Triveni Steel ERP';
  workbook.created = new Date();
  if (type === 'production') {
    const title = 'Production Report';
    addSummarySheet(workbook, title, data.filters, productionKpiRows(data.kpis));
    addTableSheet(workbook, 'By Period', `${title} – by period`, data.filters, [periodCol, ...PROD_COLS], data.trend);
    addTableSheet(workbook, 'By Machine', `${title} – by machine`, data.filters, [machineCol, ...PROD_COLS], data.byMachine);
    addTableSheet(workbook, 'By Shift', `${title} – by shift`, data.filters, [shiftCol, ...PROD_COLS], data.byShift);
    addTableSheet(workbook, 'Details', `${title} – period × machine`, data.filters, [periodCol, machineCol, ...PROD_COLS], data.details);
  } else {
    const title = 'Machine Run Time & Downtime Report';
    addSummarySheet(workbook, title, data.filters, runtimeKpiRows(data.kpis));
    addTableSheet(workbook, 'By Period', `${title} – by period`, data.filters, [periodCol, ...RUN_COLS], data.trend);
    addTableSheet(workbook, 'By Machine', `${title} – by machine`, data.filters, [machineCol, ...RUN_COLS], data.byMachine);
    addTableSheet(workbook, 'By Shift', `${title} – by shift`, data.filters, [shiftCol, ...RUN_COLS], data.byShift);
    addTableSheet(
      workbook,
      'Downtime Reasons',
      `${title} – downtime reasons`,
      data.filters,
      [
        { header: 'Reason', key: 'reason', width: 26, text: true },
        { header: 'Duration', key: 'minutes', time: true, width: 12 },
        { header: 'Events', key: 'events', num: 0, width: 9 },
        { header: 'Share %', key: 'sharePct', pct: true, width: 10 },
        { header: 'Machines', key: 'machinesText', width: 40, text: true },
      ],
      data.reasons.map((r) => ({ ...r, machinesText: r.machines.join(', ') }))
    );
    addTableSheet(workbook, 'Details', `${title} – period × machine`, data.filters, [periodCol, machineCol, ...RUN_COLS], data.details);
  }
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName(type, data.filters)}.xlsx"`);
  await workbook.xlsx.write(res);
  res.end();
}

// ---- PDF ------------------------------------------------------------------------------------
const MARGIN = 32;

function pdfHeader(doc, title, filters) {
  doc.rect(0, 0, doc.page.width, 58).fill(`#${NAVY}`);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(15).text(title, MARGIN, 16, { lineBreak: false });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#bcd2f5')
    .text(`Triveni Steel ERP  ·  ${filterLine(filters)}`, MARGIN, 37, {
      width: doc.page.width - MARGIN * 2,
      lineBreak: false,
      ellipsis: true,
    });
  doc.fillColor('#1f2937');
  doc.y = 74;
}

function pdfFooter(doc) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Writing below the bottom margin would make PDFKit start a new page - lift the margin first.
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 22;
    doc
      .moveTo(MARGIN, y - 6)
      .lineTo(doc.page.width - MARGIN, y - 6)
      .lineWidth(0.4)
      .strokeColor('#d6dde8')
      .stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b');
    doc.text(`Triveni Steel ERP  ·  Generated ${dayjs().format('DD MMM YYYY, hh:mm A')}`, MARGIN, y, { lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, doc.page.width - MARGIN - 100, y, { width: 100, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
}

function pdfKpis(doc, items) {
  const width = doc.page.width - MARGIN * 2;
  const perRow = Math.min(items.length, 5);
  const gap = 8;
  const boxW = (width - gap * (perRow - 1)) / perRow;
  const boxH = 44;
  const top = doc.y;
  items.forEach(([label, value], i) => {
    const x = MARGIN + (i % perRow) * (boxW + gap);
    const y = top + Math.floor(i / perRow) * (boxH + gap);
    doc.roundedRect(x, y, boxW, boxH, 5).lineWidth(0.7).fillAndStroke('#f7f9fc', '#d6dde8');
    doc
      .fillColor('#5b6474')
      .font('Helvetica')
      .fontSize(7.5)
      .text(label.toUpperCase(), x + 8, y + 8, { width: boxW - 16, lineBreak: false, ellipsis: true });
    doc
      .fillColor(`#${NAVY}`)
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(String(value), x + 8, y + 22, { width: boxW - 16, lineBreak: false, ellipsis: true });
  });
  doc.y = top + Math.ceil(items.length / perRow) * (boxH + gap) + 6;
  doc.fillColor('#1f2937');
}

const PAGE_BOTTOM = (doc) => doc.page.height - 40;

function pdfSection(doc, title) {
  if (doc.y > PAGE_BOTTOM(doc) - 70) {
    doc.addPage();
    doc.y = MARGIN;
  }
  const y = doc.y + 4;
  doc.font('Helvetica-Bold').fontSize(11).fillColor(`#${NAVY}`).text(title, MARGIN, y, { lineBreak: false });
  doc.y = y + 18;
  doc.fillColor('#1f2937');
}

/** Simple paginating table; `barKey` draws a small threshold-coloured bar under a percentage column. */
function pdfTable(doc, cols, rows, { barKey, good = 95, warn = 80 } = {}) {
  const width = doc.page.width - MARGIN * 2;
  const totalW = cols.reduce((s, c) => s + c.width, 0);
  const widths = cols.map((c) => (c.width * width) / totalW);
  const rowH = 16;
  let y = doc.y;
  const drawHeader = () => {
    doc.rect(MARGIN, y, width, rowH + 2).fill(`#${NAVY}`);
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#ffffff');
    let x = MARGIN;
    cols.forEach((c, i) => {
      doc.text(c.header, x + 4, y + 5, { width: widths[i] - 8, align: c.text ? 'left' : 'right', lineBreak: false, ellipsis: true });
      x += widths[i];
    });
    y += rowH + 2;
  };
  drawHeader();
  rows.forEach((r, ri) => {
    if (y + rowH > PAGE_BOTTOM(doc)) {
      doc.addPage();
      y = MARGIN;
      drawHeader();
    }
    if (ri % 2 === 1) doc.rect(MARGIN, y, width, rowH).fill('#f7f9fc');
    let x = MARGIN;
    cols.forEach((c, i) => {
      if (barKey && c.key === barKey && r[c.key] != null) {
        const v = Math.max(0, Math.min(100, Number(r[c.key])));
        const color = v >= good ? '#16a34a' : v >= warn ? '#d97706' : '#dc2626';
        doc.rect(x + 4, y + 12.5, ((widths[i] - 8) * v) / 100, 2).fill(color);
      }
      doc
        .font(c.text ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(7.8)
        .fillColor('#1f2937');
      doc.text(pdfValue(c, r), x + 4, y + 3.5, {
        width: widths[i] - 8,
        align: c.text ? 'left' : 'right',
        lineBreak: false,
        ellipsis: true,
      });
      x += widths[i];
    });
    doc
      .moveTo(MARGIN, y + rowH)
      .lineTo(MARGIN + width, y + rowH)
      .lineWidth(0.4)
      .strokeColor('#e2e8f0')
      .stroke();
    y += rowH;
  });
  if (!rows.length) {
    doc
      .font('Helvetica-Oblique')
      .fontSize(8)
      .fillColor('#64748b')
      .text('No data for the selected filters.', MARGIN + 4, y + 4, { lineBreak: false });
    y += rowH;
  }
  doc.y = y + 12;
}

function writePdf(type, data, res) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: MARGIN, bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName(type, data.filters)}.pdf"`);
  doc.pipe(res);
  const k = data.kpis;
  if (type === 'production') {
    pdfHeader(doc, 'Production Report', data.filters);
    pdfKpis(doc, [
      ['Planned (kg)', num(k.plannedKg)],
      ['Produced (kg)', num(k.producedKg)],
      ['Target Achievement', pctText(k.achievementPct)],
      ['Shortfall (kg)', num(k.shortfallKg)],
      ['Production Efficiency', pctText(k.efficiencyPct)],
    ]);
    pdfSection(doc, 'Machine-wise production');
    pdfTable(doc, [machineCol, ...PROD_COLS.slice(0, 7)], data.byMachine, { barKey: 'achievementPct' });
    pdfSection(doc, 'Shift-wise production');
    pdfTable(doc, [shiftCol, ...PROD_COLS.slice(0, 7)], data.byShift, { barKey: 'achievementPct' });
    pdfSection(doc, `${GROUP_LABEL[data.filters.groupBy]} trend`);
    pdfTable(doc, [periodCol, ...PROD_COLS.slice(0, 7)], data.trend, { barKey: 'achievementPct' });
    if (data.highlights.shortfalls.length) {
      pdfSection(doc, 'Largest production shortfalls');
      pdfTable(doc, [periodCol, machineCol, ...PROD_COLS.slice(0, 4)], data.highlights.shortfalls);
    }
  } else {
    pdfHeader(doc, 'Machine Run Time & Downtime Report', data.filters);
    pdfKpis(doc, [
      ['Available Time', hrs(k.availableMinutes)],
      ['Run Time', hrs(k.runningMinutes)],
      ['Downtime', hrs(k.downtimeMinutes)],
      ['Idle Time', hrs(k.idleMinutes)],
      ['Utilization', pctText(k.utilizationPct)],
    ]);
    pdfSection(doc, 'Machine-wise run time & downtime');
    pdfTable(doc, [machineCol, ...RUN_COLS], data.byMachine, { barKey: 'utilizationPct', good: 75, warn: 50 });
    pdfSection(doc, 'Downtime by reason');
    pdfTable(
      doc,
      [
        { header: 'Reason', key: 'reason', width: 24, text: true },
        { header: 'Duration', key: 'minutes', time: true, width: 12 },
        { header: 'Events', key: 'events', num: 0, width: 9 },
        { header: 'Share %', key: 'sharePct', pct: true, width: 10 },
        { header: 'Machines', key: 'machinesText', width: 50, text: true },
      ],
      data.reasons.map((r) => ({ ...r, machinesText: r.machines.join(', ') }))
    );
    pdfSection(doc, 'Shift-wise run time & downtime');
    pdfTable(doc, [shiftCol, ...RUN_COLS], data.byShift, { barKey: 'utilizationPct', good: 75, warn: 50 });
    pdfSection(doc, `${GROUP_LABEL[data.filters.groupBy]} trend`);
    pdfTable(doc, [periodCol, ...RUN_COLS], data.trend, { barKey: 'utilizationPct', good: 75, warn: 50 });
  }
  pdfFooter(doc);
  doc.end();
}

function fileName(type, f) {
  return `${type === 'production' ? 'production-report' : 'machine-runtime-downtime-report'}_${f.from}_to_${f.to}_${f.groupBy}`;
}

async function exportReport(type, format, query, res) {
  if (!['production', 'runtime'].includes(type)) throw ApiError.badRequest('Unknown report type');
  if (!['xlsx', 'pdf'].includes(format)) throw ApiError.badRequest('format must be xlsx or pdf');
  const data = type === 'production' ? await reportService.getProductionReport(query) : await reportService.getRuntimeReport(query);
  if (format === 'xlsx') return writeExcel(type, data, res);
  return writePdf(type, data, res);
}

module.exports = { exportReport };
