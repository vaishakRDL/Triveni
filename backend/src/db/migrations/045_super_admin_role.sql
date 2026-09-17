-- SUPER_ADMIN: a role above ADMIN, reserved for infrastructure-level controls that ADMIN alone
-- can no longer reach - starting with Configuration -> System's live production data source
-- switch (see systemSettings.routes.js, which now requires this role specifically). ADMIN is
-- unchanged and keeps managing everything else (users, roles, master data, quality, inventory,
-- etc.) exactly as before - this is a narrower, higher tier on top, not a replacement.
INSERT INTO roles (role_code, role_name, description)
VALUES ('SUPER_ADMIN', 'Super Administrator', 'Full access, plus infrastructure-level controls (e.g. Configuration -> System) that ADMIN alone cannot reach')
ON DUPLICATE KEY UPDATE role_name = VALUES(role_name), description = VALUES(description);

-- Every permission in the catalog, same "gets everything" treatment ADMIN has always had (see
-- seed.js). Re-running this after new permissions are added later keeps SUPER_ADMIN caught up too.
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.role_code = 'SUPER_ADMIN';
