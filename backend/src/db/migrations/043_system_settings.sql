-- Generic key/value store for runtime-toggleable system settings - starting with whether MQTT
-- production intake is enabled (see systemSetting.service.js / mqttClient.service.js). Kept
-- generic (not a dedicated mqtt_enabled column somewhere) so future on/off-style settings reuse
-- the same table instead of each needing their own migration + repository.
CREATE TABLE IF NOT EXISTS system_settings (
  setting_key   VARCHAR(100) NOT NULL PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL,
  updated_by    INT UNSIGNED NULL,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ss_updated_by FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- MQTT is enabled by default, matching current (pre-toggle) behavior - a fresh install or an
-- existing one applying this migration both start with MQTT intake exactly as it already worked.
INSERT INTO system_settings (setting_key, setting_value) VALUES ('mqtt_enabled', 'true')
ON DUPLICATE KEY UPDATE setting_key = setting_key;

INSERT INTO permissions (permission_code, module)
VALUES ('system_settings.view', 'system_settings'), ('system_settings.manage', 'system_settings')
ON DUPLICATE KEY UPDATE module = VALUES(module);

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.role_code = 'ADMIN' AND p.permission_code IN ('system_settings.view', 'system_settings.manage');
