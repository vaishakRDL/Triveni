import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Checkbox from '@mui/material/Checkbox';
import ListItemText from '@mui/material/ListItemText';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import AssessmentIcon from '@mui/icons-material/Assessment';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import Typography from '@mui/material/Typography';
import FactoryOutlinedIcon from '@mui/icons-material/FactoryOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import TableViewOutlinedIcon from '@mui/icons-material/TableViewOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import { alpha } from '@mui/material/styles';
import PageHeader from '../../components/common/PageHeader';
import { useReportOptions } from '../../hooks/useReports';
import { exportReport } from '../../api/report.api';
import ProductionReport from './ProductionReport';
import RuntimeReport from './RuntimeReport';
import MachineDrilldownDialog from './MachineDrilldownDialog';

const TABS = [
  { value: 'production', label: 'Production Report', icon: <FactoryOutlinedIcon fontSize="small" />, Component: ProductionReport },
  { value: 'runtime', label: 'Machine Run Time & Downtime', icon: <TimerOutlinedIcon fontSize="small" />, Component: RuntimeReport },
];

const FMT = 'YYYY-MM-DD';
const PRESETS = [
  { value: 'today', label: 'Today', range: () => [dayjs(), dayjs()] },
  { value: 'yesterday', label: 'Yesterday', range: () => [dayjs().subtract(1, 'day'), dayjs().subtract(1, 'day')] },
  { value: 'last7', label: 'Last 7 days', range: () => [dayjs().subtract(6, 'day'), dayjs()] },
  { value: 'last30', label: 'Last 30 days', range: () => [dayjs().subtract(29, 'day'), dayjs()] },
  { value: 'thisMonth', label: 'This month', range: () => [dayjs().startOf('month'), dayjs()] },
  {
    value: 'lastMonth',
    label: 'Last month',
    range: () => [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')],
  },
];

function MultiSelect({ label, allLabel, options, value, onChange, width = 165 }) {
  return (
    <TextField
      select
      size="small"
      label={label}
      sx={{ width: { xs: '100%', sm: width } }}
      SelectProps={{
        multiple: true,
        displayEmpty: true,
        renderValue: (sel) =>
          !sel.length ? allLabel : sel.length === 1 ? options.find((o) => o.value === sel[0])?.label : `${sel.length} selected`,
        MenuProps: { PaperProps: { sx: { maxHeight: 360 } } },
      }}
      InputLabelProps={{ shrink: true }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <MenuItem key={o.value} value={o.value} dense>
          <Checkbox size="small" checked={value.includes(o.value)} sx={{ py: 0.25 }} />
          <ListItemText
            primary={o.label}
            secondary={o.secondary}
            primaryTypographyProps={{ fontSize: 14 }}
            secondaryTypographyProps={{ fontSize: 12 }}
          />
        </MenuItem>
      ))}
    </TextField>
  );
}

/** Reports module: Production Report and Machine Run Time & Downtime Report, sharing one filter bar
 * (date range, shift-wise / daily / weekly view, machines, shifts) and Excel / PDF export. */
export default function ReportsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.some((t) => t.value === searchParams.get('tab')) ? searchParams.get('tab') : TABS[0].value;
  const ActiveComponent = TABS.find((t) => t.value === activeTab).Component;

  const { data: options } = useReportOptions();
  const [preset, setPreset] = useState('last7');
  const [from, setFrom] = useState(dayjs().subtract(6, 'day').format(FMT));
  const [to, setTo] = useState(dayjs().format(FMT));
  const [groupBy, setGroupBy] = useState('day');
  const [machineIds, setMachineIds] = useState([]);
  const [shiftIds, setShiftIds] = useState([]);
  const [drillMachineId, setDrillMachineId] = useState(null);
  // The filters the report on screen was built from - nothing loads until View is clicked.
  const [applied, setApplied] = useState(null);
  const [exporting, setExporting] = useState(null);
  const [exportError, setExportError] = useState('');

  const rangeInvalid = !from || !to || dayjs(to).isBefore(dayjs(from));
  const params = useMemo(
    () => ({
      from,
      to,
      groupBy,
      machineIds: machineIds.length ? machineIds.join(',') : undefined,
      shiftIds: shiftIds.length ? shiftIds.join(',') : undefined,
    }),
    [from, to, groupBy, machineIds, shiftIds]
  );

  const isStale = !!applied && JSON.stringify(applied) !== JSON.stringify(params);

  const applyPreset = (value) => {
    setPreset(value);
    const p = PRESETS.find((x) => x.value === value);
    if (!p) return;
    const [a, b] = p.range();
    setFrom(a.format(FMT));
    setTo(b.format(FMT));
  };

  const doExport = async (format) => {
    setExporting(format);
    setExportError('');
    try {
      await exportReport(activeTab, format, applied);
    } catch (err) {
      let message = 'Export failed';
      try {
        const text = await err.response?.data?.text?.();
        message = JSON.parse(text).message || message;
      } catch {
        /* keep default */
      }
      setExportError(message);
    } finally {
      setExporting(null);
    }
  };

  return (
    <Box>
      <PageHeader icon={<AssessmentIcon />} title="Reports" subtitle="Production output, machine utilization and downtime analysis" />

      <Paper variant="outlined" sx={{ p: 0.75, mb: 2, display: 'inline-flex', maxWidth: '100%', borderRadius: 2 }}>
        <Tabs
          value={activeTab}
          onChange={(e, value) => setSearchParams({ tab: value })}
          variant="scrollable"
          scrollButtons="auto"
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

      {/* Filter bar - sticks under the app bar so filters stay reachable while scrolling the report. */}
      <Paper
        variant="outlined"
        sx={(theme) => ({
          position: 'sticky',
          top: { xs: 56, sm: 64 },
          zIndex: theme.zIndex.appBar - 1,
          p: 1.5,
          mb: 2.5,
          borderRadius: 3,
          bgcolor: 'background.paper',
          boxShadow: `0 4px 14px ${alpha(theme.palette.primary.main, 0.06)}`,
        })}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} useFlexGap flexWrap="wrap">
          <TextField
            select
            size="small"
            label="Range"
            value={preset}
            onChange={(e) => applyPreset(e.target.value)}
            sx={{ width: { xs: '100%', sm: 132 } }}
          >
            {PRESETS.map((p) => (
              <MenuItem key={p.value} value={p.value}>
                {p.label}
              </MenuItem>
            ))}
            <MenuItem value="custom">Custom</MenuItem>
          </TextField>
          <TextField
            size="small"
            type="date"
            label="From"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPreset('custom');
            }}
            InputLabelProps={{ shrink: true }}
            sx={{ width: { xs: '100%', sm: 150 } }}
          />
          <TextField
            size="small"
            type="date"
            label="To"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPreset('custom');
            }}
            InputLabelProps={{ shrink: true }}
            sx={{ width: { xs: '100%', sm: 150 } }}
            error={rangeInvalid}
          />
          <ToggleButtonGroup
            exclusive
            size="small"
            value={groupBy}
            onChange={(e, v) => v && setGroupBy(v)}
            sx={{ '& .MuiToggleButton-root': { textTransform: 'none', fontWeight: 600, px: 1.4 } }}
          >
            <ToggleButton value="shift">Shift-wise</ToggleButton>
            <ToggleButton value="day">Daily</ToggleButton>
            <ToggleButton value="week">Weekly</ToggleButton>
          </ToggleButtonGroup>
          <MultiSelect
            label="Machine"
            allLabel="All machines"
            value={machineIds}
            onChange={setMachineIds}
            options={(options?.machines || []).map((m) => ({ value: m.id, label: m.machineCode, secondary: m.machineName }))}
          />
          <MultiSelect
            label="Shift"
            allLabel="All shifts"
            width={135}
            value={shiftIds}
            onChange={setShiftIds}
            options={(options?.shifts || []).map((s) => ({
              value: s.id,
              label: s.shiftName,
              secondary: `${String(s.startTime).slice(0, 5)}–${String(s.endTime).slice(0, 5)}`,
            }))}
          />
          <Button
            variant="contained"
            startIcon={<VisibilityOutlinedIcon />}
            onClick={() => {
              // Same filters again: re-fetch the report (and any open drill-down) instead of showing the cached copy.
              if (applied && JSON.stringify(applied) === JSON.stringify(params)) {
                ['report-production', 'report-runtime', 'report-drilldown'].forEach((k) =>
                  queryClient.invalidateQueries({ queryKey: [k] })
                );
              } else setApplied(params);
            }}
            disabled={rangeInvalid}
            sx={(theme) => ({
              height: 40,
              px: 2.5,
              fontWeight: 700,
              ...(isStale && { boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.25)}` }),
            })}
          >
            View
          </Button>
          <Stack direction="row" spacing={1} sx={{ ml: { md: 'auto !important' } }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={exporting === 'xlsx' ? <CircularProgress size={14} /> : <TableViewOutlinedIcon sx={{ color: 'success.main' }} />}
              onClick={() => doExport('xlsx')}
              disabled={!!exporting || !applied}
              sx={{ borderRadius: 999, px: 1.75 }}
            >
              Excel
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={exporting === 'pdf' ? <CircularProgress size={14} /> : <PictureAsPdfOutlinedIcon sx={{ color: 'error.main' }} />}
              onClick={() => doExport('pdf')}
              disabled={!!exporting || !applied}
              sx={{ borderRadius: 999, px: 1.75 }}
            >
              PDF
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {rangeInvalid && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Choose a valid date range – the To date cannot be before the From date.
        </Alert>
      )}
      {isStale && (
        <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
          Filters changed – click <b>View</b> to update the report.
        </Alert>
      )}
      {applied ? (
        <ActiveComponent params={applied} onDrill={(id) => id && setDrillMachineId(id)} />
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 3, py: 8, px: 3, textAlign: 'center' }}>
          <AssessmentIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
          <Typography variant="subtitle1" fontWeight={700}>
            Choose the filters, then click View
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Select the date range, Shift-wise / Daily / Weekly view, machines and shifts to display the report.
          </Typography>
        </Paper>
      )}

      <MachineDrilldownDialog
        params={drillMachineId && applied ? { ...applied, machineId: drillMachineId, machineIds: undefined } : null}
        onClose={() => setDrillMachineId(null)}
      />

      <Snackbar
        open={!!exportError}
        autoHideDuration={6000}
        onClose={() => setExportError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" onClose={() => setExportError('')}>
          {exportError}
        </Alert>
      </Snackbar>
    </Box>
  );
}
