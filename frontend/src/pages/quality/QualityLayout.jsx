import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import Paper from '@mui/material/Paper';
import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import BuildCircleOutlinedIcon from '@mui/icons-material/BuildCircleOutlined';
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
  { value: 'inspection', label: 'Inspection', icon: <PendingActionsOutlinedIcon fontSize="small" />, Component: InspectionQueue },
  { value: 'observation', label: 'Observation', icon: <VisibilityOutlinedIcon fontSize="small" />, Component: ObservationsList },
  { value: 'inspections', label: 'All Inspections', icon: <ListAltOutlinedIcon fontSize="small" />, Component: InspectionList },
  { value: 'capa', label: 'CAPA Tracker', icon: <BuildCircleOutlinedIcon fontSize="small" />, Component: CapaTracker },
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
        // subtitle="First Piece, Observations and Last Piece Inspection before a lot is released to inventory"
      />

      {/* Segmented "pill" tab bar - the active tab is a filled chip instead of an underline. */}
      <Paper variant="outlined" sx={{ p: 0.75, mb: 3, display: 'inline-flex', maxWidth: '100%' }}>
        <Tabs
          value={activeTab}
          onChange={(e, value) => setSearchParams({ tab: value })}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          TabIndicatorProps={{ style: { display: 'none' } }}
          sx={{
            minHeight: 40,
            '& .MuiTab-root': {
              minHeight: 40,
              px: 2,
              borderRadius: 1.5,
              textTransform: 'none',
              fontWeight: 600,
              color: 'text.secondary',
              transition: 'background-color 0.15s ease, color 0.15s ease',
              '&:hover': { bgcolor: 'action.hover' },
            },
            '& .MuiTab-root.Mui-selected': { bgcolor: 'primary.main', color: 'primary.contrastText' },
          }}
        >
          {TABS.map((t) => (
            <Tab key={t.value} value={t.value} label={t.label} icon={t.icon} iconPosition="start" />
          ))}
        </Tabs>
      </Paper>

      {ActiveComponent && <ActiveComponent />}
    </Box>
  );
}
