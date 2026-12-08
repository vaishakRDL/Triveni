// Item dimensions - Thick / Width / Length (mm) - are stored as three separate numeric columns
// everywhere (machine_planning, quality_inspections, items, inventory tables). Length is NULL for a
// coil / slit (no cut length). Nothing here produces a value that gets stored combined:
// formatDimensions is for display/report text only.

/** A positive number, or null for blank / non-numeric input ("C" for coil, "", null). */
function toDim(value) {
  if (value == null) return null;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  const text = String(value).trim();
  if (!text) return null;
  const n = Number(text.replace(/[^0-9.]/g, ''));
  return /\d/.test(text) && Number.isFinite(n) && n > 0 ? n : null;
}

/** Splits a legacy combined size text - "2.00 x 1250 x 2500" / "3.80 X 150 X C" - into
 * { thick, width, length } by position (Thickness x Width x Length). Used only for inputs that still
 * arrive combined (old-format API rows, the Excel SIZE column) and for operator-typed coil sizes. */
function parseSizeText(size) {
  if (size == null || String(size).trim() === '') return { thick: null, width: null, length: null };
  const parts = String(size).split(/x/i).map(toDim);
  return { thick: parts[0] ?? null, width: parts[1] ?? null, length: parts[2] ?? null };
}

/** True when at least one dimension is present. */
function hasDimensions(d) {
  return d != null && (d.thick != null || d.width != null || d.length != null);
}

function fmt(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  // Thickness keeps 2 decimals (2.00), widths/lengths show as whole mm when they are whole.
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(3)));
}

/** "2.00 x 1250 x 2500" / "3.80 x 150 x C" - display only. Empty string when nothing is set. */
function formatDimensions(d) {
  if (!hasDimensions(d)) return '';
  const thick = d.thick != null ? Number(d.thick).toFixed(2) : '-';
  const width = d.width != null ? fmt(d.width) : '-';
  const length = d.length != null ? fmt(d.length) : 'C';
  return `${thick} x ${width} x ${length}`;
}

/** The dimension fields picked off any object (row, request body), normalised to number|null. */
function pickDimensions(obj) {
  return { thick: toDim(obj?.thick), width: toDim(obj?.width), length: toDim(obj?.length) };
}

module.exports = { toDim, parseSizeText, hasDimensions, formatDimensions, pickDimensions };
