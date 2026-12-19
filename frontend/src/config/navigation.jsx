import DashboardIcon from '@mui/icons-material/Dashboard';
import AssignmentIcon from '@mui/icons-material/Assignment';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturing';
import CalendarViewWeekIcon from '@mui/icons-material/CalendarViewWeek';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import SettingsIcon from '@mui/icons-material/Settings';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import SecurityIcon from '@mui/icons-material/Security';
import CategoryIcon from '@mui/icons-material/Category';
import AssessmentIcon from '@mui/icons-material/Assessment';
import TollIcon from '@mui/icons-material/Toll';
import { PERMISSIONS } from '../constants';

/**
 * Single source of truth for the sidebar's nav items, grouped into sections, AND for the
 * header's "Triveni Steel | {page}" breadcrumb label (see Header.jsx) - both read from the same
 * flattened `NAV_ITEMS` list rather than maintaining two separate copies of "which path maps to
 * which label."
 *
 * The ANALYTICS group holds the Reports module (Production and Machine Run Time & Downtime
 * reports), gated by report.view.
 */
export const NAV_GROUPS = [
  {
    label: 'OPERATIONS',
    items: [
      { label: 'Dashboard', icon: <DashboardIcon />, path: '/dashboard', permission: PERMISSIONS.DASHBOARD_VIEW },
      { label: 'Production Plans', icon: <AssignmentIcon />, path: '/production-plans', permission: PERMISSIONS.PRODUCTION_PLAN_VIEW },
      { label: 'Machine Planning', icon: <CalendarViewWeekIcon />, path: '/planning', permission: PERMISSIONS.PLANNING_VIEW },
    ],
  },
  {
    label: 'QUALITY & FG STOCK',
    items: [
      { label: 'Quality', icon: <FactCheckIcon />, path: '/quality', permission: PERMISSIONS.QUALITY_VIEW },
      { label: 'FG Stock', icon: <WarehouseIcon />, path: '/inventory', permission: PERMISSIONS.INVENTORY_VIEW },
    ],
  },
  {
    label: 'ANALYTICS',
    items: [
      { label: 'Reports', icon: <AssessmentIcon />, path: '/reports', permission: PERMISSIONS.REPORT_VIEW },
      { label: 'Coil Consumption', icon: <TollIcon />, path: '/coil-consumption', permission: PERMISSIONS.COIL_VIEW },
    ],
  },
  {
    label: 'ADMINISTRATION',
    items: [
      { label: 'Users', icon: <PeopleAltIcon />, path: '/users', permission: PERMISSIONS.USER_MANAGE },
      { label: 'Masters', icon: <CategoryIcon />, path: '/master', permission: PERMISSIONS.MASTER_DATA_VIEW },
      { label: 'Configuration', icon: <SettingsIcon />, path: '/configuration', permission: PERMISSIONS.DOWNTIME_VIEW },
    ],
  },
];

/**
 * Routes that exist and are reachable (e.g. via a button elsewhere in the app, or DefaultRoute's
 * post-login fallback) but are deliberately left out of the sidebar - kept here only so
 * `currentNavLabel` still resolves a breadcrumb for them. Roles & Permissions is reached from the
 * Users page's "Roles & Permissions" button. Machines is now reached from Administration -> Master
 * -> Machines tab instead of its own sidebar entry - the route itself (/machines) stays live since
 * DefaultRoute.jsx still falls back to it for a user with Machine access but no Dashboard access.
 */
const HIDDEN_NAV_ITEMS = [
  { label: 'Roles & Permissions', icon: <SecurityIcon />, path: '/roles', permission: PERMISSIONS.ROLE_MANAGE },
  { label: 'Masters', icon: <PrecisionManufacturingIcon />, path: '/machines', permission: PERMISSIONS.MACHINE_VIEW },
];

export const NAV_ITEMS = [...NAV_GROUPS.flatMap((g) => g.items), ...HIDDEN_NAV_ITEMS];

/** The current page's nav label for the header breadcrumb - exact match first, then the longest
 * matching path prefix (so a detail/nested route like `/production-plans/:id` still resolves to
 * "Production Plans" instead of showing nothing). */
export function currentNavLabel(pathname) {
  const exact = NAV_ITEMS.find((item) => item.path === pathname);
  if (exact) return exact.label;
  const prefixMatches = NAV_ITEMS.filter((item) => pathname.startsWith(item.path)).sort((a, b) => b.path.length - a.path.length);
  return prefixMatches[0]?.label;
}
