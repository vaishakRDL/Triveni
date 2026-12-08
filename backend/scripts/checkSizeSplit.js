/* eslint-disable no-console */
/**
 * Read-only pre-flight for migration 063_split_size_dimensions.sql (Size -> Thick / Width / Length).
 * Run BEFORE `npm run migrate`:
 *
 *   node scripts/checkSizeSplit.js
 *
 * Lists, per table, every distinct size text and how it will split, flags any value that won't split
 * cleanly into Thickness x Width x Length (Length may be "C" = coil), and any stock balances whose
 * size texts differ but split to the same dimensions (those would collide on the new unique key).
 * Changes nothing. Exit code 1 when something needs fixing first.
 */
require('dotenv').config();
const { pool } = require('../src/config/database');
const { parseSizeText } = require('../src/utils/dimensions');

const TABLES = [
  'machine_planning',
  'quality_inspections',
  'items',
  'finished_goods_inventory',
  'inventory_transactions',
  'stock_transfers',
  'stock_adjustments',
  'stock_holds',
];

// "2.00 x 1250 x 2500", "3.80 X 150 X C" - 3 parts, numbers, last may be C.
const CLEAN = /^\s*\d*\.?\d+\s*x\s*\d*\.?\d+\s*x\s*(\d*\.?\d+|c)\s*$/i;

(async () => {
  let problems = 0;
  const [[{ db }]] = await pool.query('SELECT DATABASE() AS db');
  console.log(`Database: ${db}\n`);

  for (const table of TABLES) {
    const [[hasSize]] = await pool.query(
      `SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = 'size'`,
      { table }
    );
    if (!hasSize.n) {
      console.log(`${table}: no size column (already migrated)`);
      continue;
    }
    const [rows] = await pool.query(`SELECT size, COUNT(*) AS n FROM ${table} GROUP BY size ORDER BY n DESC`);
    const bad = rows.filter((r) => r.size != null && String(r.size).trim() !== '' && !CLEAN.test(r.size));
    const blank = rows.filter((r) => r.size == null || String(r.size).trim() === '').reduce((s, r) => s + Number(r.n), 0);
    console.log(`${table}: ${rows.length} distinct sizes, ${blank} blank rows${bad.length ? `, ${bad.length} UNCLEAN` : ''}`);
    for (const r of bad) {
      problems += 1;
      console.log(`   ! "${r.size}" (${r.n} rows) -> ${JSON.stringify(parseSizeText(r.size))}`);
    }
  }

  // Stock balance collisions on the new key.
  const [[hasFgiSize]] = await pool.query(
    `SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'finished_goods_inventory' AND COLUMN_NAME = 'size'`
  );
  if (hasFgiSize.n) {
    const [fgi] = await pool.query('SELECT id, item_code, size, lot_no, warehouse_id, location_id FROM finished_goods_inventory');
    const seen = new Map();
    for (const r of fgi) {
      const d = parseSizeText(r.size);
      const key = [r.item_code, d.thick ?? 0, d.width ?? 0, d.length ?? 0, r.lot_no, r.warehouse_id, r.location_id].join('|');
      if (seen.has(key)) {
        problems += 1;
        console.log(`   ! stock rows #${seen.get(key)} and #${r.id} collide after the split (${r.item_code} ${r.lot_no})`);
      } else seen.set(key, r.id);
    }
  }

  console.log(problems ? `\n${problems} problem(s) - fix these before running the migration.` : '\nAll sizes split cleanly - safe to migrate.');
  process.exit(problems ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
