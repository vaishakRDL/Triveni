const dayjs = require('dayjs');
const isoWeek = require('dayjs/plugin/isoWeek');
const reportRepository = require('../repositories/report.repository');
const shiftRepository = require('../repositories/shift.repository');
const ApiError = require('../utils/ApiError');
const { computeProducedWeight } = require('../utils/producedWeight');
const { shiftWindow, SETUP_REASON_NAME, clampPercent } = require('./machineInsights.service');

dayjs.extend(isoWeek);

// ---------------------------------------------------------------------------------------------
// Reports module - Production Report and Machine Run Time & Downtime Report.
//
// Every figure is built from the same rules the live Dashboard / Machine Details page use
// (machineInsights.service.js#computeRuntimeForWindow), applied per machine per shift window:
//   - Available  = the shift window's length (clipped at "now" for a shift still in progress)
//   - Running    = overlap of each line's Start/Stop/Resume run window with the shift window
//   - Downtime   = downtime events that started in the window (clipped at the window end);
//                  the "Changeover / Setup" reason is reported separately as Setup
//   - Idle       = Available - Running - Downtime - Setup (never negative)
// Production is credited to the shift it actually happened in: each Produced Sheets / Slits change
// in the audit trail (manual save, MQTT / JSON reading, Reset) contributes its delta to the window
// containing its timestamp - so summing shifts / days / weeks never counts the same output twice.
// The kg for a delta uses the same produced-weight formula as everywhere else (utils/producedWeight).
// Planned = lines scheduled to that machine for that date + shift (schedule_date + shift_id).
// ---------------------------------------------------------------------------------------------

const MAX_RANGE_DAYS = 92;
const GROUP_BY = ['shift', 'day', 'week'];

const toDate = (s) => new Date(String(s).replace(' ', 'T'));
const minutesBetween = (a, b) => Math.max(0, (b.getTime() - a.getTime()) / 60000);
const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;
const pct = (num, den) => (den > 0 ? round1((num / den) * 100) : null);
const csvIds = (v) =>
  String(v || '')
    .split(',')
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isInteger(x) && x > 0);

function parseValue(json) {
  if (json == null) return null;
  if (typeof json === 'object') return json;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Validates and normalises the query string shared by every report endpoint. */
function parseFilters(query) {
  const from = String(query.from || '').trim();
  const to = String(query.to || '').trim();
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && dayjs(s).isValid();
  if (!isDate(from) || !isDate(to)) throw ApiError.badRequest('From and To dates are required (YYYY-MM-DD)');
  if (dayjs(to).isBefore(dayjs(from))) throw ApiError.badRequest('To date cannot be before From date');
  if (dayjs(to).diff(dayjs(from), 'day') + 1 > MAX_RANGE_DAYS) {
    throw ApiError.badRequest(`Please choose a range of at most ${MAX_RANGE_DAYS} days`);
  }
  const groupBy = GROUP_BY.includes(query.groupBy) ? query.groupBy : 'day';
  return { from, to, groupBy, machineIds: csvIds(query.machineIds), shiftIds: csvIds(query.shiftIds) };
}

function periodOf(groupBy, date, shift) {
  const d = dayjs(date);
  if (groupBy === 'shift')
    return { key: `${date}|${shift.id}`, label: `${d.format('DD MMM')} · ${shift.shift_name}`, sort: `${date}|${shift.start_time}` };
  if (groupBy === 'week') {
    const start = d.startOf('isoWeek');
    const end = start.add(6, 'day');
    return {
      key: start.format('YYYY-MM-DD'),
      label: `Wk ${start.isoWeek()} (${start.format('DD MMM')}–${end.format('DD MMM')})`,
      sort: start.format('YYYY-MM-DD'),
    };
  }
  return { key: date, label: d.format('DD MMM YYYY'), sort: date };
}

const emptyMetrics = () => ({
  plannedKg: 0,
  plannedLines: 0,
  completedLines: 0,
  producedKg: 0,
  producedSheets: 0,
  unweighedSheets: 0,
  availableMinutes: 0,
  runningMinutes: 0,
  idleMinutes: 0,
  downtimeMinutes: 0,
  setupMinutes: 0,
  downtimeEvents: 0,
  longestDowntimeMinutes: 0,
  idealCapacitySheets: 0, // Σ ideal rate × running hours - denominator of Production Efficiency
});

function addInto(target, m) {
  for (const k of Object.keys(target)) {
    if (k === 'longestDowntimeMinutes') target[k] = Math.max(target[k], m[k]);
    else target[k] += m[k];
  }
  return target;
}

/** Derived, display-ready figures for an accumulated metrics object. */
function finish(m) {
  const plannedKg = round2(m.plannedKg);
  const producedKg = round2(m.producedKg);
  const available = Math.round(m.availableMinutes);
  const running = Math.round(m.runningMinutes);
  return {
    plannedKg,
    producedKg,
    producedSheets: Math.round(m.producedSheets),
    unweighedSheets: Math.round(m.unweighedSheets),
    plannedLines: m.plannedLines,
    completedLines: m.completedLines,
    // Achievement can exceed 100% (over-production is real data); null when nothing was planned.
    achievementPct: pct(m.producedKg, m.plannedKg),
    shortfallKg: round2(Math.max(0, m.plannedKg - m.producedKg)),
    deviationKg: round2(m.producedKg - m.plannedKg),
    // Production Efficiency = actual output rate vs the machines' ideal Production Rate while running
    // (the Performance factor of OEE), capped at 100% like the Dashboard.
    efficiencyPct: m.idealCapacitySheets > 0 ? clampPercent(round1((m.producedSheets / m.idealCapacitySheets) * 100)) : null,
    availableMinutes: available,
    runningMinutes: running,
    idleMinutes: Math.round(m.idleMinutes),
    downtimeMinutes: Math.round(m.downtimeMinutes),
    setupMinutes: Math.round(m.setupMinutes),
    downtimeEvents: m.downtimeEvents,
    longestDowntimeMinutes: Math.round(m.longestDowntimeMinutes),
    utilizationPct: available > 0 ? clampPercent(pct(running, available)) : null,
    // Availability (OEE definition): running / (available - setup).
    availabilityPct: available - m.setupMinutes > 0 ? clampPercent(pct(running, available - m.setupMinutes)) : null,
    mttrMinutes: m.downtimeEvents > 0 ? round1(m.downtimeMinutes / m.downtimeEvents) : null,
  };
}

/**
 * The shared engine: loads everything for the range once, then produces one metrics cell per
 * (period x machine x shift) plus the downtime events and per-line production used by the
 * reports and the drill-down.
 */
async function compute(filters, now = new Date()) {
  const [machines, allShifts] = await Promise.all([
    reportRepository.findMachines(filters.machineIds),
    shiftRepository.findAll({ activeOnly: true }),
  ]);
  const shifts = filters.shiftIds.length ? allShifts.filter((s) => filters.shiftIds.includes(s.id)) : allShifts;
  const machineIds = machines.map((m) => m.id);
  const machineById = new Map(machines.map((m) => [m.id, m]));

  // Every shift window in the range.
  const windows = [];
  for (let d = dayjs(filters.from); !d.isAfter(dayjs(filters.to)); d = d.add(1, 'day')) {
    const date = d.format('YYYY-MM-DD');
    for (const shift of shifts) {
      const { windowStart, windowEnd } = shiftWindow(date, shift);
      windows.push({
        date,
        shift,
        start: toDate(windowStart),
        end: toDate(windowEnd),
        startStr: windowStart,
        endStr: windowEnd,
        period: periodOf(filters.groupBy, date, shift),
      });
    }
  }
  if (!windows.length || !machineIds.length) return { machines, shifts, cells: [], events: [], lineProduction: [] };

  const rangeStart = windows.reduce((a, w) => (w.startStr < a ? w.startStr : a), windows[0].startStr);
  const rangeEnd = windows.reduce((a, w) => (w.endStr > a ? w.endStr : a), windows[0].endStr);

  const [planned, running, changes, logs] = await Promise.all([
    reportRepository.findPlannedLines(machineIds, filters.from, filters.to),
    reportRepository.findRunningLines(machineIds, rangeStart, rangeEnd),
    reportRepository.findProducedQtyChanges(rangeStart, rangeEnd),
    reportRepository.findDowntimeLogs(machineIds, rangeStart, rangeEnd),
  ]);

  // Produced-qty changes -> per-line deltas with timestamps. The first change of a line in the
  // range uses its own old value as the baseline; later ones use the previous new value. Negative
  // deltas (a Reset back to 0) are kept so net production stays exact.
  const lines = await reportRepository.findLinesByIds([...new Set(changes.map((c) => Number(c.record_id)))], machineIds);
  const lineById = new Map(lines.map((l) => [l.id, l]));
  const lastQty = new Map();
  const deltas = [];
  for (const c of changes) {
    const line = lineById.get(Number(c.record_id));
    if (!line) continue;
    const newQty = Number(parseValue(c.new_value)?.produced_qty);
    if (!Number.isFinite(newQty)) continue;
    const oldQty = Number(parseValue(c.old_value)?.produced_qty);
    const base = lastQty.has(line.id) ? lastQty.get(line.id) : Number.isFinite(oldQty) ? oldQty : 0;
    lastQty.set(line.id, newQty);
    const delta = newQty - base;
    if (!delta) continue;
    const machine = machineById.get(line.machine_id);
    const kg = computeProducedWeight({ ...line, machine_type: machine?.machine_type, produced_qty: Math.abs(delta) });
    deltas.push({
      line,
      machineId: line.machine_id,
      at: toDate(c.created_at),
      sheets: delta,
      kg: kg == null ? null : Math.sign(delta) * kg,
    });
  }

  // Credit every production change to a shift window: the one containing its timestamp, or - for a
  // late entry saved between shifts (e.g. after an 18:00 shift end, before the 20:00 start) - the
  // shift that ended most recently before it. Without this, counts saved after shift end would be
  // silently dropped from the report.
  const ordered = windows.map((w, i) => ({ w, i })).sort((x, y) => x.w.start - y.w.start);
  for (const d of deltas) {
    let idx = -1;
    for (const { w, i } of ordered) {
      if (w.start > d.at) break;
      idx = i; // latest window that has started by d.at (contains it, or ended before it)
    }
    d.windowIdx = idx;
  }

  const groupBy = (arr, key) => {
    const map = new Map();
    for (const x of arr) {
      if (!map.has(x[key])) map.set(x[key], []);
      map.get(x[key]).push(x);
    }
    return map;
  };
  const logsBy = groupBy(logs, 'machine_id');
  const runningBy = groupBy(running, 'machine_id');
  const deltasBy = groupBy(deltas, 'machineId');
  const plannedBy = groupBy(planned, 'machine_id');

  const cells = [];
  const events = [];
  const lineProduction = new Map(); // lineId -> { line, sheets, kg, unweighed }

  for (const [wi, w] of windows.entries()) {
    const elapsedEnd = now < w.end ? now : w.end;
    const elapsed = w.start < elapsedEnd ? minutesBetween(w.start, elapsedEnd) : 0;
    for (const machine of machines) {
      const m = emptyMetrics();
      m.availableMinutes = elapsed;

      for (const log of logsBy.get(machine.id) || []) {
        const start = toDate(log.started_at);
        if (start < w.start || start >= w.end) continue;
        const end = log.ended_at ? toDate(log.ended_at) : now;
        const clippedEnd = end > elapsedEnd ? elapsedEnd : end;
        const minutes = start < clippedEnd ? minutesBetween(start, clippedEnd) : 0;
        const isSetup = log.reason_name === SETUP_REASON_NAME;
        if (isSetup) m.setupMinutes += minutes;
        else {
          m.downtimeMinutes += minutes;
          m.downtimeEvents += 1;
          m.longestDowntimeMinutes = Math.max(m.longestDowntimeMinutes, minutes);
        }
        events.push({
          id: log.id,
          machineId: machine.id,
          machineCode: machine.machine_code,
          date: w.date,
          shiftId: w.shift.id,
          shiftName: w.shift.shift_name,
          periodKey: w.period.key,
          reason: log.reason_name,
          isSetup,
          startedAt: log.started_at,
          endedAt: log.ended_at,
          ongoing: !log.ended_at,
          minutes: round1(minutes),
        });
      }

      for (const line of runningBy.get(machine.id) || []) {
        const start = toDate(line.production_start_at);
        const end = line.production_end_at ? toDate(line.production_end_at) : now;
        const s = start < w.start ? w.start : start;
        const e = end > elapsedEnd ? elapsedEnd : end;
        if (e > s) m.runningMinutes += minutesBetween(s, e);
      }

      for (const d of deltasBy.get(machine.id) || []) {
        if (d.windowIdx !== wi) continue;
        m.producedSheets += d.sheets;
        if (d.kg == null) m.unweighedSheets += d.sheets;
        else m.producedKg += d.kg;
        const lp = lineProduction.get(d.line.id) || { line: d.line, sheets: 0, kg: 0, unweighed: 0, lastAt: null };
        lp.sheets += d.sheets;
        if (d.kg == null) lp.unweighed += d.sheets;
        else lp.kg += d.kg;
        lp.lastAt = d.at;
        lineProduction.set(d.line.id, lp);
      }

      for (const line of plannedBy.get(machine.id) || []) {
        if (line.schedule_date !== w.date || line.shift_id !== w.shift.id) continue;
        m.plannedKg += Number(line.quantity) || 0;
        m.plannedLines += 1;
        if (line.production_status === 'COMPLETED') m.completedLines += 1;
      }

      m.idleMinutes = Math.max(0, m.availableMinutes - m.runningMinutes - m.downtimeMinutes - m.setupMinutes);
      const idealRate = Number(machine.production_rate) || 0;
      if (idealRate > 0) m.idealCapacitySheets = idealRate * (m.runningMinutes / 60);

      cells.push({ machine, shift: w.shift, date: w.date, period: w.period, metrics: m });
    }
  }

  return { machines, shifts, cells, events, lineProduction: [...lineProduction.values()] };
}

/** Groups cells by a key function and returns finished metrics per group, in first-seen order. */
function groupCells(cells, keyFn, describe) {
  const map = new Map();
  for (const c of cells) {
    const key = keyFn(c);
    if (!map.has(key)) map.set(key, { ...describe(c), _m: emptyMetrics(), _sort: c.period.sort });
    addInto(map.get(key)._m, c.metrics);
  }
  return [...map.values()].map(({ _m, _sort, ...rest }) => ({ ...rest, ...finish(_m), _sort }));
}

const sortByPeriod = (rows) => rows.sort((a, b) => (a._sort < b._sort ? -1 : a._sort > b._sort ? 1 : 0)).map(({ _sort, ...r }) => r);
const strip = (rows) => rows.map(({ _sort, ...r }) => r);

function totals(cells) {
  return finish(cells.reduce((acc, c) => addInto(acc, c.metrics), emptyMetrics()));
}

function filterSummary(filters, machines, shifts) {
  return {
    from: filters.from,
    to: filters.to,
    groupBy: filters.groupBy,
    machines: filters.machineIds.length ? machines.map((m) => m.machine_code) : ['All machines'],
    shifts: filters.shiftIds.length ? shifts.map((s) => s.shift_name) : ['All shifts'],
  };
}

const byMachineOf = (cells) =>
  groupCells(
    cells,
    (c) => c.machine.id,
    (c) => ({ machineId: c.machine.id, machineCode: c.machine.machine_code, machineName: c.machine.machine_name })
  );
const byShiftOf = (cells) =>
  groupCells(
    cells,
    (c) => c.shift.id,
    (c) => ({ shiftId: c.shift.id, shiftName: c.shift.shift_name })
  );
const byPeriodOf = (cells) =>
  sortByPeriod(
    groupCells(
      cells,
      (c) => c.period.key,
      (c) => ({ periodKey: c.period.key, periodLabel: c.period.label })
    )
  );
const detailsOf = (cells) =>
  sortByPeriod(
    groupCells(
      cells,
      (c) => `${c.period.key}#${c.machine.id}`,
      (c) => ({
        periodKey: c.period.key,
        periodLabel: c.period.label,
        machineId: c.machine.id,
        machineCode: c.machine.machine_code,
        machineName: c.machine.machine_name,
      })
    )
  );

/** Compares the average of the first and second half of a series - a simple, explainable trend. */
function trendDirection(series, field) {
  const values = series.map((p) => p[field]).filter((v) => v != null);
  if (values.length < 2) return null;
  const half = Math.floor(values.length / 2);
  const avg = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length;
  const first = avg(values.slice(0, half));
  const second = avg(values.slice(values.length - half));
  const change = round1(second - first);
  return { first: round1(first), second: round1(second), change, direction: Math.abs(change) < 1 ? 'flat' : change > 0 ? 'up' : 'down' };
}

async function getProductionReport(query) {
  const filters = parseFilters(query);
  const { machines, shifts, cells } = await compute(filters);
  const trend = byPeriodOf(cells);
  const byMachine = strip(byMachineOf(cells));
  const details = detailsOf(cells);
  return {
    filters: filterSummary(filters, machines, shifts),
    generatedAt: new Date().toISOString(),
    kpis: totals(cells),
    trend,
    byMachine,
    byShift: strip(byShiftOf(cells)),
    details,
    highlights: {
      // Largest planned-vs-produced gaps (period x machine) - the shortages to look at first.
      shortfalls: details
        .filter((d) => d.shortfallKg > 0)
        .sort((a, b) => b.shortfallKg - a.shortfallKg)
        .slice(0, 5),
      lowestAchievement: byMachine
        .filter((m) => m.achievementPct != null)
        .sort((a, b) => a.achievementPct - b.achievementPct)
        .slice(0, 3),
      achievementTrend: trendDirection(trend, 'achievementPct'),
    },
  };
}

async function getRuntimeReport(query) {
  const filters = parseFilters(query);
  const { machines, shifts, cells, events } = await compute(filters);
  const trend = byPeriodOf(cells);
  const byMachine = strip(byMachineOf(cells));

  const reasonMap = new Map();
  for (const e of events) {
    const r = reasonMap.get(e.reason) || { reason: e.reason, isSetup: e.isSetup, minutes: 0, events: 0, machines: new Set() };
    r.minutes += e.minutes;
    r.events += 1;
    r.machines.add(e.machineCode);
    reasonMap.set(e.reason, r);
  }
  const lossMinutes = [...reasonMap.values()].reduce((s, r) => s + r.minutes, 0);
  const reasons = [...reasonMap.values()]
    .map((r) => ({
      reason: r.reason,
      isSetup: r.isSetup,
      minutes: Math.round(r.minutes),
      events: r.events,
      machines: [...r.machines].sort(),
      sharePct: pct(r.minutes, lossMinutes),
    }))
    .sort((a, b) => b.minutes - a.minutes);

  // Utilization trend for the machines with the most downtime - recurring issues show as repeated dips.
  const worst = [...byMachine]
    .sort((a, b) => b.downtimeMinutes - a.downtimeMinutes)
    .filter((m) => m.downtimeMinutes > 0)
    .slice(0, 5);
  const perMachinePeriod = new Map(detailsOf(cells).map((d) => [`${d.periodKey}#${d.machineId}`, d]));
  const machineTrend = trend.map((p) => {
    const point = { periodKey: p.periodKey, periodLabel: p.periodLabel };
    for (const m of worst) point[m.machineCode] = perMachinePeriod.get(`${p.periodKey}#${m.machineId}`)?.utilizationPct ?? null;
    return point;
  });

  return {
    filters: filterSummary(filters, machines, shifts),
    generatedAt: new Date().toISOString(),
    kpis: totals(cells),
    trend,
    byMachine,
    byShift: strip(byShiftOf(cells)),
    reasons,
    topByFrequency: [...byMachine]
      .filter((m) => m.downtimeEvents > 0)
      .sort((a, b) => b.downtimeEvents - a.downtimeEvents || b.downtimeMinutes - a.downtimeMinutes)
      .slice(0, 5),
    topByDuration: worst,
    machineTrend: { machines: worst.map((m) => m.machineCode), points: machineTrend },
    details: detailsOf(cells),
  };
}

/** Everything for one machine over the filters - periods, downtime events and the lines produced. */
async function getMachineDrilldown(query) {
  const machineId = Number(query.machineId);
  if (!Number.isInteger(machineId) || machineId <= 0) throw ApiError.badRequest('machineId is required');
  const filters = { ...parseFilters(query), machineIds: [machineId] };
  const { machines, shifts, cells, events, lineProduction } = await compute(filters);
  const machine = machines[0];
  if (!machine) throw ApiError.notFound('Machine not found or inactive');
  return {
    filters: filterSummary(filters, machines, shifts),
    machine: {
      id: machine.id,
      machineCode: machine.machine_code,
      machineName: machine.machine_name,
      machineType: machine.machine_type,
      productionRate: Number(machine.production_rate) || null,
    },
    kpis: totals(cells),
    periods: byPeriodOf(cells),
    byShift: strip(byShiftOf(cells)),
    events: events.sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)),
    lines: lineProduction
      .map((lp) => ({
        id: lp.line.id,
        orderNo: lp.line.order_no,
        itemCode: lp.line.item_code,
        customerName: lp.line.customer_name,
        lotNo: lp.line.lot_no,
        plannedKg: Number(lp.line.quantity) || 0,
        scheduleDate: lp.line.schedule_date,
        status: lp.line.production_status,
        producedSheets: Math.round(lp.sheets),
        producedKg: round2(lp.kg),
        unweighedSheets: Math.round(lp.unweighed),
        lastProducedAt: lp.lastAt,
      }))
      .sort((a, b) => b.producedKg - a.producedKg),
  };
}

/** Filter choices for the Reports screen (active machines and shifts) - served under report.view so a
 * Reports user doesn't also need Machine / Shift master permissions. */
async function getOptions() {
  const [machines, shifts] = await Promise.all([reportRepository.findMachines(), shiftRepository.findAll({ activeOnly: true })]);
  return {
    machines: machines.map((m) => ({ id: m.id, machineCode: m.machine_code, machineName: m.machine_name })),
    shifts: shifts.map((s) => ({ id: s.id, shiftName: s.shift_name, startTime: s.start_time, endTime: s.end_time })),
  };
}

module.exports = { parseFilters, getProductionReport, getRuntimeReport, getMachineDrilldown, getOptions };
