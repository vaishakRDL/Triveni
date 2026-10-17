const dayjs = require('dayjs');
const customParseFormat = require('dayjs/plugin/customParseFormat');
dayjs.extend(customParseFormat);

/** Normalizes a header cell value for tolerant matching against configured column_header -
 * collapses any run of whitespace (including the embedded newline in "PLAN\n QTY IN MT") to a
 * single space so header matching doesn't care how the sheet actually wrapped the text. */
function normalizeHeader(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseQuantity(value) {
  const num = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(num) ? num : null;
}

// The sheet mixes real Excel date cells (ExcelJS hands these back as JS Date objects) with plain
// typed text in a handful of formats a planner might type by hand - tried in order, first match
// wins. Returns 'YYYY-MM-DD' or null (never throws - an unparseable date is just "no date").
const TEXT_DATE_FORMATS = ['DD-MM-YY', 'DD.MM.YY', 'DD-MM-YYYY', 'DD.MM.YYYY', 'D-M-YY', 'D.M.YY', 'YYYY-MM-DD'];
function parseFlexibleDate(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return dayjs(value).isValid() ? dayjs(value).format('YYYY-MM-DD') : null;
  const str = String(value).trim();
  if (!str) return null;
  for (const fmt of TEXT_DATE_FORMATS) {
    const parsed = dayjs(str, fmt, true);
    if (parsed.isValid()) return parsed.format('YYYY-MM-DD');
  }
  return null;
}

module.exports = { normalizeHeader, parseQuantity, parseFlexibleDate };
