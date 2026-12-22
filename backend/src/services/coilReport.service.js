const dayjs = require('dayjs');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const coilRepository = require('../repositories/coil.repository');
const warehouseRepository = require('../repositories/warehouse.repository');
const reportRepository = require('../repositories/report.repository');
const shiftRepository = require('../repositories/shift.repository');
const ApiError = require('../utils/ApiError');
const { computeProducedWeight } = require('../utils/producedWeight');

// Coil Consumption & Tracking report (main application). Data comes from the coil stock ledger
// maintained by coilStock.service.js.

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const pct = (num, den) => (den > 0 ? Math.round((num / den) * 1000) / 10 : null);
const csvIds = (v) =>
  String(v || '')
    .split(',')
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isInteger(x) && x > 0);

function parseFilters(q) {
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && dayjs(s).isValid();
  const from = isDate(q.from) ? q.from : null;
  const to = isDate(q.to) ? q.to : null;
  if ((from && !to) || (!from && to)) throw ApiError.badRequest('Choose both From and To dates');
  if (from && dayjs(to).isBefore(dayjs(from))) throw ApiError.badRequest('To date cannot be before From date');
  return {
    from,
    to,
    coilNo: String(q.coilNo || '').trim() || null,
    grade: String(q.grade || '').trim() || null,
    orderNo: String(q.orderNo || '').trim() || null,
    machineIds: csvIds(q.machineIds),
    shiftIds: csvIds(q.shiftIds),
  };
}

function statusOf(c) {
  if (Number(c.shortage_weight) > 0) return 'Over-consumed';
  if (Number(c.remaining_weight) <= 0 && Number(c.consumed_weight) > 0) return 'Exhausted';
  if (Number(c.consumed_weight) <= 0) return 'Unused';
  return 'In Use';
}

/** "FG · Rack A1": warehouse code, then the location's name (or its code when it has no name). */
const locationLabel = (warehouseCode, locationCode, locationName) =>
  locationCode ? [warehouseCode, locationName || locationCode].filter(Boolean).join(' · ') : null;

function shapeCoil(c) {
  const opening = round2(c.opening_weight);
  const additional = round2(c.additional_weight);
  const consumed = round2(c.consumed_weight);
  const available = round2(opening + additional);
  return {
    id: c.id,
    coilNo: c.coil_no,
    grade: c.grade,
    coilSize: c.coil_size,
    division: c.division,
    receivedAt: c.received_at,
    locationId: c.location_id ?? null,
    location: locationLabel(c.warehouse_code, c.location_code, c.location_name),
    lastActivityAt: c.last_activity_at,
    openingWeight: opening,
    additionalWeight: additional,
    totalAvailableWeight: available,
    consumedWeight: consumed,
    shortageWeight: round2(c.shortage_weight),
    remainingWeight: round2(c.remaining_weight),
    utilizationPct: pct(consumed, available),
    orderCount: Number(c.order_count) || 0,
    lineCount: Number(c.line_count) || 0,
    status: statusOf(c),
  };
}

async function getOptions() {
  const [grades, machines, shifts, locations] = await Promise.all([
    coilRepository.findGrades(),
    reportRepository.findMachines(),
    shiftRepository.findAll({ activeOnly: true }),
    warehouseRepository.findAllLocations({ activeOnly: true }),
  ]);
  return {
    grades,
    locations: locations.map((l) => ({ id: l.id, label: locationLabel(l.warehouse_code, l.location_code, l.location_name) })),
    machines: machines.map((m) => ({ id: m.id, machineCode: m.machine_code, machineName: m.machine_name })),
    shifts: shifts.map((s) => ({ id: s.id, shiftName: s.shift_name })),
  };
}

async function getReport(query) {
  const filters = parseFilters(query);
  const coils = (await coilRepository.findReportCoils(filters)).map(shapeCoil);
  const sum = (k) => round2(coils.reduce((s, c) => s + c[k], 0));
  const opening = sum('openingWeight');
  const additional = sum('additionalWeight');
  const consumed = sum('consumedWeight');
  const kpis = {
    totalCoils: coils.length,
    openingWeight: opening,
    additionalWeight: additional,
    consumedWeight: consumed,
    remainingWeight: sum('remainingWeight'),
    shortageWeight: sum('shortageWeight'),
    utilizationPct: pct(consumed, opening + additional),
    overConsumedCoils: coils.filter((c) => c.status === 'Over-consumed').length,
    exhaustedCoils: coils.filter((c) => c.status === 'Exhausted').length,
  };

  // Consumption trend: the chosen range, or the last 30 days when no range is set.
  const trendTo = filters.to || dayjs().format('YYYY-MM-DD');
  const trendFrom = filters.from || dayjs(trendTo).subtract(29, 'day').format('YYYY-MM-DD');
  const daily = await coilRepository.findDailyConsumption(
    coils.map((c) => c.id),
    trendFrom,
    trendTo
  );
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const trend = [];
  for (let d = dayjs(trendFrom); !d.isAfter(dayjs(trendTo)); d = d.add(1, 'day')) {
    const key = d.format('YYYY-MM-DD');
    trend.push({ day: key, label: d.format('DD MMM'), consumedWeight: round2(byDay.get(key)?.consumed || 0) });
  }

  const topCoils = [...coils]
    .filter((c) => c.consumedWeight > 0)
    .sort((a, b) => b.consumedWeight - a.consumedWeight)
    .slice(0, 10);

  return { filters, generatedAt: new Date().toISOString(), kpis, coils, trend, topCoils };
}

async function getCoilTrace(coilId) {
  const [coilRow] = await coilRepository.findReportCoils({ coilId: Number(coilId) });
  if (!coilRow) throw ApiError.notFound('Coil not found');
  const coil = shapeCoil(coilRow);
  const lines = (await coilRepository.findCoilLines(coil.id)).map((l) => ({
    lineId: l.id,
    coilNo: coil.coilNo,
    itemCode: l.item_code,
    itemName: l.item_name,
    orderNo: l.order_no,
    mainOrderNo: l.main_order_no,
    customerName: l.customer_name,
    lotNo: l.lot_no,
    machineCode: l.machine_code,
    machineName: l.machine_name,
    shiftName: l.shift_name,
    productionDate: l.production_end_at || l.production_start_at || null,
    status: l.production_status,
    plannedWeight: round2(l.quantity),
    producedQty: Number(l.produced_qty) || 0,
    producedWeight: round2(computeProducedWeight(l) || 0),
    consumedWeight: round2(l.applied || 0),
    shortageWeight: round2(l.shortage || 0),
    remainingAfter: l.balance_after != null ? round2(l.balance_after) : null,
    fgReceivedKg: l.fg_received_kg != null ? round2(l.fg_received_kg) : null,
    lineCoilWt: l.coil_wt != null ? round2(l.coil_wt) : null,
    mappedNow: l.coil_id === coil.id,
  }));
  const transactions = (await coilRepository.findTransactions(coil.id)).map((t) => ({
    id: t.id,
    type: t.txn_type,
    at: t.created_at,
    orderNo: t.order_no,
    itemCode: t.item_code,
    requestedWeight: round2(t.requested_weight),
    stockChange: round2(t.stock_change),
    shortageChange: round2(t.shortage_change),
    balanceAfter: round2(t.balance_after),
    remarks: t.remarks,
    user: t.created_by_name,
  }));
  return { coil, lines, transactions };
}

// ---------------------------------------------------------------- exports

const NAVY = 'FF0B2545';
const BORDER = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};
const COLS = [
  { header: 'Coil No', key: 'coilNo', width: 18, text: true },
  { header: 'Grade', key: 'grade', width: 14, text: true },
  { header: 'Opening (kg)', key: 'openingWeight', width: 13 },
  { header: 'Additional (kg)', key: 'additionalWeight', width: 14 },
  { header: 'Consumed (kg)', key: 'consumedWeight', width: 14 },
  { header: 'Remaining (kg)', key: 'remainingWeight', width: 14 },
  { header: 'Utilization %', key: 'utilizationPct', width: 12, pct: true },
  { header: 'Orders', key: 'orderCount', width: 8 },
  { header: 'Status', key: 'status', width: 14, text: true },
  { header: 'Location', key: 'location', width: 18, text: true },
];
const fmt = (v, d = 0) => (v == null ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: d }));
const filterText = (f) =>
  [
    f.from ? `${dayjs(f.from).format('DD MMM YYYY')} – ${dayjs(f.to).format('DD MMM YYYY')}` : 'All dates',
    f.coilNo && `Coil: ${f.coilNo}`,
    f.grade && `Grade: ${f.grade}`,
    f.orderNo && `Order: ${f.orderNo}`,
  ]
    .filter(Boolean)
    .join('  ·  ');

async function exportReport(format, query, res) {
  if (!['xlsx', 'pdf'].includes(format)) throw ApiError.badRequest('format must be xlsx or pdf');
  const data = await getReport(query);
  const k = data.kpis;
  const kpiRows = [
    ['Total Coils', fmt(k.totalCoils)],
    ['Opening Stock (kg)', fmt(k.openingWeight)],
    ['Additional Stock (kg)', fmt(k.additionalWeight)],
    ['Consumed (kg)', fmt(k.consumedWeight)],
    ['Available / Remaining (kg)', fmt(k.remainingWeight)],
    ['Overall Utilization', k.utilizationPct == null ? '—' : `${k.utilizationPct}%`],
  ];
  const name = `coil-consumption-report_${dayjs().format('YYYYMMDD')}`;

  if (format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Triveni Steel ERP';
    const sheet = wb.addWorksheet('Coil Consumption');
    sheet.getCell('A1').value = 'Coil Consumption & Tracking Report';
    sheet.getCell('A1').font = { bold: true, size: 14, color: { argb: NAVY } };
    sheet.getCell('A2').value = filterText(data.filters);
    sheet.getCell('A2').font = { size: 10, color: { argb: 'FF64748B' } };
    kpiRows.forEach(([l, v], i) => {
      sheet.getCell(`A${4 + i}`).value = l;
      sheet.getCell(`A${4 + i}`).font = { bold: true };
      sheet.getCell(`B${4 + i}`).value = v;
    });
    const hr = 4 + kpiRows.length + 1;
    COLS.forEach((c, i) => {
      sheet.getColumn(i + 1).width = Math.max(c.width, i === 0 ? 26 : c.width);
      const cell = sheet.getRow(hr).getCell(i + 1);
      cell.value = c.header;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
      cell.border = BORDER;
    });
    data.coils.forEach((r, ri) => {
      COLS.forEach((c, ci) => {
        const cell = sheet.getRow(hr + 1 + ri).getCell(ci + 1);
        cell.value = c.text ? (r[c.key] ?? '') : r[c.key] == null ? null : Number(r[c.key]);
        cell.border = BORDER;
        if (c.pct) cell.numFmt = '0.0"%"';
        else if (!c.text) cell.numFmt = '#,##0.##';
      });
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.xlsx"`);
    await wb.xlsx.write(res);
    return res.end();
  }

  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 32, bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${name}.pdf"`);
  doc.pipe(res);
  const W = doc.page.width;
  doc.rect(0, 0, W, 58).fill('#0b2545');
  doc.fillColor('#fff').font('Helvetica-Bold').fontSize(15).text('Coil Consumption & Tracking Report', 32, 16, { lineBreak: false });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#bcd2f5')
    .text(`Triveni Steel ERP  ·  ${filterText(data.filters)}`, 32, 37, { lineBreak: false });
  let y = 74;
  const boxW = (W - 64 - 5 * 8) / 6;
  kpiRows.forEach(([l, v], i) => {
    const x = 32 + i * (boxW + 8);
    doc.roundedRect(x, y, boxW, 44, 5).lineWidth(0.7).fillAndStroke('#f7f9fc', '#d6dde8');
    doc
      .fillColor('#5b6474')
      .font('Helvetica')
      .fontSize(7.2)
      .text(l.toUpperCase(), x + 7, y + 8, { width: boxW - 14, lineBreak: false, ellipsis: true });
    doc
      .fillColor('#0b2545')
      .font('Helvetica-Bold')
      .fontSize(12.5)
      .text(String(v), x + 7, y + 22, { width: boxW - 14, lineBreak: false });
  });
  y += 60;
  const widths = COLS.map((c) => c.width);
  const scale = (W - 64) / widths.reduce((a, b) => a + b, 0);
  const ws = widths.map((w) => w * scale);
  const header = () => {
    doc.rect(32, y, W - 64, 18).fill('#0b2545');
    let x = 32;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#fff');
    COLS.forEach((c, i) => {
      doc.text(c.header, x + 4, y + 5, { width: ws[i] - 8, align: c.text ? 'left' : 'right', lineBreak: false });
      x += ws[i];
    });
    y += 18;
  };
  header();
  data.coils.forEach((r, ri) => {
    if (y + 16 > doc.page.height - 40) {
      doc.addPage();
      y = 32;
      header();
    }
    if (ri % 2) doc.rect(32, y, W - 64, 16).fill('#f7f9fc');
    let x = 32;
    COLS.forEach((c, i) => {
      const v = c.text ? (r[c.key] ?? '') : c.pct ? (r[c.key] == null ? '—' : `${r[c.key]}%`) : fmt(r[c.key]);
      const color = c.key === 'status' && r.status === 'Over-consumed' ? '#dc2626' : '#1f2937';
      doc
        .font(c.key === 'coilNo' ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(7.8)
        .fillColor(color)
        .text(String(v), x + 4, y + 4, { width: ws[i] - 8, align: c.text ? 'left' : 'right', lineBreak: false, ellipsis: true });
      x += ws[i];
    });
    y += 16;
  });
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b');
    doc.text(`Generated ${dayjs().format('DD MMM YYYY, hh:mm A')}`, 32, doc.page.height - 22, { lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, W - 132, doc.page.height - 22, { width: 100, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
  doc.end();
  return undefined;
}

module.exports = { getOptions, getReport, getCoilTrace, exportReport };
