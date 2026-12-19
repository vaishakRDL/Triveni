/* eslint-disable no-console */
/**
 * Builds a separate, self-contained DEMO database with realistic, end-to-end-consistent data for
 * Dashboard, Machine Planning, Quality and Inventory - without touching the real database.
 *
 *   node scripts/buildDemoDatabase.js           -> creates the demo DB (refuses if it already exists)
 *   node scripts/buildDemoDatabase.js --reset   -> drops and rebuilds it (re-run before each demo:
 *                                                  "today" is generated relative to the current time)
 *
 * Then run the backend against it:  DB_NAME=test_triveni_demo  (and PRODUCED_QTY_API_ENABLED=false)
 *
 * How it stays safe: the real database (DB_NAME) is only READ - its schema (SHOW CREATE TABLE) and
 * its master data (users/roles, machines, shifts, items, customers, reasons, warehouses, quality
 * plans/templates, ...). Every write goes to DEMO_DB_NAME (default test_triveni_demo - this DB user
 * may only create databases named test_*). The script aborts if the two names are the same.
 *
 * What it generates (relative to now): DAYS days of shift-by-shift production per machine (Sundays
 * off, night shift on HR/slitting lines), each lot sized with the app's own weight formula
 * (utils/producedWeight.js) so Produced Weight >= Qty is exactly when a lot completes; setup,
 * breakdown and maintenance downtime between runs; the produced-qty audit trail the hourly charts
 * read; FPI/LPI inspections with parameter readings, defects, CAPA and status history; release of
 * accepted sheets/slits to Finished Goods, then transfers, dispatches, holds and adjustments; and
 * today's live state (running lots, an open breakdown, lots waiting for FPI/LPI, stock awaiting
 * release) plus tomorrow's plan and a few unassigned lines.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const { computeProducedWeight } = require('../src/utils/producedWeight');
const { parseSizeText } = require('../src/utils/dimensions');
// Products keep a size label internally (as a grouping key only); every DB row gets Thick / Width /
// Length columns, never the combined text.
const dims = (sizeText) => parseSizeText(sizeText);

const DEMO_DB = process.env.DEMO_DB_NAME || 'test_triveni_demo';
// The real DB to copy from. Normally DB_NAME; while the backend itself is switched to the demo
// (DB_NAME = the demo DB), DEMO_SOURCE_DB_NAME names the real one.
const SRC_DB = process.env.DEMO_SOURCE_DB_NAME || env.db.database;
const RESET = process.argv.includes('--reset');
// Machines that get demo data (comma-separated machine codes; DEMO_MACHINES in .env overrides).
const DEMO_MACHINES = (process.env.DEMO_MACHINES || 'SLITTED-1,SLITTED-2,CTL-2,CTL-3,HR-2,HR-3')
  .split(',')
  .map((s) => s.trim().toUpperCase())
  .filter(Boolean);
const DAYS = 30;

// Transactional tables - created empty in the demo DB and filled by the generator. Every other
// table (masters/config) is copied as-is from the real DB.
const GENERATED_TABLES = new Set([
  'production_order', 'machine_planning', 'downtime_logs', 'audit_logs', 'raw_data', 'password_reset_tokens',
  'quality_inspections', 'quality_inspection_parameter_results', 'quality_inspection_status_history',
  'quality_inspection_defects', 'quality_capa', 'quality_attachments', 'quality_observations',
  'quality_observation_status_history', 'inventory_transactions', 'finished_goods_inventory', 'stock_holds',
  'stock_transfers', 'stock_adjustments', 'checklist_submissions', 'checklist_submission_responses',
  'production_order_no_sequences', 'production_order_priority_sequence', 'quality_inspection_no_sequences',
  'inventory_no_sequences', 'quality_observation_no_sequences',
]);

// ---------------------------------------------------------------- deterministic randomness
let seedState = 20261207;
function rand() {
  seedState |= 0;
  seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + rand() * (b - a);
const randInt = (a, b) => Math.floor(between(a, b + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;
function weighted(entries) {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of entries) if ((r -= w) <= 0) return v;
  return entries[entries.length - 1][0];
}
const shuffle = (arr) => arr.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

// ---------------------------------------------------------------- dates
const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtDt = (d) => `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const compact = (d) => fmtDate(d).replace(/-/g, '');
const addMin = (d, m) => new Date(d.getTime() + m * 60000);
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const minutesBetween = (a, b) => (b.getTime() - a.getTime()) / 60000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { year: t.getUTCFullYear(), week: Math.ceil(((t - yearStart) / 86400000 + 1) / 7) };
}

// ---------------------------------------------------------------- db helpers
async function insertRows(conn, table, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    await conn.query(`INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES ?`, [
      chunk.map((r) => cols.map((c) => (r[c] === undefined ? null : r[c]))),
    ]);
  }
}

/** Per-key daily document counters, written back to the app's *_no_sequences tables at the end so
 * documents created during the demo continue the numbering. */
class DocNumbers {
  constructor() {
    this.counters = new Map();
  }
  next(prefix, date) {
    const key = `${prefix}|${fmtDate(date)}`;
    const n = (this.counters.get(key) || 0) + 1;
    this.counters.set(key, n);
    return `${prefix}-${compact(date)}-${pad4(n)}`;
  }
  rows(prefixes) {
    return [...this.counters.entries()]
      .map(([k, n]) => ({ prefix: k.split('|')[0], sequence_date: k.split('|')[1], last_number: n }))
      .filter((r) => prefixes.includes(r.prefix));
  }
}
const pad4 = (n) => String(n).padStart(4, '0');

// ================================================================ 1. clone schema + masters
async function cloneSchemaAndMasters(conn) {
  const [[{ n: exists }]] = await conn.query('SELECT COUNT(*) AS n FROM information_schema.schemata WHERE schema_name = ?', [DEMO_DB]);
  if (exists && !RESET) {
    throw new Error(`Database ${DEMO_DB} already exists - re-run with --reset to drop and rebuild it.`);
  }
  if (exists) await conn.query(`DROP DATABASE \`${DEMO_DB}\``);
  await conn.query(`CREATE DATABASE \`${DEMO_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  await conn.query(`USE \`${DEMO_DB}\``);
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');

  const [tables] = await conn.query(
    `SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE' ORDER BY table_name`,
    [SRC_DB]
  );
  let copied = 0;
  for (const { t } of tables) {
    const [[row]] = await conn.query(`SHOW CREATE TABLE \`${SRC_DB}\`.\`${t}\``);
    await conn.query(row['Create Table'].replace(/ AUTO_INCREMENT=\d+/, ''));
    if (!GENERATED_TABLES.has(t)) {
      // Name the columns explicitly, skipping generated ones (e.g. items.thick_k) - the database
      // computes those itself and rejects an explicit value, so SELECT * can't be used.
      const [cols] = await conn.query(
        `SELECT column_name AS c FROM information_schema.columns
         WHERE table_schema = ? AND table_name = ? AND (generation_expression IS NULL OR generation_expression = '') AND extra NOT LIKE '%GENERATED%'
         ORDER BY ordinal_position`,
        [SRC_DB, t]
      );
      const list = cols.map(({ c }) => `\`${c}\``).join(', ');
      await conn.query(`INSERT INTO \`${DEMO_DB}\`.\`${t}\` (${list}) SELECT ${list} FROM \`${SRC_DB}\`.\`${t}\``);
      copied += 1;
    }
  }
  console.log(`Schema cloned (${tables.length} tables), ${copied} master/config tables copied from ${SRC_DB}`);
}

// ================================================================ 2. demo master enrichment
const SHEET_PARAMS = [
  { name: 'Thickness', cat: 'DIMENSION', uom: 'mm' },
  { name: 'Width', cat: 'DIMENSION', uom: 'mm' },
  { name: 'Length', cat: 'DIMENSION', uom: 'mm' },
  { name: 'Diagonal Difference', cat: 'DIMENSION', uom: 'mm' },
  { name: 'Flatness', cat: 'DIMENSION', uom: 'mm/m' },
  { name: 'Burr Height', cat: 'DIMENSION', uom: 'mm' },
  { name: 'Surface Condition', cat: 'SURFACE_FINISH', uom: null },
  { name: 'Edge Condition', cat: 'VISUAL', uom: null },
];
const SLIT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const THICKNESS_POINTS = ['W.S.', 'Center', 'D.S.'];
const SLIT_PARAMS = [
  { name: 'Actual Width of Input Coil', cat: 'DIMENSION', uom: 'mm' },
  ...['Start', 'End'].flatMap((pos) => THICKNESS_POINTS.map((p) => ({ name: `Thickness - ${p} - ${pos}`, cat: 'DIMENSION', uom: 'mm' }))),
  ...SLIT_LETTERS.flatMap((l) => [
    { name: `Slit ${l} - Width`, cat: 'DIMENSION', uom: 'mm' },
    { name: `Slit ${l} - Weight`, cat: 'WEIGHT', uom: 'kg' },
  ]),
  ...['Rust', 'Waviness', 'Winding', 'Camber'].map((n) => ({ name: n, cat: 'VISUAL', uom: null })),
  { name: 'Burr on Cut Edges', cat: 'SURFACE_FINISH', uom: null },
];
const DEFECTS = [
  ['THK', 'Thickness Out of Tolerance', 'CRITICAL', 'Measured thickness outside the ordered tolerance band'],
  ['DIM', 'Slit Width Out of Tolerance', 'CRITICAL', 'Slit width beyond +/- tolerance'],
  ['LEN', 'Sheet Length Variation', 'MAJOR', 'Cut length outside +5 / -0 mm'],
  ['SQR', 'Out of Square', 'MAJOR', 'Diagonal difference above 3 mm'],
  ['BUR', 'Edge Burr', 'MAJOR', 'Burr height above 0.10 mm on sheared / slit edge'],
  ['WAV', 'Edge Wave / Flatness', 'MAJOR', 'Flatness beyond 5 mm/m or visible edge wave'],
  ['CAM', 'Camber', 'MAJOR', 'Slit coil camber beyond 2 mm per 2 m'],
  ['RST', 'Rust / Oxidation', 'MAJOR', 'Rust spots or white rust on surface'],
  ['SCR', 'Scratch Marks', 'MINOR', 'Handling or roll scratches on surface'],
  ['DNT', 'Dent / Roll Mark', 'MINOR', 'Dent or repetitive roll mark'],
];

async function enrichMasters(conn) {
  const out = {};
  const [roles] = await conn.query('SELECT id, role_name FROM roles');
  const roleId = (name, fallback) => (roles.find((r) => r.role_name === name) || roles.find((r) => r.role_name === fallback) || roles[0]).id;
  const unusable = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
  const demoUsers = [
    ['DEMO-QE-01', 'Prakash Hegde', 'prakash.hegde@demo.triveni.local', roleId('Quality Engineer', 'Administrator')],
    ['DEMO-QE-02', 'Kavitha Rao', 'kavitha.rao@demo.triveni.local', roleId('Quality Engineer', 'Administrator')],
    ['DEMO-PS-01', 'Manjunath Swamy', 'manjunath.swamy@demo.triveni.local', roleId('Production Supervisor', 'Administrator')],
    ['DEMO-PP-01', 'Deepa Kulkarni', 'deepa.kulkarni@demo.triveni.local', roleId('Production Planner', 'Administrator')],
  ];
  out.users = {};
  for (const [code, name, email, rid] of demoUsers) {
    const [res] = await conn.query(
      `INSERT INTO users (employee_code, full_name, email, password_hash, role_id, status) VALUES (?, ?, ?, ?, ?, 'Active')`,
      [code, name, email, unusable, rid]
    );
    out.users[code] = res.insertId;
  }
  const [[admin]] = await conn.query(`SELECT id FROM users WHERE status = 'Active' ORDER BY id LIMIT 1`);
  const [[operatorUser]] = await conn.query(
    `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_name = 'Machine Operator' AND u.status = 'Active' ORDER BY u.id LIMIT 1`
  );
  out.adminId = admin.id;
  out.operatorUserId = operatorUser?.id ?? admin.id;

  // Ideal rates (sheets or slits per hour) by line type - the real master has 0 on almost every
  // machine (OEE Performance would read 0%) and one test value far off the rest. Demo DB only.
  const [allMachines] = await conn.query(`SELECT id, machine_code, machine_name, machine_type, production_rate FROM machines WHERE is_active = 1 ORDER BY id`);
  // Only the demo lines get data; every other machine is deactivated in the demo DB so it doesn't
  // show up as an empty line on the dashboard. "CTL-2" also matches "CTL-2 (Rottary)".
  const norm = (s) => String(s).trim().toUpperCase();
  const machines = allMachines.filter((mc) =>
    DEMO_MACHINES.some((code) => norm(mc.machine_code) === code || norm(mc.machine_code).startsWith(`${code} `) || norm(mc.machine_code).startsWith(`${code}(`))
  );
  const missing = DEMO_MACHINES.filter((code) => !machines.some((mc) => norm(mc.machine_code) === code || norm(mc.machine_code).startsWith(code)));
  if (missing.length) console.warn(`Demo machines not found in the machine master (skipped): ${missing.join(', ')}`);
  if (!machines.length) throw new Error('None of the DEMO_MACHINES exist in the machine master');
  await conn.query('UPDATE machines SET is_active = 0 WHERE id NOT IN (?)', [machines.map((mc) => mc.id)]);
  console.log(`Demo machines: ${machines.map((mc) => mc.machine_code).join(', ')}`);
  out.machines = machines.map((m) => {
    const kind = String(m.machine_type || '').trim().toLowerCase() === 'slitting' ? 'SLIT' : /^(HR|GANGA)/i.test(m.machine_code) ? 'HEAVY' : 'LIGHT';
    const rate = kind === 'SLIT' ? 8 : kind === 'HEAVY' ? 90 : /rott?ary/i.test(m.machine_code) ? 320 : 260;
    return { ...m, kind, rate };
  });
  for (const m of out.machines) {
    await conn.query(`UPDATE machines SET production_rate = ?, capacity_per_day = COALESCE(capacity_per_day, ?) WHERE id = ?`, [
      m.rate,
      m.kind === 'HEAVY' ? 60000 : m.kind === 'SLIT' ? 50000 : 45000,
      m.id,
    ]);
  }

  // Defect catalog + downtime reasons: retire the test entries, add a realistic catalog.
  await conn.query(`UPDATE quality_defect_catalog SET is_active = 0 WHERE defect_code LIKE 'TEST%'`);
  await conn.query(`UPDATE downtime_reasons SET is_active = 0 WHERE reason_name LIKE 'TEST%'`);
  out.defects = {};
  for (const [code, name, cat, desc] of DEFECTS) {
    await conn.query(
      `INSERT INTO quality_defect_catalog (defect_code, defect_name, category, description, created_by) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE defect_name = VALUES(defect_name), is_active = 1`,
      [code, name, cat, desc, out.adminId]
    );
    const [[d]] = await conn.query('SELECT id FROM quality_defect_catalog WHERE defect_code = ?', [code]);
    out.defects[code] = { id: d.id, name, category: cat };
  }
  const [reasons] = await conn.query(`SELECT id, reason_name FROM downtime_reasons WHERE is_active = 1`);
  out.reason = (name) => (reasons.find((r) => r.reason_name === name) || reasons.find((r) => r.reason_name === 'Other') || reasons[0]).id;

  // Warehouse bays (the first location stays the default receipt location).
  const [[loc]] = await conn.query(
    `SELECT wl.id, wl.warehouse_id FROM warehouse_locations wl JOIN warehouses w ON w.id = wl.warehouse_id
     WHERE wl.is_active = 1 AND w.is_active = 1 ORDER BY w.id, wl.id LIMIT 1`
  );
  if (!loc) throw new Error('No active warehouse location in the master data');
  out.warehouseId = loc.warehouse_id;
  out.defaultLocationId = loc.id;
  out.bays = {};
  for (const [code, name, kind] of [
    ['BAY-A', 'Bay A - HR Sheets', 'HEAVY'],
    ['BAY-B', 'Bay B - CR / GI Sheets', 'LIGHT'],
    ['BAY-C', 'Bay C - Slit Coils', 'SLIT'],
    ['DSP', 'Dispatch Staging', null],
  ]) {
    await conn.query(
      `INSERT INTO warehouse_locations (warehouse_id, location_code, location_name) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE location_name = VALUES(location_name)`,
      [loc.warehouse_id, code, name]
    );
    const [[r]] = await conn.query('SELECT id FROM warehouse_locations WHERE warehouse_id = ? AND location_code = ?', [loc.warehouse_id, code]);
    if (kind) out.bays[kind] = r.id;
    else out.dispatchLocationId = r.id;
  }

  // Operators master (the planning rows carry the name as text).
  out.operators = [
    'Ramesh K', 'Suresh Gowda', 'Manjunath B', 'Venkatesh R', 'Nagaraj H', 'Mahesh Naik', 'Prakash M', 'Ravi Kumar',
    'Shivakumar', 'Anand Patil', 'Basavaraj', 'Lokesh N', 'Harish C', 'Srinivas', 'Raghavendra', 'Mohan Das',
    'Kiran Kumar', 'Santosh', 'Chandrashekar', 'Girish', 'Umesh', 'Dinesh', 'Naveen', 'Siddaraju',
  ];
  await insertRows(
    conn,
    'operators',
    out.operators.map((n, i) => ({ operator_code: `OP-${pad(i + 1)}`, full_name: n, skill_group: i % 3 === 0 ? 'Slitting' : 'CTL / Shearing' }))
  );
  return out;
}

// ---------------------------------------------------------------- product catalog from real masters
const PREFERRED_CUSTOMERS = [
  ['Vishal Precision Steel Tubes & Strips (P) Ltd.', 'VISHAL', 'SSD'],
  ['SSAB', 'SSAB', 'SSD'],
  ['R K INFRA', null, 'TRD'],
  ['ADITYA LOGISTICS', 'ADITYA', 'SSD'],
  ['METAL CRAFT INDUSTRIES', 'METALCRAFT', 'SSD'],
  ['Binox Steel Strips and Processing', 'BINOX', 'SSD'],
  ['SAICORP INDUSTRIAL TRAILERS', 'SAICORP', 'SSD'],
  ['V K PORTABLE CABIN', 'VKPC', 'SSD'],
  ['SWASTHI ENGINEERING', 'SWASTHI', 'SSD'],
  ['CITIZEN BOLT & NUTS', 'CITIZEN', 'SSD'],
  ['INFINITI STEEL', null, 'TRD'],
  ['STEEL CENTER', null, 'TRD'],
  ['ISHAQ STEEL', null, 'TRD'],
  ['SRI BRIGHT INDS', 'SRIBRIGHT', 'SSD'],
];

async function buildCatalog(conn) {
  const [items] = await conn.query(
    `SELECT item_code, item_name FROM items WHERE is_active = 1 AND (
       item_code LIKE 'HRSH\\_%' OR item_code LIKE 'HRPOSH\\_%' OR item_code LIKE 'CRSH\\_%' OR item_code LIKE 'GISH\\_%'
       OR item_code LIKE 'HRPOCSLC\\_%' OR item_code LIKE 'HRPOSLC\\_%' OR item_code LIKE 'CHQCOIL\\_%')`
  );
  const thick = (code) => parseFloat(code.split('_').pop());
  const withT = items.map((i) => ({ ...i, t: thick(i.item_code), grade: i.item_code.split('_').slice(1, -1).join(' ') || null }));
  const valid = withT.filter((i) => Number.isFinite(i.t) && i.t > 0);
  const byCode = new Map(valid.map((i) => [i.item_code, i]));
  const groups = {
    HEAVY: valid.filter((i) => /^(HRSH|HRPOSH|CHQCOIL)_/.test(i.item_code) && i.t >= 2 && i.t <= 8),
    LIGHT: valid.filter((i) => (/^(CRSH|GISH)_/.test(i.item_code) && i.t >= 0.5 && i.t <= 2.0) || (/^HRPOSH_/.test(i.item_code) && i.t >= 1.2 && i.t < 2)),
    SLIT: valid.filter((i) => /^(HRPOCSLC|HRPOSLC)_/.test(i.item_code) && i.t >= 1.6 && i.t <= 6),
  };
  for (const [k, arr] of Object.entries(groups)) if (!arr.length) throw new Error(`No real items found for ${k} lines`);
  const choose = (arr, n) => shuffle(arr).slice(0, n);
  const pools = { HEAVY: choose(groups.HEAVY, 8), LIGHT: choose(groups.LIGHT, 9), SLIT: choose(groups.SLIT, 6) };
  // Keep the items seen on the real external-API plan so the demo looks familiar.
  for (const [code, k] of [['HRSH_E250BR_4.0', 'HEAVY'], ['CHQCOIL_IS_3502_3.0', 'HEAVY'], ['CRSH_DOCOL ROOL 1000_1.2', 'LIGHT'], ['GISH_80_2.00', 'LIGHT']]) {
    const it = byCode.get(code);
    if (it && !pools[k].includes(it)) pools[k].unshift(it);
  }

  const names = PREFERRED_CUSTOMERS.map(([n]) => n);
  const [found] = await conn.query('SELECT customer_name FROM customers WHERE customer_name IN (?)', [names]);
  const foundSet = new Set(found.map((r) => r.customer_name));
  let customers = PREFERRED_CUSTOMERS.filter(([n]) => foundSet.has(n)).map(([name, short, division]) => ({ name, short, division }));
  if (customers.length < 8) {
    const [extra] = await conn.query(`SELECT customer_name FROM customers WHERE is_active = 1 ORDER BY customer_code LIMIT 200`);
    for (const { customer_name: n } of shuffle(extra)) {
      if (customers.length >= 12) break;
      if (!customers.some((c) => c.name === n)) customers.push({ name: n, short: n.replace(/[^A-Za-z]/g, '').slice(0, 8).toUpperCase(), division: 'SSD' });
    }
  }
  // Each customer re-orders the same 2-3 products (realistic repeat business), with a fixed size.
  const sizeFor = (kind, item) => {
    if (kind === 'HEAVY') {
      const w = pick([1250, 1250, 1500]);
      const L = pick([2500, 2500, 3000, 6300]);
      return { w, L, size: `${item.t.toFixed(2)} x ${w} x ${L}` };
    }
    if (kind === 'LIGHT') {
      const w = pick([1000, 1220, 1250, 1250]);
      const L = pick([2000, 2440, 2500, 2500]);
      return { w, L, size: `${item.t.toFixed(2)} x ${w} x ${L}` };
    }
    const outW = pick([100, 120, 150, 180, 200, 250, 300]);
    const inW = item.t >= 4 ? 1500 : 1250;
    return { outW, inW, size: `${item.t.toFixed(2)} X ${outW} X C`, coilSize: `${item.t.toFixed(2)} x ${inW} x C` };
  };
  const products = { HEAVY: [], LIGHT: [], SLIT: [] };
  const pinned = [
    ['Vishal Precision Steel Tubes & Strips (P) Ltd.', 'HRSH_E250BR_4.0', 'HEAVY', { w: 1250, L: 2500, size: '4.00 x 1250 x 2500' }],
    ['Vishal Precision Steel Tubes & Strips (P) Ltd.', 'GISH_80_2.00', 'LIGHT', { w: 1250, L: 2500, size: '2.00 x 1250 x 2500' }],
    ['SSAB', 'CRSH_DOCOL ROOL 1000_1.2', 'LIGHT', { w: 1100, L: 2500, size: '1.20 x 1100 x 2500' }],
    ['R K INFRA', 'CHQCOIL_IS_3502_3.0', 'HEAVY', { w: 1250, L: 2800, size: '3.00 x 1250 x 2800' }],
  ];
  for (const [cn, code, kind, dims] of pinned) {
    const c = customers.find((x) => x.name === cn);
    const it = byCode.get(code);
    if (c && it) products[kind].push({ customer: c, item: it, kind, ...dims });
  }
  const kinds = ['HEAVY', 'LIGHT', 'SLIT'];
  customers.forEach((c, i) => {
    const mine = new Set(products.HEAVY.concat(products.LIGHT, products.SLIT).filter((p) => p.customer === c).map((p) => p.kind));
    const want = [kinds[i % 3], kinds[(i + 1) % 3]];
    for (const kind of want) {
      if (mine.has(kind)) continue;
      const item = pick(pools[kind]);
      products[kind].push({ customer: c, item, kind, ...sizeFor(kind, item) });
    }
  });
  for (const kind of kinds) {
    while (products[kind].length < 5) {
      const item = pick(pools[kind]);
      products[kind].push({ customer: pick(customers), item, kind, ...sizeFor(kind, item) });
    }
  }
  return { products, customers };
}

// ================================================================ 3. production simulation
/** kg per sheet - from the thickness exactly as written in the Size (2 decimals), which is what
 * the app's weight formula reads (an item like GISH_200_0.593 has Size "0.59 x ..."). */
function sheetWeight(p) {
  return Number(p.item.t.toFixed(2)) * p.w * p.L * 0.00000785;
}

async function generate(conn, m) {
  const now = new Date();
  now.setSeconds(0, 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [shifts] = await conn.query('SELECT id, shift_code, shift_name, start_time, end_time, crosses_midnight FROM shifts WHERE is_active = 1 ORDER BY start_time');
  const shiftWindow = (date, s) => {
    const [sh, sm] = s.start_time.split(':').map(Number);
    const [eh, em] = s.end_time.split(':').map(Number);
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), sh, sm);
    const endBase = s.crosses_midnight ? addDays(date, 1) : date;
    const end = new Date(endBase.getFullYear(), endBase.getMonth(), endBase.getDate(), eh, em);
    return { start, end };
  };
  const { products, customers } = await buildCatalog(conn);
  const nums = new DocNumbers();

  const machines = m.machines;
  const runsNight = (mc) => mc.kind !== 'LIGHT' || /NEW/i.test(mc.machine_code);
  const operatorFor = new Map();
  machines.forEach((mc, i) => shifts.forEach((s, j) => operatorFor.set(`${mc.id}|${s.id}`, m.operators[(i * 2 + j) % m.operators.length])));
  const maintenanceDay = new Map(machines.map((mc) => [mc.id, randInt(4, DAYS - 2)]));
  const currentShift = shifts.find((s) => {
    const w = shiftWindow(today, s);
    const wy = shiftWindow(addDays(today, -1), s);
    return (w.start <= now && now < w.end) || (wy.start <= now && now < wy.end);
  });
  const heavyMachines = machines.filter((x) => x.kind === 'HEAVY');
  const breakdownMachine = heavyMachines.length ? heavyMachines[heavyMachines.length - 1] : null; // open breakdown right now
  const idleMachine = machines.filter((x) => x.kind === 'LIGHT')[0]; // planned maintenance today

  const lots = [];
  const downtimes = [];
  const lotSeq = new Map();
  let tradeLotSeq = 1050;
  let orderNoSeq = 5820;
  const openOrder = new Map();

  function lotNoFor(customer, date) {
    const yy = String(date.getFullYear()).slice(-2);
    const mon = MONTHS[date.getMonth()];
    if (customer.division === 'TRD' || !customer.short) return `T${yy}-${mon}-${(tradeLotSeq += 1)}`;
    const n = (lotSeq.get(customer.name) || randInt(880, 960)) + 1;
    lotSeq.set(customer.name, n);
    return `JW-${customer.short}-${yy}-${mon}-${n}`;
  }
  function sourceOrderFor(customer) {
    let o = openOrder.get(customer.name);
    if (!o || o.left <= 0) {
      o = { no: String((orderNoSeq += randInt(1, 3))), left: randInt(2, 5) };
      openOrder.set(customer.name, o);
    }
    o.left -= 1;
    return o.no;
  }
  function coilFor(p, date) {
    const yy = String(date.getFullYear()).slice(-2);
    const coilNo = p.customer.division === 'TRD' || !p.customer.short
      ? `${yy}${pad(date.getMonth() + 1)}${randInt(380000, 389999)}`
      : `${p.customer.short.slice(0, 3)}-${randInt(2100, 3999)}`;
    if (p.kind === 'SLIT') return { coilNo, grade: p.item.grade, coilSize: p.coilSize, coilWt: Math.round(between(9000, 21000) / 10) * 10 };
    return { coilNo, grade: p.item.grade, coilSize: `${p.item.t.toFixed(2)} x ${p.w} x C`, coilWt: Math.round(between(15000, 26000) / 10) * 10 };
  }

  /** Plans one lot for machine mc: quantity in kg and the sheets/slits + run minutes it takes. */
  function planLot(mc, date, maxRunMin) {
    const p = pick(products[mc.kind]);
    const coil = coilFor(p, date);
    const eff = between(0.8, 0.95);
    const perMin = (mc.rate * eff) / 60;
    let qty;
    let count;
    if (mc.kind === 'SLIT') {
      const spc = Math.min(12, Math.floor(p.inW / p.outW));
      const perSlit = (coil.coilWt / p.inW) * p.outW;
      let coils = chance(0.35) ? 2 : 1;
      if (maxRunMin != null && (coils * spc) / perMin > maxRunMin) coils = 1;
      count = coils * spc;
      if (maxRunMin != null && count / perMin > maxRunMin) return null;
      qty = Math.floor((count * perSlit) / 10) * 10;
      count = Math.ceil(qty / perSlit - 1e-9);
    } else {
      const wps = sheetWeight(p);
      qty = Math.round(between(mc.kind === 'HEAVY' ? 16000 : 7000, mc.kind === 'HEAVY' ? 26000 : 14000) / 10) * 10;
      count = Math.ceil(qty / wps);
      if (maxRunMin != null && count / perMin > maxRunMin) {
        const fit = Math.floor(maxRunMin * between(0.85, 0.97) * perMin);
        qty = Math.floor((fit * wps) / 10) * 10;
        if (qty < 2000) return null;
        count = Math.ceil(qty / wps - 1e-9);
      }
    }
    const row = { machine_type: mc.machine_type, ...dims(p.size), coil_size: coil.coilSize, coil_wt: coil.coilWt, produced_qty: count };
    if (computeProducedWeight(row) < qty) count += 1; // floating-point guard - completion must hold
    return { p, coil, qty, count, perMin, runMin: count / perMin };
  }

  function addLot(mc, date, shift, plan, fields) {
    const lot = {
      id: lots.length + 1,
      scheduleDate: fmtDate(date),
      date,
      machine: mc,
      shift,
      p: plan.p,
      quantity: plan.qty,
      plan,
      operator: operatorFor.get(`${mc.id}|${shift.id}`),
      lotNo: lotNoFor(plan.p.customer, date),
      sourceOrderNo: sourceOrderFor(plan.p.customer),
      priority: chance(0.12) ? 'H' : 'M',
      remarks: chance(0.08) ? pick(['URGENT', 'EXPORT PACKING', 'CUSTOMER PICKUP', 'OILED BOTH SIDES']) : null,
      doDate: chance(0.6) ? fmtDate(addDays(date, randInt(1, 4))) : null,
      status: 'NOT_STARTED',
      produced: 0,
      startAt: null,
      endAt: null,
      coil: null,
      ...fields,
    };
    lots.push(lot);
    return lot;
  }
  const addDowntime = (mc, reason, start, end) => downtimes.push({ machine_id: mc.id, reason, start, end });

  for (let d = DAYS; d >= -2; d -= 1) {
    const date = addDays(today, -d);
    if (date.getDay() === 0) continue; // Sunday - plant off
    for (const [si, shift] of shifts.entries()) {
      const win = shiftWindow(date, shift);
      const isCurrent = win.start <= now && now < win.end;
      for (const mc of machines) {
        if (si > 0 && !runsNight(mc)) continue;
        const futureShift = win.start >= now;
        if (futureShift) {
          if (d < -1 || (d === -1 && si > 0)) continue; // plan only up to tomorrow's day shift
          const n = randInt(2, 3);
          for (let i = 0; i < n; i += 1) addLot(mc, date, shift, planLot(mc, date, null));
          continue;
        }
        let t = addMin(win.start, randInt(5, 15));
        const endLimit = addMin(win.end, -10);
        let live = true; // false once we've passed "now" - the rest of the shift is plan only
        const maintenance = si === 0 && maintenanceDay.get(mc.id) === d && !isCurrent;
        if (maintenance) {
          const mEnd = addMin(t, randInt(240, 300));
          if (mEnd > now) {
            addDowntime(mc, 'Planned Maintenance', t, null);
            for (let i = 0; i < 2; i += 1) addLot(mc, date, shift, planLot(mc, date, null), { remarks: 'AFTER MAINTENANCE' });
            continue;
          }
          addDowntime(mc, 'Planned Maintenance', t, mEnd);
          t = mEnd;
        }
        const forcedBreakdownAt = isCurrent && mc === breakdownMachine ? addMin(now, -randInt(25, 50)) : null;
        // One line is idle right now - its last lot finished and the next coil hasn't arrived.
        const waitingForCoilAt = isCurrent && mc === idleMachine ? addMin(now, -randInt(60, 100)) : null;
        let guard = 0;
        while (guard++ < 12) {
          if (!live) {
            if (lots.filter((l) => l.machine === mc && l.shift === shift && l.scheduleDate === fmtDate(date) && l.status === 'NOT_STARTED').length >= 2) break;
            addLot(mc, date, shift, planLot(mc, date, null));
            continue;
          }
          if (waitingForCoilAt && t >= waitingForCoilAt && t < now) {
            addDowntime(mc, 'Material Shortage', t, null);
            addLot(mc, date, shift, planLot(mc, date, null), { remarks: 'NO COIL - WAITING FROM YARD' });
            live = false;
            continue;
          }
          const setupEnd = addMin(t, randInt(20, 40));
          const remaining = minutesBetween(setupEnd, endLimit);
          if (remaining < 40) break;
          const plan = planLot(mc, date, remaining);
          if (!plan) break;
          if (t >= now) {
            live = false;
            addLot(mc, date, shift, plan);
            continue;
          }
          if (setupEnd > now) {
            addDowntime(mc, 'Changeover / Setup', t, null);
            addLot(mc, date, shift, plan, { coil: plan.coil });
            live = false;
            continue;
          }
          addDowntime(mc, 'Changeover / Setup', t, setupEnd);
          const runStart = setupEnd;
          const runEnd = addMin(runStart, plan.runMin);
          const lot = addLot(mc, date, shift, plan, { coil: plan.coil, startAt: runStart });
          // Forced live breakdown on one machine in the current shift.
          if (forcedBreakdownAt && runStart < forcedBreakdownAt && forcedBreakdownAt < runEnd) {
            lot.status = 'STOPPED';
            lot.endAt = forcedBreakdownAt;
            lot.produced = Math.floor(minutesBetween(runStart, forcedBreakdownAt) * plan.perMin);
            addDowntime(mc, 'Machine Breakdown', forcedBreakdownAt, null);
            live = false;
            continue;
          }
          if (runEnd > now) {
            lot.status = 'RUNNING';
            lot.produced = Math.min(plan.count - 1, Math.floor(minutesBetween(runStart, now) * plan.perMin));
            live = false;
            continue;
          }
          // Rare: lot stopped short for lack of coil (stays STOPPED and carries forward).
          if (d >= 1 && d <= 6 && chance(0.02)) {
            const stopAt = addMin(runStart, plan.runMin * between(0.4, 0.7));
            lot.status = 'STOPPED';
            lot.endAt = stopAt;
            lot.produced = Math.floor(minutesBetween(runStart, stopAt) * plan.perMin);
            lot.remarks = 'NO COIL';
            const shortEnd = addMin(stopAt, randInt(30, 60));
            addDowntime(mc, 'Material Shortage', stopAt, shortEnd < now ? shortEnd : null);
            t = shortEnd;
            if (shortEnd >= now) live = false;
            continue;
          }
          lot.status = 'COMPLETED';
          lot.endAt = runEnd;
          lot.produced = plan.count;
          t = addMin(runEnd, randInt(10, 30)); // coil loading, crane wait, bundling
          if (chance(0.22)) {
            const reason = weighted([['Machine Breakdown', 35], ['Material Shortage', 22], ['Power Outage', 15], ['Quality Issue', 12], ['Other', 6]]);
            const bEnd = addMin(t, randInt(15, 75));
            if (bEnd > now) {
              addDowntime(mc, reason, t, t < now ? null : undefined);
              live = false;
              continue;
            }
            addDowntime(mc, reason, t, bEnd);
            t = bEnd;
          }
        }
      }
    }
  }
  // drop any downtime whose start is in the future (marked undefined above)
  const realDowntimes = downtimes.filter((dt) => dt.end !== undefined && dt.start < now);

  // ---------------------------------------------------------------- production orders
  const orders = new Map(); // schedule date -> order
  let priorityCounter = 0;
  const byDate = [...new Set(lots.map((l) => l.scheduleDate))].sort();
  for (const ds of byDate) {
    const date = new Date(`${ds}T00:00:00`);
    let upload = addDays(date, -1);
    if (upload.getDay() === 0) upload = addDays(upload, -1);
    const createdAt = new Date(upload.getFullYear(), upload.getMonth(), upload.getDate(), randInt(16, 18), randInt(0, 59));
    // Same scheme as utils/productionOrderNoGenerator.js: running number per ISO week, keyed by Monday.
    const { year, week } = isoWeek(upload);
    const key = fmtDate(addDays(upload, -((upload.getDay() + 6) % 7)));
    const n = (nums.counters.get(`ORD|${key}`) || 0) + 1;
    nums.counters.set(`ORD|${key}`, n);
    orders.set(ds, {
      id: orders.size + 1,
      order_no: `ORD-${String(year).slice(-2)}${pad(week)}-${pad4(n)}`,
      order_date: ds,
      priority: (priorityCounter += 1),
      source_file_name: chance(0.8) ? `External API (${ds})` : `Production Plan ${date.getDate()}-${MONTHS[date.getMonth()]}.xlsx`,
      status: 'Assigned',
      created_by: m.users['DEMO-PP-01'],
      created_at: fmtDt(createdAt),
    });
  }
  // tomorrow's plan also has a few lines still waiting to be assigned to a machine
  const tomorrowKey = byDate[byDate.length - 1];
  const unassigned = [];
  for (let i = 0; i < 3; i += 1) {
    const kind = pick(['HEAVY', 'LIGHT', 'SLIT']);
    const p = pick(products[kind]);
    unassigned.push({ p, qty: Math.round(between(8000, 20000) / 10) * 10 });
  }
  orders.get(tomorrowKey).status = 'Assigning';

  // ---------------------------------------------------------------- rows: machine_planning
  const mpRows = [];
  for (const l of lots) {
    const o = orders.get(l.scheduleDate);
    const coil = l.coil;
    const createdAt = o.created_at;
    l.orderId = o.id;
    l.orderNo = o.order_no;
    mpRows.push({
      id: l.id,
      order_id: o.id,
      customer_name: l.p.customer.name,
      priority: l.priority,
      item_code: l.p.item.item_code,
      division: l.p.customer.division,
      ...dims(l.p.size),
      lot_no: l.lotNo,
      source_order_no: l.sourceOrderNo,
      quantity: l.quantity.toFixed(2),
      produced_qty: Number(l.produced).toFixed(2),
      production_status: l.status,
      production_start_at: l.startAt ? fmtDt(l.startAt) : null,
      production_end_at: l.endAt ? fmtDt(l.endAt) : null,
      coil_no: coil?.coilNo ?? null,
      grade: coil?.grade ?? null,
      coil_size: coil?.coilSize ?? null,
      coil_wt: coil ? coil.coilWt.toFixed(2) : null,
      schedule_date: l.scheduleDate,
      do_date: l.doDate,
      shift_id: l.shift.id,
      machine_id: l.machine.id,
      operator_name: l.operator,
      remarks: l.remarks,
      created_at: createdAt,
      updated_at: fmtDt(l.endAt || l.startAt || new Date(createdAt.replace(' ', 'T'))),
    });
  }
  for (const u of unassigned) {
    const o = orders.get(tomorrowKey);
    const date = new Date(`${tomorrowKey}T00:00:00`);
    mpRows.push({
      ...mpRows[mpRows.length - 1],
      id: mpRows.length + 1,
      order_id: o.id,
      customer_name: u.p.customer.name,
      priority: 'M',
      item_code: u.p.item.item_code,
      division: u.p.customer.division,
      ...dims(u.p.size),
      lot_no: lotNoFor(u.p.customer, date),
      source_order_no: sourceOrderFor(u.p.customer),
      quantity: u.qty.toFixed(2),
      produced_qty: '0.00',
      production_status: 'NOT_STARTED',
      production_start_at: null,
      production_end_at: null,
      coil_no: null, grade: null, coil_size: null, coil_wt: null,
      schedule_date: tomorrowKey,
      do_date: null,
      shift_id: null,
      machine_id: null,
      operator_name: null,
      remarks: 'MACHINE TO BE CONFIRMED',
      created_at: o.created_at,
      updated_at: o.created_at,
    });
  }
  const orderRows = [...orders.values()].map((o) => {
    const rows = mpRows.filter((r) => r.order_id === o.id);
    return { ...o, total_rows: rows.length, total_quantity: rows.reduce((s, r) => s + Number(r.quantity), 0).toFixed(2), updated_at: o.created_at };
  });

  // ---------------------------------------------------------------- downtime + audit trail
  const opUser = m.operatorUserId;
  const dtRows = realDowntimes.map((dt, i) => ({
    id: i + 1,
    machine_id: dt.machine_id,
    reason_id: m.reason(dt.reason),
    started_at: fmtDt(dt.start),
    ended_at: dt.end ? fmtDt(dt.end) : null,
    started_by: opUser,
    ended_by: dt.end ? opUser : null,
    created_at: fmtDt(dt.start),
    updated_at: fmtDt(dt.end || dt.start),
  }));

  const audit = [];
  const auditRow = (at, recordId, oldV, newV, remarks = null, userId = opUser, module = 'machine_planning') =>
    audit.push({
      user_id: userId, action: 'UPDATE', module, record_id: String(recordId),
      old_value: JSON.stringify(oldV), new_value: JSON.stringify(newV), remarks, ip_address: '192.168.1.45', created_at: fmtDt(at),
    });
  for (const l of lots) {
    if (!l.startAt) continue;
    auditRow(l.startAt, l.id, { production_status: 'NOT_STARTED' }, { production_status: 'RUNNING' });
    const end = l.endAt || now;
    let prev = 0;
    for (let at = addMin(l.startAt, randInt(45, 70)); at < end; at = addMin(at, randInt(50, 70))) {
      const q = Math.min(l.produced, Math.floor(minutesBetween(l.startAt, at) * l.plan.perMin));
      if (q <= prev) continue;
      auditRow(at, l.id, { produced_qty: prev.toFixed(2), production_status: 'RUNNING' }, { produced_qty: q, production_status: 'RUNNING' });
      prev = q;
    }
    if (l.produced > prev && l.endAt) {
      auditRow(l.endAt, l.id, { produced_qty: prev.toFixed(2), production_status: 'RUNNING' }, { produced_qty: l.produced, production_status: l.status });
    }
    if (l.status === 'STOPPED') auditRow(l.endAt, l.id, { production_status: 'RUNNING' }, { production_status: 'STOPPED' });
  }

  // ---------------------------------------------------------------- quality plans (demo)
  await conn.query(`UPDATE quality_inspection_plans SET is_active = 0 WHERE id IN (SELECT id FROM (SELECT id FROM quality_inspection_plans WHERE customer_id IS NULL AND item_code IS NULL) x)`);
  await conn.query(`UPDATE quality_inspection_plans SET is_active = 0 WHERE item_code = 'CR'`);
  async function createPlan(itemCode, customerId, name, sample, params, extra = []) {
    const [res] = await conn.query(
      `INSERT INTO quality_inspection_plans (item_code, customer_id, plan_name, inspection_type, sample_size, created_by) VALUES (?, ?, ?, 'FINAL', ?, ?)`,
      [itemCode, customerId, name, sample, m.users['DEMO-QE-01']]
    );
    const planId = res.insertId;
    const all = params.concat(extra);
    const ids = {};
    for (const [i, prm] of all.entries()) {
      const [r] = await conn.query(
        `INSERT INTO quality_inspection_plan_parameters (plan_id, display_order, parameter_name, parameter_category, specification, tolerance, unit_of_measure, is_mandatory)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [planId, i + 1, prm.name, prm.cat, prm.spec ?? null, prm.tol ?? null, prm.uom, prm.cat === 'WEIGHT' ? 0 : 1]
      );
      ids[prm.name] = r.insertId;
    }
    return { id: planId, sample, paramIds: ids, params: all };
  }
  const sheetPlanParams = SHEET_PARAMS.map((p) => ({
    ...p,
    spec: { Thickness: 'As per order size', Width: 'As per order size', Length: 'As per order size', 'Diagonal Difference': '<= 3', Flatness: '<= 5', 'Burr Height': '<= 0.10', 'Surface Condition': 'Free from rust, scratches, pitting', 'Edge Condition': 'No edge crack / wave' }[p.name],
    tol: { Thickness: '±0.10 (<=2 mm) / ±0.15', Width: '+5 / -0', Length: '+5 / -0' }[p.name] ?? null,
  }));
  const generalPlan = await createPlan(null, null, 'General Sheet Inspection (CTL / HR Lines)', 2, sheetPlanParams);
  const itemPlans = new Map();
  for (const p of products.SLIT) {
    if (itemPlans.has(p.item.item_code)) continue;
    itemPlans.set(p.item.item_code, await createPlan(p.item.item_code, null, `Slitting Line Inspection - ${p.item.item_code}`, 1, SLIT_PARAMS));
  }
  const customerPlans = new Map();
  const [[vishal]] = await conn.query(`SELECT id FROM customers WHERE customer_name = 'Vishal Precision Steel Tubes & Strips (P) Ltd.'`);
  if (vishal && products.HEAVY.some((p) => p.item.item_code === 'HRSH_E250BR_4.0')) {
    customerPlans.set(
      `Vishal Precision Steel Tubes & Strips (P) Ltd.|HRSH_E250BR_4.0`,
      await createPlan('HRSH_E250BR_4.0', vishal.id, 'Vishal - HR Sheet E250BR 4.0 (Customer Spec)', 3, sheetPlanParams, [
        { name: 'Oil Coating', cat: 'VISUAL', spec: 'Light oil, both sides', uom: null },
      ])
    );
  }
  const planFor = (l) =>
    customerPlans.get(`${l.p.customer.name}|${l.p.item.item_code}`) || itemPlans.get(l.p.item.item_code) || generalPlan;

  // Sheet layout report template for the CTL / HR lines (default template is the slitting layout).
  const sheetLayout = {
    letterhead: { companyName: 'Triveni Enterprises', tagline: 'Steel - Power - Services - Steel Service Centre', certification: '(An ISO 9001:2015 Company)' },
    title: 'CUT TO LENGTH LINE - PRODUCTION CUM INSPECTION REPORT',
    sections: [
      { type: 'fieldGrid', title: 'Coil & Lot Information', columns: 3, fields: [
        ['Machine No.', 'machine_code'], ['Operator Name', 'operator_name'], ['Customer Name', 'customer_name'], ['Coil No.', 'coil_no'],
        ['Grade', 'grade'], ['Coil Size', 'coil_size'], ['Coil Wt (kg)', 'coil_wt'], ['Lot No.', 'lot_no'], ['Item Code', 'item_code'],
        ['Shift', 'shift_name'], ['Coil - Start Time', 'lot_start_time'], ['Coil - End Time', 'lot_end_time'],
      ].map(([label, source]) => ({ label, source })) },
      { type: 'otherParameters', title: 'Inspection Parameters' },
      { type: 'fieldGrid', title: 'Inspection Decision', columns: 2, fields: [
        ['Status', 'status_label'], ['Produced Sheets / Slits', 'quantity_produced'], ['Produced Weight (kg)', 'produced_weight'],
        ['Quantity Accepted', 'quantity_accepted'], ['Quantity Rejected', 'quantity_rejected'], ['Rejection Reason', 'rejection_reason'],
        ['Inspector', 'inspector_full_name'], ['Decided At', 'decided_at'], ['Released to Inventory', 'released_label'],
      ].map(([label, source]) => ({ label, source })) },
      { type: 'remarks', title: 'Other Observations', source: 'remarks' },
      { type: 'signatures', labels: ['Quality Check', 'Approved By (GM)'] },
    ],
  };
  for (const mc of machines.filter((x) => x.kind !== 'SLIT')) {
    await conn.query(
      `INSERT INTO quality_report_templates (machine_id, report_type, template_name, layout_json, is_active) VALUES (?, 'INSPECTION_REPORT', ?, ?, 1)`,
      [mc.id, `${mc.machine_code} - CTL Sheet Report`, JSON.stringify(sheetLayout)]
    );
  }

  // ---------------------------------------------------------------- quality inspections
  const FAILS = {
    sheet: [
      { param: 'Burr Height', defect: 'BUR', reason: 'Burr height above 0.10 mm on sheared edge', root: 'Shear blade clearance worn', ca: 'Blade clearance reset and blades re-ground', pa: 'Blade clearance check added to daily machine checklist' },
      { param: 'Diagonal Difference', defect: 'SQR', reason: 'Sheets out of square - diagonal difference above 3 mm', root: 'Side guide misaligned after coil change', ca: 'Side guides re-aligned, first sheets re-checked', pa: 'Square check made mandatory after every coil change' },
      { param: 'Surface Condition', defect: 'SCR', reason: 'Scratch marks on top surface', root: 'Damaged felt on pinch roll', ca: 'Pinch roll felt replaced', pa: 'Felt condition added to weekly PM' },
      { param: 'Flatness', defect: 'WAV', reason: 'Edge wave beyond 5 mm/m', root: 'Leveller roll gap not set for thickness', ca: 'Leveller re-set for gauge', pa: 'Leveller set-up chart displayed at machine' },
      { param: 'Surface Condition', defect: 'RST', reason: 'Rust spots on outer wraps of mother coil', root: 'Coil stored in open yard during rain', ca: 'Affected sheets segregated', pa: 'Covered storage for incoming coils' },
    ],
    slit: [
      { param: 'Slit B - Width', defect: 'DIM', reason: 'Slit width beyond +/- 0.2 mm', root: 'Spacer stack error on arbor', ca: 'Arbor re-set with verified spacers', pa: 'Second-person verification of arbor set-up' },
      { param: 'Camber', defect: 'CAM', reason: 'Camber beyond 2 mm per 2 m', root: 'Uneven strip tension at recoiler', ca: 'Tension re-adjusted, separator discs checked', pa: 'Tension settings recorded per coil' },
      { param: 'Burr on Cut Edges', defect: 'BUR', reason: 'Burr on slit edges', root: 'Knife overlap too high', ca: 'Knife overlap reduced, knives re-ground', pa: 'Knife life tracked in shift log' },
    ],
  };
  const inspectorFor = (shift) => (shift === shifts[0] ? m.users['DEMO-QE-01'] : m.users['DEMO-QE-02']);

  function paramResults(l, plan, fail, attemptNo) {
    const p = l.p;
    const rows = [];
    const push = (name, cat, spec, tol, uom, actual, result, remarks = null) =>
      rows.push({ attempt_no: attemptNo, plan_parameter_id: plan.paramIds[name] ?? null, parameter_name: name, parameter_category: cat, specification: spec, tolerance: tol, unit_of_measure: uom, actual_value: actual, result, remarks });
    const failing = (name) => fail && fail.param === name;
    if (l.machine.kind === 'SLIT') {
      const spc = Math.min(12, Math.floor(p.inW / p.outW));
      const perSlit = (l.coil.coilWt / p.inW) * p.outW;
      const tTol = p.item.t <= 2 ? 0.08 : 0.12;
      push('Actual Width of Input Coil', 'DIMENSION', `${p.inW}`, '+5 / -0', 'mm', (p.inW + between(0.5, 3)).toFixed(1), 'PASS');
      for (const pos of ['Start', 'End']) for (const pt of THICKNESS_POINTS) {
        push(`Thickness - ${pt} - ${pos}`, 'DIMENSION', p.item.t.toFixed(2), `±${tTol}`, 'mm', (p.item.t + between(-tTol * 0.6, tTol * 0.6)).toFixed(2), 'PASS');
      }
      for (let i = 0; i < spc; i += 1) {
        const l2 = SLIT_LETTERS[i];
        const bad = failing(`Slit ${l2} - Width`);
        push(`Slit ${l2} - Width`, 'DIMENSION', `${p.outW}`, '±0.2', 'mm', (p.outW + (bad ? between(0.3, 0.5) : between(-0.15, 0.15))).toFixed(2), bad ? 'FAIL' : 'PASS');
        push(`Slit ${l2} - Weight`, 'WEIGHT', null, null, 'kg', Math.round(perSlit * between(0.992, 1.008)).toString(), null);
      }
      for (const n of ['Rust', 'Waviness', 'Winding', 'Camber', 'Burr on Cut Edges']) {
        const bad = failing(n);
        push(n, n === 'Burr on Cut Edges' ? 'SURFACE_FINISH' : 'VISUAL', null, null, null, bad ? 'NG' : 'OK', bad ? 'FAIL' : 'PASS', bad ? fail.reason : null);
      }
      return rows;
    }
    const tTol = p.item.t <= 2 ? 0.1 : 0.15;
    const dims = {
      Thickness: () => [p.item.t.toFixed(2), `±${tTol}`, (p.item.t + (failing('Thickness') ? tTol * 1.4 : between(-tTol * 0.6, tTol * 0.6))).toFixed(2)],
      Width: () => [`${p.w}`, '+5 / -0', (p.w + between(0.5, 3.5)).toFixed(1)],
      Length: () => [`${p.L}`, '+5 / -0', (p.L + between(0.5, 3.5)).toFixed(1)],
      'Diagonal Difference': () => ['<= 3', null, (failing('Diagonal Difference') ? between(3.4, 4.6) : between(0.5, 2.4)).toFixed(1)],
      Flatness: () => ['<= 5', null, (failing('Flatness') ? between(5.5, 7) : between(1, 4)).toFixed(1)],
      'Burr Height': () => ['<= 0.10', null, (failing('Burr Height') ? between(0.12, 0.16) : between(0.02, 0.08)).toFixed(2)],
    };
    for (const prm of plan.params) {
      if (dims[prm.name]) {
        const [spec, tol, actual] = dims[prm.name]();
        push(prm.name, prm.cat, spec, tol, prm.uom, actual, failing(prm.name) ? 'FAIL' : 'PASS');
      } else {
        const bad = failing(prm.name);
        push(prm.name, prm.cat, prm.spec ?? null, null, null, bad ? (fail.defect === 'RST' ? 'Rust spots observed' : 'Scratch marks observed') : 'OK', bad ? 'FAIL' : 'PASS', bad ? fail.reason : null);
      }
    }
    return rows;
  }

  const inspections = [];
  const openStates = new Set();
  for (const l of lots) {
    if (!l.startAt) continue;
    const plan = planFor(l);
    const base = {
      machine_planning_id: l.id, order_no: l.orderNo, lot_no: l.lotNo, item_code: l.p.item.item_code, ...dims(l.p.size),
      item_name: l.p.item.item_name, customer_name: l.p.customer.name, machine_id: l.machine.id, operator_name: l.operator,
      shift_id: l.shift.id, coil_no: l.coil.coilNo, grade: l.coil.grade, coil_size: l.coil.coilSize, coil_wt: l.coil.coilWt.toFixed(2),
      inspection_plan_id: plan.id, inspector_id: inspectorFor(l.shift),
    };
    const failSet = l.machine.kind === 'SLIT' ? FAILS.slit : FAILS.sheet;
    // ---- FPI
    // FPI is taken on the first pieces - within the run even for a short lot.
    const runMinutes = minutesBetween(l.startAt, l.endAt || addMin(now, 600));
    const fpiAt = addMin(l.startAt, Math.max(2, Math.min(randInt(8, 20), Math.floor(runMinutes * 0.3))));
    if (fpiAt < now) {
      const decided = addMin(fpiAt, randInt(10, 25));
      const producedAtFpi = Math.max(1, Math.min(l.produced, Math.floor(minutesBetween(l.startAt, fpiAt) * l.plan.perMin)));
      const ins = { ...base, l, plan, stage: 'FPI', inspection_type: 'FPI', sample_size: 1, quantity_produced: producedAtFpi, at: fpiAt, history: [], results: [], defects: [] };
      ins.history.push([null, 'UNDER_INSPECTION', fpiAt, 'First piece inspection started']);
      if (decided > now) {
        ins.status = 'UNDER_INSPECTION';
        ins.attempt_no = 1;
        ins.results = paramResults(l, plan, null, 1).map((r) => ({ ...r, actual_value: chance(0.5) ? r.actual_value : null, result: null }));
      } else if (chance(0.05)) {
        const fail = pick(failSet);
        const reopen = addMin(decided, randInt(30, 60));
        const final = addMin(reopen, randInt(10, 20));
        ins.history.push(['UNDER_INSPECTION', 'REWORK_REQUIRED', decided, fail.reason], ['REWORK_REQUIRED', 'UNDER_INSPECTION', reopen, 'Reopened for re-inspection after rework'], ['UNDER_INSPECTION', 'APPROVED', final, 'Re-set confirmed OK']);
        Object.assign(ins, { status: 'APPROVED', attempt_no: 2, decided_at: final, quantity_accepted: 1, quantity_rework: 0, quantity_rejected: 0, remarks: `First piece re-checked after correction (${fail.root.toLowerCase()})` });
        ins.results = paramResults(l, plan, fail, 1).concat(paramResults(l, plan, null, 2));
      } else {
        ins.history.push(['UNDER_INSPECTION', 'APPROVED', decided, null]);
        Object.assign(ins, { status: 'APPROVED', attempt_no: 1, decided_at: decided, quantity_accepted: 1, quantity_rework: 0, quantity_rejected: 0, remarks: 'First piece OK - production cleared' });
        ins.results = paramResults(l, plan, null, 1);
      }
      inspections.push(ins);
    }
    // ---- LPI
    if (l.status !== 'COMPLETED') continue;
    const lpiAt = addMin(l.endAt, randInt(10, 60));
    if (lpiAt >= now) continue; // waiting in the LPI queue
    const decided = addMin(lpiAt, randInt(15, 45));
    const ins = { ...base, l, plan, stage: 'LPI', inspection_type: 'FINAL', sample_size: plan.sample, quantity_produced: l.produced, at: lpiAt, history: [], results: [], defects: [] };
    ins.history.push([null, 'UNDER_INSPECTION', lpiAt, 'Last piece inspection started']);
    const ageHours = minutesBetween(decided, now) / 60;
    const produced = l.produced;
    if (decided > now) {
      ins.status = 'UNDER_INSPECTION';
      ins.attempt_no = 1;
      ins.results = paramResults(l, plan, null, 1).map((r, i) => (i < 4 ? r : { ...r, actual_value: null, result: null }));
      inspections.push(ins);
      continue;
    }
    let outcome = weighted([['APPROVED', 80], ['APPROVED_WITH_DEVIATION', 7], ['PARTIALLY_ACCEPTED', 7], ['REWORK_REQUIRED', 2], ['HOLD', 2], ['REJECTED', 1.5]]);
    // The demo always has one open Hold and one open Rework from the last day to walk through.
    if (ageHours < 20 && ageHours > 2 && !openStates.has('HOLD')) outcome = 'HOLD';
    else if (ageHours < 20 && ageHours > 2 && !openStates.has('REWORK_REQUIRED') && outcome !== 'HOLD') outcome = 'REWORK_REQUIRED';
    if (ageHours < 20 && ['HOLD', 'REWORK_REQUIRED'].includes(outcome)) openStates.add(outcome);
    // A whole-lot rejection in the current shift would read as Quality 0% / OEE 0% on the live
    // dashboard - keep those to earlier days.
    if (outcome === 'REJECTED' && ageHours < 24) outcome = 'PARTIALLY_ACCEPTED';
    const fail = outcome === 'APPROVED' ? null : pick(failSet);
    ins.attempt_no = 1;
    ins.results = paramResults(l, plan, fail, 1);
    const setDecision = (status, at, q, extra = {}) => Object.assign(ins, { status, decided_at: at, quantity_accepted: q[0], quantity_rework: q[1], quantity_rejected: q[2], ...extra });
    if (outcome === 'APPROVED') {
      ins.history.push(['UNDER_INSPECTION', 'APPROVED', decided, null]);
      setDecision('APPROVED', decided, [produced, 0, 0], { remarks: 'All parameters within specification' });
    } else if (outcome === 'APPROVED_WITH_DEVIATION') {
      ins.history.push(['UNDER_INSPECTION', 'APPROVED_WITH_DEVIATION', decided, 'Accepted with customer concurrence']);
      setDecision('APPROVED_WITH_DEVIATION', decided, [produced, 0, 0], { remarks: `${fail.reason} - marginal, accepted with customer concurrence`, root_cause: fail.root, corrective_action: fail.ca, preventive_action: fail.pa });
    } else if (outcome === 'PARTIALLY_ACCEPTED' || outcome === 'REJECTED') {
      const rejected = outcome === 'REJECTED' ? produced : Math.max(1, Math.round(produced * between(0.02, 0.06)));
      const rework = outcome === 'REJECTED' ? 0 : chance(0.4) ? Math.max(1, Math.round(produced * between(0.01, 0.03))) : 0;
      ins.history.push(['UNDER_INSPECTION', outcome, decided, fail.reason]);
      setDecision(outcome, decided, [produced - rejected - rework, rework, rejected], { rejection_reason: fail.reason, root_cause: fail.root, corrective_action: fail.ca, preventive_action: fail.pa, remarks: outcome === 'REJECTED' ? 'Lot rejected - segregated for scrap / customer review' : 'Defective sheets segregated, balance accepted' });
      const secondDefect = outcome === 'PARTIALLY_ACCEPTED' && rejected >= 4 && chance(0.4) ? pick(failSet.filter((f) => f.defect !== fail.defect)) : null;
      const firstQty = secondDefect ? Math.ceil(rejected * 0.7) : rejected;
      ins.defects.push({ code: fail.defect, qty: firstQty, notes: fail.reason, at: decided });
      if (secondDefect) ins.defects.push({ code: secondDefect.defect, qty: rejected - firstQty, notes: secondDefect.reason, at: decided });
      ins.capa = { corrective: fail.ca, preventive: fail.pa, at: decided };
    } else if (outcome === 'REWORK_REQUIRED') {
      ins.history.push(['UNDER_INSPECTION', 'REWORK_REQUIRED', decided, fail.reason]);
      if (ageHours < 20) {
        setDecision('REWORK_REQUIRED', decided, [0, produced, 0], { rejection_reason: fail.reason, root_cause: fail.root, corrective_action: fail.ca, remarks: 'Lot held for rework before re-inspection' });
      } else {
        const reopen = addMin(decided, randInt(180, 480));
        const final = addMin(reopen, randInt(20, 50));
        ins.history.push(['REWORK_REQUIRED', 'UNDER_INSPECTION', reopen, 'Reopened for re-inspection after rework'], ['UNDER_INSPECTION', 'APPROVED', final, 'Rework verified OK']);
        ins.attempt_no = 2;
        ins.results = ins.results.concat(paramResults(l, plan, null, 2));
        setDecision('APPROVED', final, [produced, 0, 0], { root_cause: fail.root, corrective_action: fail.ca, preventive_action: fail.pa, remarks: `Accepted after rework (${fail.reason.toLowerCase()})` });
      }
    } else if (outcome === 'HOLD') {
      ins.history.push(['UNDER_INSPECTION', 'HOLD', decided, 'Awaiting customer concurrence']);
      if (ageHours < 20) {
        setDecision('HOLD', decided, [null, null, null], { remarks: `${fail.reason} - on hold pending customer decision` });
      } else {
        const resume = addMin(decided, randInt(240, 900));
        const final = addMin(resume, randInt(10, 30));
        ins.history.push(['HOLD', 'UNDER_INSPECTION', resume, 'Resumed from Hold'], ['UNDER_INSPECTION', 'APPROVED_WITH_DEVIATION', final, 'Customer accepted deviation']);
        setDecision('APPROVED_WITH_DEVIATION', final, [produced, 0, 0], { root_cause: fail.root, corrective_action: fail.ca, preventive_action: fail.pa, remarks: `${fail.reason} - customer accepted deviation` });
      }
    }
    // release accepted quantity to Finished Goods
    if (['APPROVED', 'APPROVED_WITH_DEVIATION', 'PARTIALLY_ACCEPTED'].includes(ins.status) && ins.quantity_accepted > 0) {
      const relAt = addMin(ins.decided_at, randInt(15, 150));
      const recent = minutesBetween(ins.decided_at, now) < 180;
      if (relAt < now && !(recent && chance(0.5))) ins.released_at = relAt;
    }
    inspections.push(ins);
  }
  inspections.sort((a, b) => a.at - b.at);
  const qiRows = [];
  const qiprRows = [];
  const qishRows = [];
  const qidRows = [];
  const capaRows = [];
  inspections.forEach((ins, i) => {
    ins.id = i + 1;
    const released = !!ins.released_at;
    qiRows.push({
      id: ins.id, inspection_no: nums.next('QIR', ins.at), machine_planning_id: ins.machine_planning_id, stage: ins.stage, order_no: ins.order_no,
      lot_no: ins.lot_no, item_code: ins.item_code, thick: ins.thick, width: ins.width, length: ins.length, item_name: ins.item_name, customer_name: ins.customer_name,
      machine_id: ins.machine_id, operator_name: ins.operator_name, shift_id: ins.shift_id, quantity_produced: Number(ins.quantity_produced).toFixed(2),
      coil_no: ins.coil_no, grade: ins.grade, coil_size: ins.coil_size, coil_wt: ins.coil_wt, inspection_plan_id: ins.inspection_plan_id,
      inspection_type: ins.inspection_type, sample_size: ins.sample_size, inspection_datetime: fmtDt(ins.at), inspector_id: ins.inspector_id,
      attempt_no: ins.attempt_no, status: ins.status,
      quantity_accepted: ins.quantity_accepted != null ? Number(ins.quantity_accepted).toFixed(2) : null,
      quantity_rework: ins.quantity_rework != null ? Number(ins.quantity_rework).toFixed(2) : null,
      quantity_rejected: ins.quantity_rejected != null ? Number(ins.quantity_rejected).toFixed(2) : null,
      rejection_reason: ins.rejection_reason ?? null, root_cause: ins.root_cause ?? null, corrective_action: ins.corrective_action ?? null,
      preventive_action: ins.preventive_action ?? null, remarks: ins.remarks ?? null, decided_at: ins.decided_at ? fmtDt(ins.decided_at) : null,
      released_to_inventory: released ? 1 : 0, released_at: released ? fmtDt(ins.released_at) : null, released_by: released ? ins.inspector_id : null,
      ext_sync_status: released ? 'SENT' : null, ext_sync_attempts: released ? 1 : 0, ext_sync_claimed_at: null,
      ext_synced_at: released ? fmtDt(new Date(ins.released_at.getTime() + 3000)) : null, ext_sync_error: null,
      ext_sync_response: released ? '{"success":true,"message":"Produced quantity updated successfully"}' : null,
      created_at: fmtDt(ins.at), updated_at: fmtDt(ins.released_at || ins.decided_at || ins.at),
    });
    for (const r of ins.results) qiprRows.push({ inspection_id: ins.id, ...r });
    for (const [from, to, at, remarks] of ins.history) {
      qishRows.push({ inspection_id: ins.id, from_status: from, to_status: to, changed_by: ins.inspector_id, changed_at: fmtDt(at), remarks });
    }
    for (const d of ins.defects) {
      qidRows.push({ inspection_id: ins.id, attempt_no: ins.attempt_no, defect_catalog_id: m.defects[d.code].id, quantity_rejected: Number(d.qty).toFixed(2), notes: d.notes, created_by: ins.inspector_id, created_at: fmtDt(d.at) });
    }
    if (ins.capa) {
      const ageDays = minutesBetween(ins.capa.at, now) / 1440;
      const status = ageDays > 6 ? 'CLOSED' : ageDays > 2 ? 'IN_PROGRESS' : 'OPEN';
      capaRows.push({
        inspection_id: ins.id, corrective_action: ins.capa.corrective, preventive_action: ins.capa.preventive, owner_id: m.users['DEMO-PS-01'],
        due_date: fmtDate(addDays(ins.capa.at, 7)), status, closed_at: status === 'CLOSED' ? fmtDt(addDays(ins.capa.at, randInt(3, 6))) : null,
        closed_by: status === 'CLOSED' ? m.users['DEMO-PS-01'] : null, created_by: ins.inspector_id, created_at: fmtDt(ins.capa.at),
        updated_by: ins.inspector_id, updated_at: fmtDt(ins.capa.at),
      });
    }
    if (ins.decided_at) {
      audit.push({
        user_id: ins.inspector_id, action: 'DECISION', module: 'quality_inspection', record_id: String(ins.id),
        old_value: JSON.stringify({ status: 'UNDER_INSPECTION' }), new_value: JSON.stringify({ status: ins.status, quantityAccepted: ins.quantity_accepted }),
        remarks: null, ip_address: '192.168.1.52', created_at: fmtDt(ins.decided_at),
      });
    }
  });

  // ---------------------------------------------------------------- inventory
  const events = [];
  for (const ins of inspections) {
    if (!ins.released_at) continue;
    const l = ins.l;
    // Stock is counted in KG (migration 064): accepted Sheets / Slits x this lot's weight per piece,
    // same formula a real release uses; the count itself rides along as `pieces` on the receipt.
    const pieces = Number(ins.quantity_accepted);
    const qty = computeProducedWeight({ machine_type: l.machine.machine_type, ...dims(l.p.size), coil_size: l.coil.coilSize, coil_wt: l.coil.coilWt, produced_qty: pieces });
    if (!(qty > 0)) continue;
    const key = { item_code: l.p.item.item_code, size: l.p.size, lot_no: l.lotNo, wpp: qty / pieces };
    events.push({ type: 'RECEIPT', at: ins.released_at, key, qty, pieces, ins, l });
    let loc = m.defaultLocationId;
    const bay = m.bays[l.machine.kind];
    if (bay && chance(0.65)) {
      const moveAt = addMin(ins.released_at, randInt(60, 300));
      if (moveAt < now) {
        events.push({ type: 'TRANSFER', at: moveAt, key, qty, from: loc, to: bay });
        loc = bay;
      }
    }
    const r = rand();
    // 92% dispatched in full within 1-3 days, 5% part-dispatched, the rest still in store.
    if (r < 0.97) {
      const dispAt = addMin(ins.released_at, randInt(18 * 60, 3 * 24 * 60));
      if (dispAt < now) events.push({ type: 'DISPATCH', at: dispAt, key, qty: r < 0.92 ? qty : Math.floor(qty * between(0.6, 0.8)), loc, l });
    }
  }
  events.sort((a, b) => a.at - b.at);
  const stock = new Map();
  const skey = (k, loc) => `${k.item_code}|${k.size}|${k.lot_no}|${loc}`;
  const bal = (k, loc) => stock.get(skey(k, loc)) || { ...k, loc, available: 0, hold: 0, created: null, updated: null };
  const setBal = (b, at) => {
    b.created = b.created || at;
    b.updated = at;
    stock.set(skey(b, b.loc), b);
  };
  const locOf = (k) => [...stock.values()].find((b) => b.item_code === k.item_code && b.size === k.size && b.lot_no === k.lot_no && b.available > 0);
  const itRows = [];
  const transferRows = [];
  const holdRows = [];
  const adjRows = [];
  const tx = (type, at, k, qty, loc, extra = {}) =>
    itRows.push({
      transaction_no: nums.next('INV', at), transaction_type: type, item_code: k.item_code, ...dims(k.size), lot_no: k.lot_no,
      quantity: Number(qty).toFixed(2), pieces: extra.pieces != null ? Number(extra.pieces).toFixed(2) : null, warehouse_id: m.warehouseId, location_id: loc, production_order_id: extra.orderId ?? null,
      quality_inspection_id: extra.qiId ?? null, machine_id: extra.machineId ?? null, reference_type: extra.refType ?? null,
      reference_id: extra.refId ?? null, remarks: extra.remarks ?? null, created_by: extra.by ?? m.adminId, created_at: fmtDt(at),
    });
  for (const e of events) {
    if (e.type === 'RECEIPT') {
      const b = bal(e.key, m.defaultLocationId);
      b.available += e.qty;
      setBal(b, e.at);
      tx('QUALITY_ACCEPTANCE', e.at, e.key, e.qty, m.defaultLocationId, {
        orderId: e.l.orderId, qiId: e.ins.id, machineId: e.l.machine.id, refType: 'QUALITY_INSPECTION', refId: e.ins.id, pieces: e.pieces,
        remarks: `Quality acceptance for inspection ${qiRows[e.ins.id - 1].inspection_no}`, by: e.ins.inspector_id,
      });
    } else if (e.type === 'TRANSFER') {
      const from = bal(e.key, e.from);
      const qty = Math.min(e.qty, from.available);
      if (qty <= 0) continue;
      from.available -= qty;
      setBal(from, e.at);
      const to = bal(e.key, e.to);
      to.available += qty;
      setBal(to, e.at);
      const trfNo = nums.next('TRF', e.at);
      transferRows.push({ id: transferRows.length + 1, transfer_no: trfNo, item_code: e.key.item_code, ...dims(e.key.size), lot_no: e.key.lot_no, quantity: qty.toFixed(2), from_warehouse_id: m.warehouseId, from_location_id: e.from, to_warehouse_id: m.warehouseId, to_location_id: e.to, remarks: 'Moved from receipt area to storage bay', created_by: m.adminId, created_at: fmtDt(e.at) });
      tx('TRANSFER_OUT', e.at, e.key, qty, e.from, { refType: 'STOCK_TRANSFER', refId: transferRows.length, remarks: `Transfer ${trfNo}` });
      tx('TRANSFER_IN', e.at, e.key, qty, e.to, { refType: 'STOCK_TRANSFER', refId: transferRows.length, remarks: `Transfer ${trfNo}` });
    } else if (e.type === 'DISPATCH') {
      const b = locOf(e.key);
      if (!b) continue;
      const qty = Math.min(e.qty, b.available);
      if (qty <= 0) continue;
      b.available -= qty;
      setBal(b, e.at);
      const dc = `DC/${String(e.at.getFullYear()).slice(-2)}-${pad(e.at.getMonth() + 1)}/${randInt(1200, 4999)}`;
      const veh = `KA-${pick(['01', '04', '05', '51', '52', '53'])}-${pick(['AB', 'C', 'D', 'MK', 'AA'])}-${randInt(1000, 9999)}`;
      tx('DISPATCH', e.at, e.key, qty, b.loc, { remarks: `Dispatched to ${e.l.p.customer.name} against ${dc}, vehicle ${veh}` });
    }
  }
  // Two quality holds on stock still in the store (one already released) and two stock-count
  // adjustments - each dated after that stock's last movement, so the ledger stays in order.
  const afterLastMove = (b, minAgo) => {
    const candidate = addMin(now, -minAgo);
    const earliest = addMin(b.updated, 60);
    return earliest > candidate ? earliest : candidate;
  };
  const inStore = shuffle([...stock.values()].filter((b) => b.available >= 20 && addMin(b.updated, 60) < addMin(now, -400)));
  inStore.slice(0, 2).forEach((b, i) => {
    const at = afterLastMove(b, randInt(i === 0 ? 2000 : 300, i === 0 ? 3000 : 900));
    const qty = Math.max(5, Math.floor(b.available * between(0.2, 0.4)));
    b.available -= qty;
    b.hold += qty;
    setBal(b, at);
    const holdNo = nums.next('HLD', at);
    const hold = { id: holdRows.length + 1, hold_no: holdNo, item_code: b.item_code, ...dims(b.size), lot_no: b.lot_no, warehouse_id: m.warehouseId, location_id: b.loc, quantity: qty.toFixed(2), status: 'ON_HOLD', reason: i === 0 ? 'Customer complaint on similar lot - hold for re-verification' : 'Surface rust noticed on top bundle - QC to re-inspect', held_by: m.users['DEMO-QE-01'], held_at: fmtDt(at), released_by: null, released_at: null, release_remarks: null };
    holdRows.push(hold);
    tx('HOLD', at, b, qty, b.loc, { refType: 'STOCK_HOLD', refId: hold.id, remarks: `Hold ${holdNo}: ${hold.reason}`, by: m.users['DEMO-QE-01'] });
    const relAt = addMin(at, randInt(240, 360));
    if (i === 0 && relAt < now) {
      b.available += qty;
      b.hold -= qty;
      setBal(b, relAt);
      Object.assign(hold, { status: 'RELEASED', released_by: m.users['DEMO-QE-01'], released_at: fmtDt(relAt), release_remarks: 'Re-verified OK - released for dispatch' });
      tx('RELEASE', relAt, b, qty, b.loc, { refType: 'STOCK_HOLD', refId: hold.id, remarks: `Release of hold ${holdNo}`, by: m.users['DEMO-QE-01'] });
    }
  });
  inStore.slice(2, 4).forEach((b, i) => {
    const at = afterLastMove(b, randInt(200, 400));
    const out = i === 0;
    // 2 sheets damaged / 1 sheet found - in KG at the lot's weight per piece.
    const qty = Math.round((out ? 2 : 1) * b.wpp * 100) / 100;
    b.available += out ? -qty : qty;
    setBal(b, at);
    const adjNo = nums.next('ADJ', at);
    adjRows.push({ id: adjRows.length + 1, adjustment_no: adjNo, item_code: b.item_code, ...dims(b.size), lot_no: b.lot_no, warehouse_id: m.warehouseId, location_id: b.loc, quantity: qty.toFixed(2), direction: out ? 'OUT' : 'IN', reason: out ? 'Physical stock verification - 2 sheets damaged in handling' : 'Physical stock verification - 1 sheet excess found', created_by: m.adminId, created_at: fmtDt(at) });
    tx(out ? 'ADJUSTMENT_OUT' : 'ADJUSTMENT_IN', at, b, qty, b.loc, { refType: 'STOCK_ADJUSTMENT', refId: adjRows.length, remarks: `Adjustment ${adjNo}` });
  });
  // Ledger numbers follow time order within each day (holds/adjustments were added last).
  itRows.sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const k of [...nums.counters.keys()]) if (k.startsWith('INV|')) nums.counters.delete(k);
  for (const r of itRows) r.transaction_no = nums.next('INV', new Date(r.created_at.replace(' ', 'T')));
  const fgiRows = [...stock.values()].map((b) => ({
    item_code: b.item_code, ...dims(b.size), lot_no: b.lot_no, warehouse_id: m.warehouseId, location_id: b.loc,
    available_qty: b.available.toFixed(2), reserved_qty: '0.00', hold_qty: b.hold.toFixed(2), created_at: fmtDt(b.created), updated_at: fmtDt(b.updated),
  }));

  // ---------------------------------------------------------------- quality observations
  const OBS = [
    ['Oil patches observed on top sheet of bundle', 'MINOR', 'SCR', 'RESOLVED', 'Oiler nozzle cleaned'],
    ['Edge burr increasing towards end of coil', 'MAJOR', 'BUR', 'IN_PROGRESS', 'Blade change planned in next changeover'],
    ['Coil telescoping observed at recoiler', 'MAJOR', 'CAM', 'OPEN', null],
    ['Rust on outer wraps of mother coil - first 3 wraps scrapped', 'MAJOR', 'RST', 'CLOSED', 'Supplier informed, covered storage arranged'],
    ['Cut length variation of +6 mm on 4 sheets', 'CRITICAL', 'LEN', 'RESOLVED', 'Encoder wheel cleaned and length re-calibrated'],
  ];
  const recentDone = shuffle(lots.filter((l) => l.status === 'COMPLETED' && minutesBetween(l.endAt, now) < 7 * 1440));
  const obsRows = [];
  const obsHist = [];
  OBS.forEach(([details, severity, defect, status, action], i) => {
    const l = recentDone.find((x) => (defect === 'CAM') === (x.machine.kind === 'SLIT') && !obsRows.some((o) => o.machine_planning_id === x.id));
    if (!l) return;
    const raisedAt = addMin(l.startAt, randInt(30, 120));
    const resolvedAt = ['RESOLVED', 'CLOSED'].includes(status) ? addMin(raisedAt, randInt(120, 600)) : null;
    const closedAt = status === 'CLOSED' ? addMin(resolvedAt, randInt(600, 1800)) : null;
    const id = i + 1;
    obsRows.push({
      id, observation_no: nums.next('OBS', raisedAt), machine_planning_id: l.id, production_order_id: l.orderId, machine_id: l.machine.id,
      shift_id: l.shift.id, order_no: l.orderNo, lot_no: l.lotNo, item_code: l.p.item.item_code, item_name: l.p.item.item_name,
      customer_name: l.p.customer.name, defect_catalog_id: m.defects[defect].id, observation_details: details, severity,
      quantity_affected: severity === 'CRITICAL' ? '4.00' : null, corrective_action: action, responsible_user_id: m.users['DEMO-PS-01'],
      status, raised_by: inspectorFor(l.shift), raised_at: fmtDt(raisedAt), resolved_at: resolvedAt ? fmtDt(resolvedAt) : null,
      resolved_by: resolvedAt ? m.users['DEMO-PS-01'] : null, closed_at: closedAt ? fmtDt(closedAt) : null, closed_by: closedAt ? inspectorFor(l.shift) : null,
      created_at: fmtDt(raisedAt), updated_at: fmtDt(closedAt || resolvedAt || raisedAt),
    });
    obsHist.push({ observation_id: id, from_status: null, to_status: 'OPEN', changed_by: inspectorFor(l.shift), changed_at: fmtDt(raisedAt), remarks: 'Observation raised' });
    if (status !== 'OPEN') obsHist.push({ observation_id: id, from_status: 'OPEN', to_status: 'IN_PROGRESS', changed_by: m.users['DEMO-PS-01'], changed_at: fmtDt(addMin(raisedAt, 30)), remarks: 'Investigation started' });
    if (resolvedAt) obsHist.push({ observation_id: id, from_status: 'IN_PROGRESS', to_status: 'RESOLVED', changed_by: m.users['DEMO-PS-01'], changed_at: fmtDt(resolvedAt), remarks: action });
    if (closedAt) obsHist.push({ observation_id: id, from_status: 'RESOLVED', to_status: 'CLOSED', changed_by: inspectorFor(l.shift), changed_at: fmtDt(closedAt), remarks: 'Verified effective' });
  });

  // ---------------------------------------------------------------- write everything
  audit.sort((a, b) => a.created_at.localeCompare(b.created_at));
  await insertRows(conn, 'production_order', orderRows);
  await insertRows(conn, 'machine_planning', mpRows);
  await insertRows(conn, 'downtime_logs', dtRows);
  await insertRows(conn, 'quality_inspections', qiRows);
  await insertRows(conn, 'quality_inspection_parameter_results', qiprRows);
  await insertRows(conn, 'quality_inspection_status_history', qishRows);
  await insertRows(conn, 'quality_inspection_defects', qidRows);
  await insertRows(conn, 'quality_capa', capaRows);
  await insertRows(conn, 'quality_observations', obsRows);
  await insertRows(conn, 'quality_observation_status_history', obsHist);
  await insertRows(conn, 'stock_transfers', transferRows);
  await insertRows(conn, 'stock_holds', holdRows);
  await insertRows(conn, 'stock_adjustments', adjRows);
  await insertRows(conn, 'inventory_transactions', itRows);
  await insertRows(conn, 'finished_goods_inventory', fgiRows);
  await insertRows(conn, 'audit_logs', audit);
  await insertRows(conn, 'production_order_no_sequences', nums.rows(['ORD']).map((r) => ({ sequence_date: r.sequence_date, last_number: r.last_number })));
  await insertRows(conn, 'quality_inspection_no_sequences', nums.rows(['QIR']).map((r) => ({ sequence_date: r.sequence_date, last_number: r.last_number })));
  await insertRows(conn, 'quality_observation_no_sequences', nums.rows(['OBS']).map((r) => ({ sequence_date: r.sequence_date, last_number: r.last_number })));
  await insertRows(conn, 'inventory_no_sequences', nums.rows(['INV', 'TRF', 'HLD', 'ADJ']));
  await insertRows(conn, 'production_order_priority_sequence', [{ id: 1, last_priority: priorityCounter }]);

  const count = (arr, f) => arr.filter(f).length;
  return {
    now: fmtDt(now),
    currentShift: currentShift?.shift_name ?? '(between shifts)',
    orders: orderRows.length,
    planRows: mpRows.length,
    completed: count(lots, (l) => l.status === 'COMPLETED'),
    running: count(lots, (l) => l.status === 'RUNNING'),
    stopped: count(lots, (l) => l.status === 'STOPPED'),
    notStarted: count(mpRows, (r) => r.production_status === 'NOT_STARTED'),
    downtime: dtRows.length,
    openDowntime: count(dtRows, (r) => !r.ended_at),
    inspections: qiRows.length,
    underInspection: count(qiRows, (r) => r.status === 'UNDER_INSPECTION'),
    awaitingLpi: count(lots, (l) => l.status === 'COMPLETED' && !inspections.some((i) => i.l === l && i.stage === 'LPI')),
    awaitingRelease: count(qiRows, (r) => r.stage === 'LPI' && ['APPROVED', 'APPROVED_WITH_DEVIATION', 'PARTIALLY_ACCEPTED'].includes(r.status) && !r.released_to_inventory),
    inventoryTx: itRows.length,
    stockLines: count(fgiRows, (r) => Number(r.available_qty) > 0),
    observations: obsRows.length,
    breakdownMachine: breakdownMachine?.machine_code,
    maintenanceMachine: idleMachine?.machine_code,
  };
}

// ================================================================ main
async function main() {
  if (!/^[A-Za-z0-9_]+$/.test(DEMO_DB)) throw new Error(`Invalid DEMO_DB_NAME: ${DEMO_DB}`);
  if (DEMO_DB === SRC_DB) {
    throw new Error(
      `The source DB is the demo DB itself (${DEMO_DB}). DB_NAME is pointing at the demo - set DEMO_SOURCE_DB_NAME to the real database name in .env.`
    );
  }
  const conn = await mysql.createConnection({
    host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, charset: 'utf8mb4', dateStrings: true,
  });
  try {
    console.log(`Source (read only): ${SRC_DB}  ->  Demo: ${DEMO_DB}`);
    await cloneSchemaAndMasters(conn);
    const masters = await enrichMasters(conn);
    const summary = await generate(conn, masters);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('Demo data generated:', summary);
    console.log(`\nRun the backend with DB_NAME=${DEMO_DB} (and PRODUCED_QTY_API_ENABLED=false) to use it.`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Demo build failed:', err.message);
  process.exit(1);
});
