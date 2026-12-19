// The whitelist a machine's Quality Report layout_json is allowed to reference - shared by the
// PDF renderer (qualityInspectionPdf.service.js, which resolves each "source" key against the
// inspection/lot/parameterResults context) and the template CRUD service (which validates a saved
// layout never names a section type or field source outside this list, and exposes it to the
// admin builder UI as the set of pickable options). Nothing in a layout_json is ever evaluated as
// code - it only ever indexes into this fixed map - so an admin editing a template can never do
// more than choose from a form, never inject arbitrary rendering logic.

function fmtDate(d) {
  if (!d) return null;
  return new Date(d).toLocaleDateString('en-GB');
}

function fmtDateTime(d) {
  if (!d) return null;
  const date = new Date(d);
  return `${date.toLocaleDateString('en-GB')} ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function fmtTime(d) {
  if (!d) return null;
  return new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function findParam(results, name) {
  return results.find((r) => r.parameter_name.toLowerCase() === name.toLowerCase());
}

function paramValue(results, name) {
  const p = findParam(results, name);
  return p?.actual_value ? String(p.actual_value) : null;
}

function paramOkNg(results, name) {
  const p = findParam(results, name);
  if (!p || !p.result) return null;
  return p.result === 'PASS' ? 'OK' : 'NG';
}

// Structural constants for the slitting-process sections - fixed by the physical process (slit
// positions, thickness measurement points), not something a per-machine layout redefines. A
// layout only controls whether these sections appear, their title, and (for visualChecks) which
// checks are listed.
const SLIT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const THICKNESS_POINTS = ['W.S.', 'Center', 'D.S.'];

// unitTable/unitSubpointGrid/unitValueGrid/unitCheckGrid are for lines with multiple parallel
// physical units per lot (e.g. CTL/Shearing's up-to-4 packets) where a value is recorded per
// unit x row, not just per row like slitTable/thicknessGrid/visualChecks. `units` is a
// per-template list (not a fixed structural constant like SLIT_LETTERS), since how many parallel
// units a line runs is a property of that line, not the physical process. Parameter names read
// from quality_inspection_parameter_results follow `${unit} - ${row} - ${subpoint}` (or without
// the subpoint segment where a row has none) - see qualityInspectionPdf.service.js's
// renderUnitTable/renderUnitSubpointGrid/renderUnitValueGrid/renderUnitCheckGrid.
const SECTION_TYPES = [
  'fieldGrid',
  'slitTable',
  'thicknessGrid',
  'highlightValue',
  'visualChecks',
  'otherParameters',
  'remarks',
  'signatures',
  'unitTable',
  'unitSubpointGrid',
  'unitValueGrid',
  'unitCheckGrid',
];

// label: shown in the admin builder's "add field" dropdown. resolve(ctx): ctx = { inspection, lot,
// parameterResults } - see buildContext() in qualityInspectionPdf.service.js.
const FIELD_SOURCES = {
  inspection_no: { label: 'Inspection No.', resolve: (ctx) => ctx.inspection.inspection_no },
  order_no: { label: 'Order No.', resolve: (ctx) => ctx.inspection.order_no },
  lot_no: { label: 'Lot No.', resolve: (ctx) => ctx.inspection.lot_no },
  item_code: { label: 'Item Code', resolve: (ctx) => ctx.inspection.item_code },
  item_name: { label: 'Item Name', resolve: (ctx) => ctx.inspection.item_name },
  customer_name: { label: 'Customer Name', resolve: (ctx) => ctx.inspection.customer_name },
  machine_code: { label: 'Machine No.', resolve: (ctx) => ctx.inspection.machine_code },
  machine_name: { label: 'Machine Name', resolve: (ctx) => ctx.inspection.machine_name },
  operator_name: { label: 'Operator Name', resolve: (ctx) => ctx.inspection.operator_name },
  shift_name: { label: 'Shift', resolve: (ctx) => ctx.inspection.shift_name },
  coil_no: { label: 'Coil No.', resolve: (ctx) => ctx.inspection.coil_no },
  grade: { label: 'Grade', resolve: (ctx) => ctx.inspection.grade },
  coil_size: { label: 'Coil Size', resolve: (ctx) => ctx.inspection.coil_size },
  coil_wt: { label: 'Coil Wt (kg)', resolve: (ctx) => (ctx.inspection.coil_wt != null ? String(ctx.inspection.coil_wt) : null) },
  inspection_type: { label: 'Inspection Type', resolve: (ctx) => ctx.inspection.inspection_type },
  sample_size: { label: 'Sample Size', resolve: (ctx) => ctx.inspection.sample_size },
  attempt_no: { label: 'Attempt No.', resolve: (ctx) => ctx.inspection.attempt_no },
  quantity_produced: { label: 'Produced Sheets / Slits (Nos)', resolve: (ctx) => ctx.inspection.quantity_produced },
  produced_weight: {
    label: 'Produced Weight (KG)',
    resolve: (ctx) => (ctx.inspection.produced_weight != null ? Number(ctx.inspection.produced_weight).toFixed(2) : null),
  },
  quantity_accepted: { label: 'Quantity Accepted', resolve: (ctx) => ctx.inspection.quantity_accepted },
  quantity_rework: { label: 'Quantity Rework', resolve: (ctx) => ctx.inspection.quantity_rework },
  quantity_rejected: { label: 'Quantity Rejected', resolve: (ctx) => ctx.inspection.quantity_rejected },
  rejection_reason: { label: 'Rejection Reason', resolve: (ctx) => ctx.inspection.rejection_reason },
  root_cause: { label: 'Root Cause', resolve: (ctx) => ctx.inspection.root_cause },
  corrective_action: { label: 'Corrective Action', resolve: (ctx) => ctx.inspection.corrective_action },
  preventive_action: { label: 'Preventive Action', resolve: (ctx) => ctx.inspection.preventive_action },
  remarks: { label: 'Remarks', resolve: (ctx) => ctx.inspection.remarks },
  inspector_full_name: { label: 'Inspector', resolve: (ctx) => ctx.inspection.inspector_full_name },
  inspection_datetime: { label: 'Inspection Date', resolve: (ctx) => fmtDate(ctx.inspection.inspection_datetime) },
  lot_start_time: { label: 'Coil - Start Time', resolve: (ctx) => (ctx.lot ? fmtTime(ctx.lot.production_start_at) : null) },
  lot_end_time: { label: 'Coil - End Time', resolve: (ctx) => (ctx.lot ? fmtTime(ctx.lot.production_end_at) : null) },
  status_label: { label: 'Status', resolve: (ctx) => ctx.inspection.status?.replace(/_/g, ' ') },
  decided_at: { label: 'Decided At', resolve: (ctx) => fmtDateTime(ctx.inspection.decided_at) },
  released_label: {
    label: 'Released to Inventory',
    resolve: (ctx) => (ctx.inspection.released_to_inventory ? `Yes (${fmtDateTime(ctx.inspection.released_at)})` : 'No'),
  },
  input_width: { label: 'Actual Width of Input Coil', resolve: (ctx) => paramValue(ctx.parameterResults, 'Actual Width of Input Coil') },
};

function resolveField(source, ctx) {
  const field = FIELD_SOURCES[source];
  return field ? field.resolve(ctx) : null;
}

/** Every parameter name a layout's own sections already surface by name (slit widths/weights,
 * thickness readings, grouped-unit cells, ...) - both renderers (PDF's otherParameters, Excel's
 * equivalent) use this to filter down to genuinely leftover parameters, so the two stay in sync
 * without duplicating this logic. */
function computeConsumedParameterNames(sections) {
  const consumedNames = new Set();
  sections.forEach((s) => {
    if (s.type === 'slitTable') SLIT_LETTERS.forEach((l) => consumedNames.add(`Slit ${l} - Width`).add(`Slit ${l} - Weight`));
    if (s.type === 'thicknessGrid') THICKNESS_POINTS.forEach((p) => consumedNames.add(`Thickness - ${p} - Start`).add(`Thickness - ${p} - End`));
    if (s.type === 'highlightValue' && s.source === 'input_width') consumedNames.add('Actual Width of Input Coil');
    if (s.type === 'visualChecks') (s.checks || []).forEach((c) => consumedNames.add(c.toLowerCase()));
    if (s.type === 'unitTable') {
      (s.units || []).forEach((unit) => {
        for (let n = 1; n <= (s.rowCount || 0); n += 1) (s.metrics || []).forEach((m) => consumedNames.add(`${unit} - Sr ${n} - ${m}`));
        if (s.totalRowLabel) consumedNames.add(`${unit} - ${s.totalRowLabel}`);
      });
    }
    if (s.type === 'unitSubpointGrid') {
      (s.units || []).forEach((unit) => (s.rows || []).forEach((r) => (s.subpoints || []).forEach((sp) => consumedNames.add(`${unit} - ${r} - ${sp}`))));
    }
    if (s.type === 'unitValueGrid') {
      (s.units || []).forEach((unit) => (s.rows || []).forEach((r) => consumedNames.add(`${unit} - ${r}`)));
    }
    if (s.type === 'unitCheckGrid') {
      (s.units || []).forEach((unit) => (s.checks || []).forEach((c) => consumedNames.add(`${unit} - ${c}`)));
    }
  });
  return consumedNames;
}

module.exports = {
  SECTION_TYPES,
  FIELD_SOURCES,
  SLIT_LETTERS,
  THICKNESS_POINTS,
  resolveField,
  computeConsumedParameterNames,
  fmtDate,
  fmtDateTime,
  fmtTime,
  findParam,
  paramValue,
  paramOkNg,
};
