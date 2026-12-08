// Item dimensions arrive from the API as three separate numbers - thick, width, length (mm);
// length is null for a coil / slit. These helpers are for display only - nothing here is sent back
// combined.

const num = (v) => (v == null || v === '' ? null : Number(v));

/** 2.000 -> "2.00" (thickness), 1250.000 -> "1250", 1219.5 -> "1219.5". */
export function formatDim(value, { decimals } = {}) {
  const n = num(value);
  if (n == null || !Number.isFinite(n)) return '';
  if (decimals != null) return n.toFixed(decimals);
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));
}

export const hasDimensions = (row) => row != null && [row.thick, row.width, row.length].some((v) => v != null && v !== '');

/** "2.00 x 1250 x 2500" / "3.80 x 150 x C" - '' when no dimension is set. */
export function formatDimensions(row) {
  if (!hasDimensions(row)) return '';
  const t = row.thick != null && row.thick !== '' ? formatDim(row.thick, { decimals: 2 }) : '-';
  const w = row.width != null && row.width !== '' ? formatDim(row.width) : '-';
  const l = row.length != null && row.length !== '' ? formatDim(row.length) : 'C';
  return `${t} x ${w} x ${l}`;
}

/** Thick / Width / Length DataTable columns. `get` maps a table row to the object carrying the
 * dimensions (defaults to the row itself). Length shows "C" (coil) when it's empty on a row that
 * has other dimensions. */
export function dimensionColumns(get = (row) => row) {
  return [
    { key: 'thick', label: 'Thick', render: (row) => formatDim(get(row)?.thick, { decimals: 2 }) || '—' },
    { key: 'width', label: 'Width', render: (row) => formatDim(get(row)?.width) || '—' },
    {
      key: 'length',
      label: 'Length',
      render: (row) => {
        const d = get(row);
        return formatDim(d?.length) || (hasDimensions(d) ? 'C' : '—');
      },
    },
  ];
}

/** The three dimension fields from a form, as numbers or null - for API request bodies. */
export const dimensionPayload = (form) => ({
  thick: num(form.thick) || null,
  width: num(form.width) || null,
  length: num(form.length) || null,
});

export const emptyDimensions = { thick: '', width: '', length: '' };
