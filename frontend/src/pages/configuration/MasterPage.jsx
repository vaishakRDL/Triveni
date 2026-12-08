import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CategoryIcon from '@mui/icons-material/Category';
import PageHeader from '../../components/common/PageHeader';
import { useAuth } from '../../contexts/AuthContext';
import { PERMISSIONS, PAGE_CHROME_PX } from '../../constants';
import CustomerMaster from './CustomerMaster';
import ItemMaster from './ItemMaster';
import MachineMaster from '../machine/MachineMaster';
import CustomerItemMapping from './CustomerItemMapping';
import InspectionPlanList from '../quality/InspectionPlanList';
import ReportTemplateList from '../quality/ReportTemplateList';

// Same "each tab is its own already-built module screen, rendered as-is" pattern as
// ConfigurationPage.jsx - switching tabs never navigates away from /master, it just swaps which
// one is mounted. Unlike ConfigurationPage's tabs, none of these repeat their own title/subtitle
// below the tab strip - the tab label already says what's showing, and the page-level "Masters"
// header above covers it, so a second "Customers"/"Items"/"Machine Master" heading would just be
// noise. `props` carries per-tab extras (MachineMaster's `hideHeader` suppresses the PageHeader it
// still shows when visited standalone at /machines - see navigation.jsx's HIDDEN_NAV_ITEMS).
// Inspection Plans and Report Templates live here (not Configuration) since both are
// per-customer/per-item reference data, same category as Customers/Items - "New"/"Edit" for
// either still drills into its own dedicated builder page, same as Checklist Templates does from
// Configuration.
const TABS = [
  { value: 'customers', label: 'Customers', permission: PERMISSIONS.MASTER_DATA_VIEW, Component: CustomerMaster },
  { value: 'items', label: 'Items', permission: PERMISSIONS.MASTER_DATA_VIEW, Component: ItemMaster },
  { value: 'machines', label: 'Machines', permission: PERMISSIONS.MACHINE_VIEW, Component: MachineMaster, props: { hideHeader: true } },
  { value: 'customer-items', label: 'Customer-Item Mapping', permission: PERMISSIONS.MASTER_DATA_VIEW, Component: CustomerItemMapping },
  { value: 'inspection-plans', label: 'Inspection Plans', permission: PERMISSIONS.QUALITY_VIEW, Component: InspectionPlanList },
  { value: 'report-templates', label: 'Report Templates', permission: PERMISSIONS.QUALITY_VIEW, Component: ReportTemplateList },
];

export default function MasterPage() {
  const { hasPermission } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const availableTabs = TABS.filter((t) => hasPermission(t.permission));
  const requestedTab = searchParams.get('tab');
  const activeTab = availableTabs.some((t) => t.value === requestedTab) ? requestedTab : availableTabs[0]?.value;
  const active = availableTabs.find((t) => t.value === activeTab);
  const ActiveComponent = active?.Component;

  return (
    // Sized to the screen (desktop): header + tabs stay put and the active tab fills the rest -
    // tabs using DataTable's fillHeight scroll only their rows; any other tab scrolls inside here.
    <Box sx={{ display: 'flex', flexDirection: 'column', height: { md: `calc(100vh - ${PAGE_CHROME_PX}px)` }, minHeight: 0 }}>
      <PageHeader icon={<CategoryIcon />} title="Masters" subtitle="Customers, Items and Machines referenced across the application" />

      <Tabs
        value={activeTab || false}
        onChange={(e, value) => setSearchParams({ tab: value })}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}
      >
        {availableTabs.map((t) => (
          <Tab key={t.value} value={t.value} label={t.label} />
        ))}
      </Tabs>

      {/* data-scroll-root: grids in non-fillHeight tabs size themselves to this panel (DataTable autoHeight). */}
      <Box data-scroll-root sx={{ flex: 1, minHeight: 0, overflowY: { md: 'auto' }, display: 'flex', flexDirection: 'column' }}>
        {ActiveComponent && <ActiveComponent {...(active.props || {})} />}
      </Box>
    </Box>
  );
}
