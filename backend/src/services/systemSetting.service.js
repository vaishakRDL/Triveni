const systemSettingRepository = require('../repositories/systemSetting.repository');
const rawDataRepository = require('../repositories/rawData.repository');
const mqttClientService = require('./mqttClient.service');
const jsonDataSourceService = require('./jsonDataSource.service');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const auditService = require('./audit.service');

const DATA_SOURCE_KEY = 'data_source';
const SOURCES = { MQTT: 'MQTT', JSON: 'JSON' };

async function getDataSource() {
  const row = await systemSettingRepository.get(DATA_SOURCE_KEY);
  // No row yet (a DB that hasn't run migration 044's seed insert) defaults to MQTT - matches
  // "MQTT is enabled by default" and prior behavior before this setting existed.
  return row?.setting_value === SOURCES.JSON ? SOURCES.JSON : SOURCES.MQTT;
}

/**
 * The single place that decides which data source should actually be running right now, and
 * makes it so - stopping whichever one isn't selected BEFORE starting the other, so the two can
 * never both be active even for the moment in between. Called both at server startup (server.js)
 * and immediately whenever the selection changes (setDataSource below) - "start/stop dynamically",
 * not just on the next restart.
 */
async function applyDataSourceState() {
  const source = await getDataSource();
  if (source === SOURCES.JSON) {
    mqttClientService.stop();
    jsonDataSourceService.start();
  } else {
    jsonDataSourceService.stop();
    mqttClientService.start();
  }
  return source;
}

async function getDataSourceStatus() {
  const source = await getDataSource();
  // unprocessedCount is fetched regardless of which source is active - it's a genuinely useful
  // thing to see on the MQTT card too (e.g. "12 unprocessed" hints at a backlog building up from
  // before, or from something still writing to raw_data even while JSON mode isn't selected).
  const unprocessedCount = await rawDataRepository.countUnprocessed();
  return {
    source,
    mqtt: {
      connected: source === SOURCES.MQTT && mqttClientService.isConnected(),
      brokerUrl: env.mqtt.brokerUrl || null,
      topic: env.mqtt.productionTopic,
    },
    json: {
      running: source === SOURCES.JSON && jsonDataSourceService.isRunning(),
      unprocessedCount,
      batchSize: env.jsonDataSource.batchSize,
      idleDelayMs: env.jsonDataSource.idleDelayMs,
    },
  };
}

async function setDataSource(source, req) {
  if (source !== SOURCES.MQTT && source !== SOURCES.JSON) {
    throw ApiError.badRequest('Data source must be either MQTT or JSON');
  }
  const before = await getDataSource();
  await systemSettingRepository.set(DATA_SOURCE_KEY, source, req.user.id);
  await applyDataSourceState();
  logger.info(`Data source switched to ${source}`, { changedBy: req.user.id, previous: before });
  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'system_settings',
    recordId: DATA_SOURCE_KEY,
    oldValue: { dataSource: before },
    newValue: { dataSource: source },
  });
  return getDataSourceStatus();
}

module.exports = { SOURCES, getDataSource, applyDataSourceState, getDataSourceStatus, setDataSource };
