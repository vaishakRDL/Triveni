const { pool } = require('../config/database');

/** Oldest-first batch of not-yet-processed rows - FIFO, same "process readings in the order they
 * arrived" property MQTT gives for free by being a stream. json_data is already the raw JSON
 * string (TEXT column) - identical to what mqttClient.service.js hands processMessage() from a
 * live MQTT message, so no reshaping is needed before reusing that same pipeline. */
async function findUnprocessedBatch(limit = 50) {
  const [rows] = await pool.query(`SELECT * FROM raw_data WHERE is_processed = 0 ORDER BY id LIMIT :limit`, { limit });
  return rows;
}

async function markProcessed(id) {
  await pool.query(`UPDATE raw_data SET is_processed = 1, processed_at = NOW() WHERE id = :id`, { id });
}

/** Same as markProcessed but for a whole batch in one round trip - jsonDataSource.service.js uses
 * this instead of calling markProcessed per row, since a backlog of thousands of rows would
 * otherwise mean one UPDATE per row on top of the one already needed to process each. */
async function markProcessedBatch(ids) {
  if (!ids.length) return;
  await pool.query(`UPDATE raw_data SET is_processed = 1, processed_at = NOW() WHERE id IN (:ids)`, { ids });
}

/** Writes one unprocessed row - the HTTP ingest endpoint (rawData.service.js#ingest, for a
 * gateway/device that can call this API instead of writing to raw_data directly) and manual
 * tests/seeding of the polling consumer both go through this. */
async function insert(jsonData) {
  const [result] = await pool.query(`INSERT INTO raw_data (json_data) VALUES (:jsonData)`, {
    jsonData: typeof jsonData === 'string' ? jsonData : JSON.stringify(jsonData),
  });
  return result.insertId;
}

async function countUnprocessed() {
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM raw_data WHERE is_processed = 0`);
  return total;
}

module.exports = { findUnprocessedBatch, markProcessed, markProcessedBatch, insert, countUnprocessed };
