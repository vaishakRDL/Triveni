/* eslint-disable no-console */
/**
 * One-time conversion of existing Finished Goods stock from Sheets / Slits to KG (migration 064 -
 * stock is counted in KG from now on). Run AFTER `npm run migrate`:
 *
 *   node scripts/convertInventoryToKg.js            -> dry run: shows what would change, writes nothing
 *   node scripts/convertInventoryToKg.js --apply    -> converts, in one transaction
 *
 * How: every lot that came into stock through a Quality release has a weight per piece (its
 * inspection's own snapshot run through utils/producedWeight.js - the same formula a release now
 * uses). Each QUALITY_ACCEPTANCE transaction keeps its count in `pieces` and its quantity becomes
 * KG; every other movement / hold / transfer / adjustment of that lot is multiplied by the lot's
 * weight per piece; balances are then rebuilt from the converted ledger so stock == ledger exactly.
 * Lots with no Quality release (or whose weight can't be calculated) are listed - --apply refuses
 * while any exist unless --skip-unconvertible is given (those rows are then left untouched).
 * Runs once: a marker row in schema_migrations blocks a second run.
 */
require('dotenv').config();
const { pool, withTransaction } = require('../src/config/database');
const { acceptedWeight } = require('../src/utils/producedWeight');

const MARKER = 'data:064_inventory_quantity_in_kg';
const APPLY = process.argv.includes('--apply');
const SKIP = process.argv.includes('--skip-unconvertible');
const lotKey = (r) => [r.item_code, r.thick ?? '', r.width ?? '', r.length ?? '', r.lot_no ?? ''].join('|');
const r2 = (n) => Math.round(n * 100) / 100;

const IN_TYPES = ['QUALITY_ACCEPTANCE', 'TRANSFER_IN', 'ADJUSTMENT_IN', 'RELEASE'];
const OUT_TYPES = ['DISPATCH', 'TRANSFER_OUT', 'ADJUSTMENT_OUT', 'HOLD'];

(async () => {
  const [[{ db }]] = await pool.query('SELECT DATABASE() AS db');
  console.log(`Database: ${db}  (${APPLY ? 'APPLY' : 'dry run'})\n`);
  const [[col]] = await pool.query(
    `SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'inventory_transactions' AND COLUMN_NAME = 'pieces'`
  );
  if (!col.n) throw new Error('Run `npm run migrate` first (migration 064 adds inventory_transactions.pieces).');
  const [[done]] = await pool.query('SELECT COUNT(*) AS n FROM schema_migrations WHERE filename = ?', [MARKER]);
  if (done.n) {
    console.log('Already converted (marker present) - nothing to do.');
    process.exit(0);
  }

  // Weight per piece for every Quality release.
  const [qa] = await pool.query(
    `SELECT it.id, it.item_code, it.thick, it.width, it.length, it.lot_no, it.quantity, qi.*, m.machine_type, it.id AS tx_id
     FROM inventory_transactions it
     JOIN quality_inspections qi ON qi.id = it.quality_inspection_id
     JOIN machines m ON m.id = qi.machine_id
     WHERE it.transaction_type = 'QUALITY_ACCEPTANCE'`
  );
  const txWpp = new Map(); // tx id -> kg per piece
  const lotAgg = new Map(); // lot -> { kg, pcs }
  for (const r of qa) {
    // Weight of the released count itself (exactly what a release now posts), not 1 piece x count -
    // the formula rounds to 0.01 kg, which would compound when multiplied up.
    const kg = acceptedWeight({ ...r, quantity_accepted: r.quantity });
    if (!(kg > 0) || !(Number(r.quantity) > 0)) continue;
    txWpp.set(r.tx_id, kg / Number(r.quantity));
    const k = lotKey(r);
    const a = lotAgg.get(k) || { kg: 0, pcs: 0 };
    a.kg += kg;
    a.pcs += Number(r.quantity);
    lotAgg.set(k, a);
  }
  const lotWpp = new Map([...lotAgg].map(([k, a]) => [k, a.pcs ? a.kg / a.pcs : null]));

  const [txs] = await pool.query('SELECT * FROM inventory_transactions');
  const [holds] = await pool.query('SELECT * FROM stock_holds');
  const [transfers] = await pool.query('SELECT * FROM stock_transfers');
  const [adjs] = await pool.query('SELECT * FROM stock_adjustments');
  const [fgi] = await pool.query('SELECT * FROM finished_goods_inventory');

  const unconvertible = new Map();
  const note = (r, where) => {
    const k = lotKey(r);
    if (!lotWpp.get(k)) unconvertible.set(k, [...(unconvertible.get(k) || []), where]);
  };
  [...txs.map((r) => [r, 'transaction ' + r.transaction_no]), ...holds.map((r) => [r, 'hold ' + r.hold_no]),
    ...transfers.map((r) => [r, 'transfer ' + r.transfer_no]), ...adjs.map((r) => [r, 'adjustment ' + r.adjustment_no]),
    ...fgi.map((r) => [r, `balance #${r.id}`])].forEach(([r, w]) => note(r, w));

  console.log(`Lots with a weight per piece: ${lotWpp.size}`);
  for (const [k, w] of [...lotWpp].slice(0, 10)) console.log(`  ${k}  ->  ${w?.toFixed(4)} kg / piece`);
  if (lotWpp.size > 10) console.log(`  ... and ${lotWpp.size - 10} more`);
  if (unconvertible.size) {
    console.log(`\nUNCONVERTIBLE lots (no Quality release, or weight not calculable): ${unconvertible.size}`);
    for (const [k, w] of unconvertible) console.log(`  ${k}: ${w.slice(0, 4).join(', ')}${w.length > 4 ? ' ...' : ''}`);
  }
  if (!APPLY) {
    console.log('\nDry run only - re-run with --apply to convert.');
    process.exit(0);
  }
  if (unconvertible.size && !SKIP) {
    console.log('\nRefusing to apply while unconvertible lots exist (add --skip-unconvertible to leave them untouched).');
    process.exit(1);
  }

  await withTransaction(async (c) => {
    // Ledger: QA keeps its count in pieces, quantity -> KG; everything else x lot weight per piece.
    const converted = [];
    for (const t of txs) {
      const wpp = t.transaction_type === 'QUALITY_ACCEPTANCE' ? txWpp.get(t.id) ?? lotWpp.get(lotKey(t)) : lotWpp.get(lotKey(t));
      if (!wpp) continue;
      const kg = r2(Number(t.quantity) * wpp);
      const pieces = t.transaction_type === 'QUALITY_ACCEPTANCE' ? Number(t.quantity) : null;
      await c.query('UPDATE inventory_transactions SET quantity = ?, pieces = ? WHERE id = ?', [kg, pieces, t.id]);
      converted.push({ ...t, quantity: kg });
    }
    for (const [table, rows] of [['stock_holds', holds], ['stock_transfers', transfers], ['stock_adjustments', adjs]]) {
      for (const r of rows) {
        const wpp = lotWpp.get(lotKey(r));
        if (wpp) await c.query(`UPDATE ${table} SET quantity = ? WHERE id = ?`, [r2(Number(r.quantity) * wpp), r.id]);
      }
    }
    // Balances rebuilt from the converted ledger, per lot + location, so stock == ledger exactly.
    const bal = new Map();
    for (const t of converted) {
      const k = `${lotKey(t)}|${t.location_id}`;
      const b = bal.get(k) || { avail: 0, hold: 0 };
      const q = Number(t.quantity);
      if (IN_TYPES.includes(t.transaction_type)) b.avail += q;
      if (OUT_TYPES.includes(t.transaction_type)) b.avail -= q;
      if (t.transaction_type === 'HOLD') b.hold += q;
      if (t.transaction_type === 'RELEASE') b.hold -= q;
      bal.set(k, b);
    }
    for (const f of fgi) {
      const wpp = lotWpp.get(lotKey(f));
      if (!wpp) continue;
      const b = bal.get(`${lotKey(f)}|${f.location_id}`) || { avail: 0, hold: 0 };
      await c.query('UPDATE finished_goods_inventory SET available_qty = ?, hold_qty = ?, reserved_qty = ? WHERE id = ?', [
        r2(Math.max(b.avail, 0)),
        r2(Math.max(b.hold, 0)),
        r2(Number(f.reserved_qty) * wpp),
        f.id,
      ]);
    }
    await c.query('INSERT INTO schema_migrations (filename) VALUES (?)', [MARKER]);
  });
  console.log('\nConverted. Stock is now in KG; Quality releases keep their Sheets / Slits in `pieces`.');
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
