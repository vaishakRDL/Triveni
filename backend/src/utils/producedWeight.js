// Produced Weight (kg) for a machine_planning row, derived on read from what's already on the
// row - never stored, so it always reflects the latest Produced Sheets / Slits and Coil Info.
//
// Sheet lines (every machine whose machine_type is not "Slitting"):
//   Thickness (mm) x Width (mm) x Length (mm) x 0.00000785 x Produced Sheets   -> kg
//   using the line item's own Thick / Width / Length columns.
//
// Slitting lines (machine_type = "Slitting", set in Machine Master):
//   (Coil Wt / Input Width) x Output Width x Produced Slits                    -> kg (Coil Wt is kg)
//   Input Width from the Coil Info's Coil Size (operator-typed text, e.g. "2.0 x 1250" or "1250"),
//   Output Width from the line item's own Width column.
//
// Returns null whenever an input is missing or unparseable - shown as "—", never a wrong number.

const { toDim } = require('./dimensions');

const STEEL_KG_PER_MM3 = 0.00000785;

/** "2.00 x 1250 x 2500" / "1.2X1250XC" / "1250 x 2.0 mm" -> [2, 1250, 2500] / [1.2, 1250, null] /
 * [1250, 2, null]. Non-numeric parts (the "C" for coil, units) become null. */
function parseSize(size) {
  if (!size) return [];
  return String(size)
    .split(/x/i)
    .map((part) => {
      const n = parseFloat(part.replace(/[^0-9.]/g, ''));
      return Number.isFinite(n) && n > 0 ? n : null;
    });
}

/** Thickness is the 1st dimension and width the 2nd (Thickness x Width x Length). */
function thicknessAndWidth(parts) {
  // Sizes are always written Thickness x Width x Length, so width is the middle (2nd) value -
  // read by position, never guessed from which number is larger.
  if (parts.length >= 2) return { thickness: parts[0] ?? null, width: parts[1] ?? null };
  // A single number (operators often type just the coil's width into Coil Size, e.g. "200") is
  // the width - enough for the slitting formula, which never needs thickness.
  if (parts.length === 1) return { thickness: null, width: parts[0] ?? null };
  return { thickness: null, width: null };
}

function isSlittingMachine(machineType) {
  return String(machineType || '').trim().toLowerCase() === 'slitting';
}

// toFixed on a value nudged by EPSILON, so a true half (21587.5 / 2 decimals is exact, but e.g.
// 21.5875 is stored as 21.58749999...) rounds up the way it would on paper.
const round2 = (n) => Number((n + Number.EPSILON * Math.max(1, Math.abs(n))).toFixed(2));

function computeProducedWeight(row) {
  const produced = Number(row.produced_qty);
  if (!Number.isFinite(produced) || produced < 0) return null;

  if (isSlittingMachine(row.machine_type)) {
    const coilWt = Number(row.coil_wt);
    const { width: inputWidth } = thicknessAndWidth(parseSize(row.coil_size));
    const outputWidth = toDim(row.width);
    if (!(coilWt > 0) || !inputWidth || !outputWidth) return null;
    return round2((coilWt / inputWidth) * outputWidth * produced);
  }

  const thickness = toDim(row.thick);
  const width = toDim(row.width);
  const length = toDim(row.length);
  if (!thickness || !width || !length) return null;
  return round2(thickness * width * length * STEEL_KG_PER_MM3 * produced);
}

/** Adds produced_weight to a row (or each row of an array); passes null/undefined through. */
function withProducedWeight(rowOrRows) {
  if (Array.isArray(rowOrRows)) return rowOrRows.map(withProducedWeight);
  if (!rowOrRows) return rowOrRows;
  return { ...rowOrRows, produced_weight: computeProducedWeight(rowOrRows) };
}

/** The completion rule for a machine_planning row: would producing `producedQty` sheets/slits
 * bring its Produced Weight up to the planned Qty (both in kg)? `row` must carry machine_type,
 * thick, width, length, coil_size, coil_wt and quantity. When the weight can't be calculated yet
 * (no Coil Info on a slitting line, missing dimensions) this is false - the row never auto-completes on a guess. */
function reachesPlannedQty(row, producedQty) {
  const weight = computeProducedWeight({ ...row, produced_qty: producedQty });
  const planned = Number(row.quantity);
  return weight != null && Number.isFinite(planned) && weight >= planned;
}

/** Produced Weight for a quality inspection, from its own snapshot of the lot (thick/width/length, coil_size,
 * coil_wt, quantity_produced - frozen when the inspection started) plus the machine's current
 * machine_type. Same formula as the planning row, so an LPI shows the weight the lot completed at. */
function withInspectionWeight(rowOrRows) {
  if (Array.isArray(rowOrRows)) return rowOrRows.map(withInspectionWeight);
  if (!rowOrRows) return rowOrRows;
  return {
    ...rowOrRows,
    produced_weight: computeProducedWeight({ ...rowOrRows, produced_qty: rowOrRows.quantity_produced }),
  };
}

/** KG for an inspection's accepted Sheets / Slits - what a Quality release adds to Finished Goods
 * stock (stock is counted in KG). Same formula and the inspection's own snapshot (dimensions, coil
 * info, machine_type); null when it can't be calculated. */
function acceptedWeight(inspection) {
  if (!inspection) return null;
  return computeProducedWeight({ ...inspection, produced_qty: inspection.quantity_accepted });
}

module.exports = { computeProducedWeight, withProducedWeight, withInspectionWeight, reachesPlannedQty, parseSize, acceptedWeight };
