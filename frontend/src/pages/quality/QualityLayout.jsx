import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import PageHeader from '../../components/common/PageHeader';
import InspectionQueue from './InspectionQueue';
import ObservationsList from './ObservationsList';
import InspectionList from './InspectionList';
import CapaTracker from './CapaTracker';

// Same tabbed-shell pattern as ConfigurationPage.jsx: one route, tabs swap which screen is
// mounted without navigating away. Inspection Plans / Defect Catalog (the configuration/master
// data side of Quality) live under /configuration instead, alongside Checklist Templates and
// Downtime Reasons - this page is only the day-to-day operational screens.
//
// "Inspection" is the single consolidated tab for the pending work queue (First Piece / Last
// Piece / Observation all selectable per row - see InspectionQueue.jsx) - it replaced what used
// to be separate "Pending FPI"/"Pending LPI" tabs. "Observation" is where a raised Observation
// is tracked through its own Open/In Progress/Resolved/Closed lifecycle (same
// ObservationsList.jsx component as before, just relabeled - "in-process" is the backend's
// legacy inspection_type value, but the user-facing name for this concept is "Observation").
const TABS = [
  { value: 'inspection', label: 'Inspection', Component: InspectionQueue },
  { value: 'observation', label: 'Observation', Component: ObservationsList },
  { value: 'inspections', label: 'All Inspections', Component: InspectionList },
  { value: 'capa', label: 'CAPA Tracker', Component: CapaTracker },
];

export default function QualityLayout() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get('tab');
  const activeTab = TABS.some((t) => t.value === requestedTab) ? requestedTab : TABS[0].value;
  const ActiveComponent = TABS.find((t) => t.value === activeTab)?.Component;

  return (
    <Box>
      <PageHeader
        icon={<FactCheckIcon />}
        title="Quality"
        subtitle="First Piece, Observations and Last Piece Inspection before a lot is released to inventory"
      />

      <Tabs
        value={activeTab}
        onChange={(e, value) => setSearchParams({ tab: value })}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        {TABS.map((t) => (
          <Tab key={t.value} value={t.value} label={t.label} />
        ))}
      </Tabs>

      {ActiveComponent && <ActiveComponent />}
    </Box>
  );
}
