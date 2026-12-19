/* eslint-disable no-console */
/**
 * Builds / reconciles coil stock from production lines that carry Coil Info.
 *
 *   node scripts/buildCoilStock.js            -> dry run: shows what would be created / consumed
 *   node scripts/buildCoilStock.js --apply    -> writes it
 *
 * For every line with a Coil No (oldest first): the coil is found or created (the first Coil Wt
 * seen for a coil becomes its Opening Stock, stamped at the line's production start), the line is
 * linked to it, and its consumption is synced - completed lines consume their Produced Weight,
 * stamped at the line's completion time. Uses exactly the same code as the live app
 * (services/coilStock.service.js), and is idempotent: running it again only books what is missing,
 * so it also works as a reconciliation after any failed sync.
 *
 * Run `npm run migrate` first (migration 066_coil_stock.sql). Take a database backup before --apply.
 */
require('dotenv').config();
const { pool, withTransaction } = require('../src/config/database');
const coilStock = require('../src/services/coilStock.service');
const coilRepository = require('../src/repositories/coil.repository');
const { computeProducedWeight } = require('../src/utils/producedWeight');

const APPLY = process.argv.includes('--apply');

(async () => {
  const [[{ db }]] = await pool.query('SELECT DATABASE() AS db');
  const [[hasTable]] = await pool.query(
    "SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'coils'"
  );
  if (!hasTable.n) throw new Error(`Table "coils" not found in ${db} - run npm run migrate first`);

  const [lines] = await pool.query(
    `SELECT mp.*, m.machine_type, COALESCE(mp.production_start_at, mp.created_at) AS mapped_at
     FROM machine_planning mp LEFT JOIN machines m ON m.id = mp.machine_id
     WHERE mp.coil_no IS NOT NULL AND TRIM(mp.coil_no) <> ''
     ORDER BY COALESCE(mp.production_start_at, mp.created_at), mp.id`
  );
  console.log(`Database: ${db}  |  mode: ${APPLY ? 'APPLY' : 'DRY RUN'}`);
  console.log(`Lines with Coil Info: ${lines.length}`);

  if (!APPLY) {
    const coils = new Map();
    let completed = 0;
    let kg = 0;
    for (const l of lines) {
      const no = coilStock.normalizeCoilNo(l.coil_no);
      if (!coils.has(no)) coils.set(no, Number(l.coil_wt) || 0);
      if (l.production_status === 'COMPLETED') {
        completed += 1;
        kg += computeProducedWeight(l) || 0;
      }
    }
    const existing = await Promise.all([...coils.keys()].map((no) => coilRepository.findByCoilNo(no)));
    const opening = [...coils.values()].reduce((s, w) => s + w, 0);
    console.log(`Distinct coils: ${coils.size} (${existing.filter(Boolean).length} already exist)`);
    console.log(`Opening stock from first Coil Wt per coil: ${opening.toFixed(2)} kg`);
    console.log(`Completed lines that will consume: ${completed}, total produced weight ${kg.toFixed(2)} kg`);
    console.log('\nNothing written. Re-run with --apply to build coil stock.');
    process.exit(0);
  }

  let linked = 0;
  for (const l of lines) {
    const coil = await withTransaction((conn) =>
      coilStock.ensureCoil(
        {
          coilNo: coilStock.normalizeCoilNo(l.coil_no),
          grade: l.grade,
          coilSize: l.coil_size,
          coilWt: l.coil_wt,
          division: l.division,
          lineId: l.id,
          at: l.mapped_at,
        },
        conn
      )
    );
    if (l.coil_id !== coil.id) {
      await coilRepository.setLineCoil(l.id, coil.id);
      linked += 1;
    }
  }
  let booked = 0;
  for (const l of lines) {
    const done = await coilStock.syncLineConsumption(l.id, { at: l.production_end_at || null });
    booked += done.length;
  }
  const [[t]] = await pool.query(
    `SELECT COUNT(*) AS coils, SUM(opening_weight) AS opening, SUM(consumed_weight) AS consumed, SUM(shortage_weight) AS shortage,
            SUM(opening_weight + additional_weight - consumed_weight) AS remaining FROM coils`
  );
  console.log(`Lines linked: ${linked}, consumption entries booked: ${booked}`);
  console.log(
    `Coils: ${t.coils}  opening ${Number(t.opening).toFixed(2)} kg  consumed ${Number(t.consumed).toFixed(2)} kg  remaining ${Number(t.remaining).toFixed(2)} kg  shortage ${Number(t.shortage).toFixed(2)} kg`
  );
  process.exit(0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
