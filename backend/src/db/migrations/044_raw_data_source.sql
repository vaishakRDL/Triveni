-- JSON Data mode: an alternative to MQTT for receiving production readings. `raw_data` already
-- exists (created outside this app's migrations, by whatever external system/gateway writes rows
-- into it - json_data already holds the exact same shape MQTT publishes on the production topic,
-- see mqttMessage.validator.js). This migration only adds the columns needed to track which rows
-- the backend has already consumed - the backend polls for unprocessed rows when JSON Data mode
-- is selected (see jsonDataSource.service.js) and runs each one through the exact same processing
-- logic MQTT uses (mqttProduction.service.js#processMessage), so handling never diverges between
-- the two sources.
ALTER TABLE raw_data
  ADD COLUMN is_processed TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN processed_at DATETIME NULL;

CREATE INDEX idx_raw_data_unprocessed ON raw_data(is_processed, id);

-- Supersedes the mqtt_enabled boolean (migration 043): the choice is now which single source is
-- active, not just whether MQTT is on - MQTT and JSON Data can never both run. Defaults to MQTT,
-- matching current/prior behavior for an install upgrading from that boolean. The old key is left
-- in place (harmless, unread by any code from here on) rather than deleted, since it's still
-- exactly what it always was - a record of a setting that existed - and dropping rows other
-- migrations wrote isn't this migration's job.
INSERT INTO system_settings (setting_key, setting_value) VALUES ('data_source', 'MQTT')
ON DUPLICATE KEY UPDATE setting_key = setting_key;
