const ROLES = {
  // Above ADMIN - reserved for infrastructure-level controls ADMIN alone can't reach (e.g.
  // Configuration -> System's live production data source switch). See systemSettings.routes.js.
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  PLANNER: 'PLANNER',
  SUPERVISOR: 'SUPERVISOR',
  OPERATOR: 'OPERATOR',
  VIEWER: 'VIEWER',
  QUALITY: 'QUALITY',
};

const PERMISSIONS = {
  PRODUCTION_PLAN_VIEW: 'production_plan.view',
  PRODUCTION_PLAN_IMPORT: 'production_plan.import',
  PRODUCTION_PLAN_MANAGE: 'production_plan.manage',
  MACHINE_MANAGE: 'machine.manage',
  MACHINE_VIEW: 'machine.view',
  SHIFT_MANAGE: 'shift.manage',
  SHIFT_VIEW: 'shift.view',
  PLANNING_AUTO: 'planning.auto',
  PLANNING_MANUAL: 'planning.manual',
  PLANNING_CONFIRM: 'planning.confirm',
  PLANNING_VIEW: 'planning.view',
  PLANNING_PRODUCE: 'planning.produce',
  DASHBOARD_VIEW: 'dashboard.view',
  USER_MANAGE: 'user.manage',
  ROLE_MANAGE: 'role.manage',
  AUDIT_VIEW: 'audit.view',
  DOWNTIME_VIEW: 'downtime.view',
  DOWNTIME_LOG: 'downtime.log',
  DOWNTIME_MANAGE: 'downtime.manage',
  CHECKLIST_VIEW: 'checklist.view',
  CHECKLIST_LOG: 'checklist.log',
  CHECKLIST_MANAGE: 'checklist.manage',
  QUALITY_VIEW: 'quality.view',
  QUALITY_INSPECT: 'quality.inspect',
  QUALITY_MANAGE: 'quality.manage',
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_MANAGE: 'inventory.manage',
  MASTER_DATA_VIEW: 'master_data.view',
  MASTER_DATA_MANAGE: 'master_data.manage',
  SYSTEM_SETTINGS_VIEW: 'system_settings.view',
  SYSTEM_SETTINGS_MANAGE: 'system_settings.manage',
  REPORT_VIEW: 'report.view',
  COIL_VIEW: 'coil.view',
  COIL_MANAGE: 'coil.manage',
};

const MACHINE_STATUS = {
  AVAILABLE: 'Available',
  RUNNING: 'Running',
  MAINTENANCE: 'Maintenance',
  BREAKDOWN: 'Breakdown',
  INACTIVE: 'Inactive',
};

module.exports = { ROLES, PERMISSIONS, MACHINE_STATUS };
