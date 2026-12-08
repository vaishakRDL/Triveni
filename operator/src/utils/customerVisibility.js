// Customer-name visibility for operators, by the line item's Division (DIV):
//   TRD -> the real customer is never shown; the operator sees "Triveni" instead.
//   SSD (and any other division) -> the actual customer name, unchanged.
// Applied where planning rows enter the operator app (API responses + live socket updates - see
// api/machinePlanning.api.js and hooks/useProductionSocket.js), so every operator screen only
// ever has the masked name to render.

export const MASKED_CUSTOMER_NAME = 'Triveni';
const MASKED_DIVISIONS = new Set(['TRD']);

export const isCustomerMasked = (row) => MASKED_DIVISIONS.has(String(row?.division ?? '').trim().toUpperCase());

/** A planning row with customer_name replaced by "Triveni" for TRD; other rows returned as-is. */
export function maskCustomer(row) {
  if (!row || typeof row !== 'object' || !isCustomerMasked(row)) return row;
  return { ...row, customer_name: MASKED_CUSTOMER_NAME };
}

/** maskCustomer over an array (or passes a non-array through untouched). */
export const maskCustomers = (rows) => (Array.isArray(rows) ? rows.map(maskCustomer) : rows);
