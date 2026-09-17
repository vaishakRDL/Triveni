const { pool } = require('../config/database');

async function get(key, connection = pool) {
  const [rows] = await connection.query(`SELECT * FROM system_settings WHERE setting_key = :key`, { key });
  return rows[0] || null;
}

async function set(key, value, updatedBy) {
  await pool.query(
    `INSERT INTO system_settings (setting_key, setting_value, updated_by)
     VALUES (:key, :value, :updatedBy)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
    { key, value: String(value), updatedBy: updatedBy ?? null }
  );
  return get(key);
}

module.exports = { get, set };
