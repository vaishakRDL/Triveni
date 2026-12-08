// One-off backfill: completes machine_planning rows whose Produced Weight already reaches the
// planned Qty (kg) but which were saved before that completion rule existed (the old rule compared
// produced_qty - sheets/slits - against quantity, so they stayed STOPPED/RUNNING/NOT_STARTED and
// never reached the Quality LPI queue). Applies exactly the same rule and SQL a fresh produced-qty
// save would (utils/producedWeight.js#reachesPlannedQty + poDetail.repository#updateProducedQty).
//
//   node scripts/backfillWeightCompletion.js          -> dry run, lists the rows
//   node scripts/backfillWeightCompletion.js --apply  -> completes them
require('dotenv').config();
const { pool } = require('../src/config/database');
const { reachesPlannedQty, computeProducedWeight } = require('../src/utils/producedWeight');
const poDetailRepository = require('../src/repositories/poDetail.repository');
const auditService = require('../src/services/audit.service');

async function main() {
  const apply = process.argv.includes('--apply');
  const [rows] = await pool.query(
    `SELECT mp.id, mp.lot_no, mp.size, mp.coil_size, mp.coil_wt, mp.quantity, mp.produced_qty,
            mp.production_status, m.machine_code, m.machine_type
     FROM machine_planning mp
     JOIN machines m ON m.id = mp.machine_id
     WHERE mp.production_status IN ('RUNNING', 'STOPPED', 'NOT_STARTED') AND mp.produced_qty > 0`
  );

  const due = rows.filter((r) => reachesPlannedQty(r, r.produced_qty));
  if (!due.length) {
    console.log('No rows to complete.');
    return;
  }
  for (const r of due) {
    console.log(
      `#${r.id} ${r.machine_code} lot ${r.lot_no} [${r.production_status}] produced ${r.produced_qty} -> ` +
        `${computeProducedWeight(r)} kg >= Qty ${r.quantity}`
    );
    if (apply) {
      await poDetailRepository.updateProducedQty(r.id, r.produced_qty, true);
      await auditService.record({
        action: 'UPDATE',
        module: 'machine_planning',
        recordId: r.id,
        oldValue: { production_status: r.production_status },
        newValue: { production_status: 'COMPLETED' },
        remarks: 'Completed by backfill - Produced Weight already reached planned Qty',
      });
    }
  }
  console.log(apply ? `Completed ${due.length} row(s).` : `${due.length} row(s) would be completed - rerun with --apply.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
