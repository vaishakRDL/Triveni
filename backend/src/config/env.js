require('dotenv').config();
const path = require('path');
const fs = require('fs');

const appRoot = process.pkg ? path.dirname(process.execPath) : process.cwd();
const envPath = path.join(appRoot, '.env');
if (fs.existsSync(envPath)) { require('dotenv').config({ path: envPath }); } else { require('dotenv').config(); }

function parseCorsOrigin(value) {
  const trimmed = (value || '').trim();
  if (!trimmed || trimmed === '*') return '*';
  if (trimmed.includes(',')) return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  return trimmed;
}

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function normalizeBrokerUrl(value) {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  return trimmed.includes('://') ? trimmed : `mqtt://${trimmed}`;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  corsOrigin: parseCorsOrigin(process.env.CORS_ORIGIN || 'http://localhost:5173'),

  db: {
    host: required('DB_HOST', 'localhost'),
    port: parseInt(process.env.DB_PORT || '3306', 10),
    database: required('DB_NAME'),
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD || '',
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  },

  jwt: {
    secret: required('JWT_SECRET'),
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    refreshSecret: required('JWT_REFRESH_SECRET'),
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  upload: {
    dir: process.env.UPLOAD_DIR || 'uploads',
    maxSizeMb: parseInt(process.env.MAX_UPLOAD_SIZE_MB || '25', 10),
  },

  seedAdmin: {
    email: process.env.SEED_ADMIN_EMAIL || 'admin@tiveni.local',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '300', 10),
  },

  coilLookup: {
    url: process.env.COIL_LOOKUP_API_URL || '',
    apiKey: process.env.COIL_LOOKUP_API_KEY || '',
    timeoutMs: parseInt(process.env.COIL_LOOKUP_API_TIMEOUT_MS || '8000', 10),
    // The plant IOT API is HTTPS with a self-signed certificate, which Node rejects by default.
    allowInsecureTls: process.env.COIL_LOOKUP_ALLOW_INSECURE_TLS === 'true',
  },

  // Optional feature, same pattern as coilLookup above - if PRODUCTION_PLAN_API_URL isn't set,
  // fetchExternalPlan() throws a plain "not configured" error instead of the Upload Production
  // Order screen's "Fetch from API" option silently doing nothing. The real API ("Schedule
  // Details API") is called as GET {url}/YYYY-MM-DD with a static token - exact header name
  // TBD, assumed Authorization: Bearer <token> until confirmed.
  productionPlanApi: {
    url: process.env.PRODUCTION_PLAN_API_URL || '',
    token: process.env.PRODUCTION_PLAN_API_TOKEN || '',
    // A day's plan can run to thousands of rows - 60s default leaves room for a slow upstream.
    timeoutMs: parseInt(process.env.PRODUCTION_PLAN_API_TIMEOUT_MS || '60000', 10),
    // Same as coilLookup.allowInsecureTls - for a third-party API with a self-signed HTTPS cert.
    allowInsecureTls: process.env.PRODUCTION_PLAN_API_ALLOW_INSECURE_TLS === 'true',
  },

  // Reports a line item's produced quantity back to the external scheduling software when its Last
  // Piece inspection is released to inventory: POST {url}/{division}
  // (e.g. https://192.168.1.205/IOTAPI/PostScheduleFromIoT/TRD). Optional - left blank, releases
  // still work and the call simply stays PENDING until it's configured (see
  // externalProducedQtySync.service.js). Token falls back to the Production Plan API's, since both
  // are the same IOTAPI host.
  producedQtyApi: {
    // Feature flag - the external call is made on Release to Inventory only when this is 'true'.
    // Off: releases never queue a report, nothing is sent, and the retry loop doesn't run.
    enabled: process.env.PRODUCED_QTY_API_ENABLED === 'true',
    url: process.env.PRODUCED_QTY_API_URL || '',
    token: process.env.PRODUCED_QTY_API_TOKEN || process.env.PRODUCTION_PLAN_API_TOKEN || '',
    timeoutMs: parseInt(process.env.PRODUCED_QTY_API_TIMEOUT_MS || '15000', 10),
    allowInsecureTls: process.env.PRODUCED_QTY_API_ALLOW_INSECURE_TLS === 'true',
    // Background retry of FAILED/PENDING calls: how often, and how many automatic attempts before
    // it stops and waits for a manual "Retry" from the inspection screen.
    retryIntervalMs: parseInt(process.env.PRODUCED_QTY_API_RETRY_INTERVAL_MS || '300000', 10),
    maxAutoAttempts: parseInt(process.env.PRODUCED_QTY_API_MAX_AUTO_ATTEMPTS || '10', 10),
  },

  // Where the frontend actually lives - used to build the reset-password link in the forgot-
  // password email. Falls back to CORS_ORIGIN (already the frontend's origin in every env this
  // app runs in) so nothing new needs setting just to get a correct link. CORS_ORIGIN can itself
  // be a comma-separated list (see parseCorsOrigin above) - unlike corsOrigin, this needs exactly
  // one URL, so only the first entry is used (the raw string previously ended up concatenated
  // straight into the reset link as one broken, comma-filled "URL").
  frontendUrl: process.env.FRONTEND_URL || (process.env.CORS_ORIGIN || '').split(',')[0].trim() || 'http://localhost:5173',

  // Optional feature, same pattern as coilLookup/mqtt above - if SMTP_HOST isn't set, mailer
  // .service.js just logs the message instead of sending it (fine for local dev, where a
  // console-logged reset link is more useful than a real inbox anyway).
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    fromAddress: process.env.SMTP_FROM || 'Triveni Steel ERP <no-reply@triveni.local>',
  },

  // Optional feature, same pattern as coilLookup above - if MQTT_BROKER_URL isn't set, the app
  // just skips connecting instead of failing to start (useful for local dev without a broker).
  mqtt: {
    // The mqtt package requires a URL with a protocol (mqtt://, mqtts://, ws://...) and throws
    // synchronously if it's missing - a bare host/IP (as copied from a broker's connection
    // details, or another MQTT client's config) is a very easy mistake, so default a schemeless
    // value to plain mqtt:// rather than letting it crash the server at startup.
    brokerUrl: normalizeBrokerUrl(process.env.MQTT_BROKER_URL),
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined,
    clientId: process.env.MQTT_CLIENT_ID || `tiveni-backend-${Math.random().toString(16).slice(2, 10)}`,
    productionTopic: process.env.MQTT_PRODUCTION_TOPIC || 'tiveni/production',
    qos: parseInt(process.env.MQTT_QOS || '1', 10),
    reconnectPeriodMs: parseInt(process.env.MQTT_RECONNECT_PERIOD_MS || '5000', 10),
  },

  // AI Assistant (chatbot.service.js). Always works with its built-in rule engine; with AI on, Claude
  // writes the answers from the same live data. AI turns on automatically when ANTHROPIC_API_KEY is
  // set; set CHATBOT_AI_ENABLED=true to use an `ant auth login` profile instead, or =false to force
  // the offline rule engine even with a key present.
  chatbot: {
    aiEnabled:
      process.env.CHATBOT_AI_ENABLED !== undefined && process.env.CHATBOT_AI_ENABLED !== ''
        ? process.env.CHATBOT_AI_ENABLED === 'true'
        : !!process.env.ANTHROPIC_API_KEY,
    model: process.env.CHATBOT_MODEL || 'claude-opus-5-5',
    timeoutMs: parseInt(process.env.CHATBOT_TIMEOUT_MS || '60000', 10),
  },

  // JSON Data mode - the alternative to MQTT for production readings (see
  // jsonDataSource.service.js), polling raw_data for unprocessed rows instead of subscribing to
  // the broker. batchSize also controls how eagerly a backlog drains: a full batch means there's
  // probably more waiting, so the next poll fires immediately with no delay; only a batch smaller
  // than this backs off to idleDelayMs.
  jsonDataSource: {
    batchSize: parseInt(process.env.JSON_DATA_SOURCE_BATCH_SIZE || '200', 10),
    idleDelayMs: parseInt(process.env.JSON_DATA_SOURCE_IDLE_DELAY_MS || '2000', 10),
  },
};

module.exports = env;
