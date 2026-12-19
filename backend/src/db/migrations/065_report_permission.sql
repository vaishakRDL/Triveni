-- Reports module (Production Report, Machine Run Time & Downtime Report). Access is controlled
-- entirely by this permission - granted to Administrator and Super Administrator by default;
-- any other role gets it by assigning it in Users -> Roles & Permissions.
INSERT INTO permissions (permission_code, module)
VALUES ('report.view', 'report')
ON DUPLICATE KEY UPDATE module = VALUES(module);

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.role_code IN ('ADMIN', 'SUPER_ADMIN') AND p.permission_code = 'report.view';
