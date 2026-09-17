-- New Customer and Item master-data management screens (see customers.routes.js / items.routes.js)
-- need their own dedicated permission pair, distinct from the machine/production-plan permissions
-- items.routes.js was previously (ab)using for lack of anything better. Granted to ADMIN only for
-- now, same minimal-grant precedent as migration 036 - other roles can be given it from the Roles
-- & Permissions screen.

INSERT INTO permissions (permission_code, module)
VALUES ('master_data.view', 'master_data'), ('master_data.manage', 'master_data')
ON DUPLICATE KEY UPDATE module = VALUES(module);

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.role_code = 'ADMIN' AND p.permission_code IN ('master_data.view', 'master_data.manage');
