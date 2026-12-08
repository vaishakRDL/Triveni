const { pool } = require('../config/database');

async function findById(id, connection = pool) {
  const [rows] = await connection.query(`SELECT * FROM customers WHERE id = :id`, { id });
  return rows[0] || null;
}

async function findByCode(customerCode, connection = pool) {
  const [rows] = await connection.query(`SELECT * FROM customers WHERE customer_code = :customerCode`, { customerCode });
  return rows[0] || null;
}

/** Best-effort resolution of machine_planning's free-text customer_name to a Customers master row
 * - used only to find an Inspection Plan match at inspection-start time (see
 * qualityInspection.service.js#startInspection), never to enforce a real link. Case/whitespace-
 * insensitive since the same customer can easily have been typed with different casing across
 * different Excel uploads; returns null (no match, not an error) if nothing lines up, which just
 * means the customer+item-specific plan tier can't apply - matching falls back to the item-only/
 * generic tiers exactly as it did before this table existed. */
async function findByName(customerName, connection = pool) {
  if (!customerName) return null;
  const [rows] = await connection.query(
    `SELECT * FROM customers WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM(:customerName)) LIMIT 1`,
    { customerName }
  );
  return rows[0] || null;
}

/** Batch-resolves customer names to rows (active customers only), case/whitespace-insensitive -
 * used by the Production Order Excel import to check each row's Customer column is actually
 * registered in the Customers master before accepting it, mirroring machineRepository/
 * itemRepository's findCodesMap existence checks for Machine/Item. Keyed by the normalized
 * (lowercased, trimmed) name since that's how the import matches an Excel cell back to a row. */
async function findNamesMap(customerNames, connection = pool) {
  if (!customerNames.length) return new Map();
  const [rows] = await connection.query(
    `SELECT * FROM customers WHERE LOWER(TRIM(customer_name)) IN (:names) AND is_active = 1`,
    { names: customerNames.map((n) => n.toLowerCase().trim()) }
  );
  return new Map(rows.map((r) => [r.customer_name.toLowerCase().trim(), r]));
}

/** activeOnly defaults true - anywhere picking a customer for new data should only ever offer
 * currently-active ones; the master screen itself passes false to also show deactivated ones. */
async function findAll({ activeOnly = true, search, limit, offset } = {}) {
  const conditions = [];
  const params = {};
  if (activeOnly) conditions.push('is_active = 1');
  if (search) {
    conditions.push('(customer_code LIKE :search OR customer_name LIKE :search)');
    params.search = `%${search}%`;
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  // Oldest first, by id - the order customers were created/loaded in.
  const orderBy = 'ORDER BY id ASC';

  if (limit == null) {
    const [rows] = await pool.query(`SELECT * FROM customers ${where} ${orderBy}`, params);
    return { rows, total: rows.length };
  }
  const [rows] = await pool.query(
    `SELECT * FROM customers ${where} ${orderBy} LIMIT :limit OFFSET :offset`,
    { ...params, limit, offset }
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM customers ${where}`, params);
  return { rows, total };
}

async function create(data) {
  const [result] = await pool.query(
    `INSERT INTO customers (customer_code, customer_name, contact_person, phone, email, address, created_by)
     VALUES (:customerCode, :customerName, :contactPerson, :phone, :email, :address, :createdBy)`,
    {
      customerCode: data.customerCode,
      customerName: data.customerName,
      contactPerson: data.contactPerson ?? null,
      phone: data.phone ?? null,
      email: data.email ?? null,
      address: data.address ?? null,
      createdBy: data.createdBy ?? null,
    }
  );
  return findById(result.insertId);
}

// customer_code is immutable once created (same convention as Role Code / user email elsewhere) -
// only the descriptive fields and active state can change.
async function update(id, data, updatedBy) {
  await pool.query(
    `UPDATE customers
     SET customer_name = :customerName, contact_person = :contactPerson, phone = :phone,
         email = :email, address = :address, is_active = :isActive, updated_by = :updatedBy
     WHERE id = :id`,
    {
      id,
      customerName: data.customerName,
      contactPerson: data.contactPerson ?? null,
      phone: data.phone ?? null,
      email: data.email ?? null,
      address: data.address ?? null,
      isActive: data.isActive ?? 1,
      updatedBy: updatedBy ?? null,
    }
  );
  return findById(id);
}

/** Soft-delete: flips is_active off rather than a hard DELETE - a customer already referenced by
 * free-text customer_name on historical machine_planning/production_order rows must never vanish
 * from that history, it just disappears from active pickers going forward. */
async function deactivate(id, updatedBy) {
  await pool.query(`UPDATE customers SET is_active = 0, updated_by = :updatedBy WHERE id = :id`, {
    id,
    updatedBy: updatedBy ?? null,
  });
}

module.exports = { findById, findByCode, findByName, findNamesMap, findAll, create, update, deactivate };
