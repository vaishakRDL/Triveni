const rawDataRepository = require('../repositories/rawData.repository');

/**
 * HTTP alternative to whatever external gateway/device otherwise writes rows into raw_data
 * directly (see rawData.repository.js#insert) - inserts as unprocessed, same as any other row.
 * Picked up by jsonDataSource.service.js's poller and run through the exact same
 * processMessage() pipeline MQTT messages use (mqttProduction.service.js) whenever JSON Data mode
 * is the active source; if MQTT mode is active instead, the row just waits, same as any other
 * out-of-band write to this table (see systemSetting.service.js#getDataSourceStatus) - never
 * rejected here based on which source happens to be selected right now.
 */
async function ingest(payload) {
  return rawDataRepository.insert(payload);
}

module.exports = { ingest };
