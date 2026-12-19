import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Alert from '@mui/material/Alert';
import CloseIcon from '@mui/icons-material/Close';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturing';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { PERMISSIONS } from '../../constants';
import { useMachineDrilldown } from '../../hooks/useReports';
import { KpiStrip, PctBar, fmtDuration, fmtKg, fmtNum, fmtPct, statusColor } from './reportUi';

const STATUS_LABEL = { NOT_STARTED: 'Not Started', RUNNING: 'Running', STOPPED: 'Stopped', COMPLETED: 'Completed' };

/** Drill-down for one machine over the current report filters: per-period production and time,
 * every downtime event, and the lines it produced. */
export default function MachineDrilldownDialog({ params, onClose }) {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState('periods');
  const { data, isLoading, isError, error } = useMachineDrilldown(params);
  const open = !!params?.machineId;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth PaperProps={{ sx: { borderRadius: 3, height: { md: '88vh' } } }}>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: '10px',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <PrecisionManufacturingIcon fontSize="small" />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" fontWeight={800} noWrap>
              {data ? `${data.machine.machineCode} · ${data.machine.machineName}` : 'Machine details'}
            </Typography>
            {data && (
              <Typography variant="caption" color="text.secondary">
                {dayjs(data.filters.from).format('DD MMM YYYY')} – {dayjs(data.filters.to).format('DD MMM YYYY')} ·{' '}
                {data.filters.shifts.join(', ')}
              </Typography>
            )}
          </Box>
          {data && hasPermission(PERMISSIONS.DASHBOARD_VIEW) && (
            <Button
              size="small"
              variant="outlined"
              endIcon={<OpenInNewIcon fontSize="small" />}
              onClick={() => navigate(`/dashboard/machines/${data.machine.id}`)}
              sx={{ borderRadius: 999 }}
            >
              Live view
            </Button>
          )}
          <IconButton onClick={onClose} size="small">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isError && <Alert severity="error">{error.response?.data?.message || 'Could not load machine details'}</Alert>}
        {isLoading && <LinearProgress />}
        {data && (
          <>
            <KpiStrip
              compact
              items={[
                { label: 'Planned', value: fmtKg(data.kpis.plannedKg) },
                { label: 'Produced', value: fmtKg(data.kpis.producedKg), sub: `${fmtNum(data.kpis.producedSheets)} sheets / slits` },
                { label: 'Achievement', value: fmtPct(data.kpis.achievementPct), color: statusColor(data.kpis.achievementPct) },
                {
                  label: 'Run Time',
                  value: fmtDuration(data.kpis.runningMinutes),
                  sub: `of ${fmtDuration(data.kpis.availableMinutes)} available`,
                },
                {
                  label: 'Downtime',
                  value: fmtDuration(data.kpis.downtimeMinutes),
                  color: data.kpis.downtimeMinutes ? 'error' : undefined,
                  sub: `${data.kpis.downtimeEvents} events`,
                },
                {
                  label: 'Utilization',
                  value: fmtPct(data.kpis.utilizationPct),
                  color: statusColor(data.kpis.utilizationPct, { good: 75, warn: 50 }),
                },
              ]}
            />
            <Tabs
              value={tab}
              onChange={(e, v) => setTab(v)}
              sx={{ minHeight: 40, '& .MuiTab-root': { minHeight: 40, textTransform: 'none', fontWeight: 600 } }}
            >
              <Tab value="periods" label={`By period (${data.periods.length})`} />
              <Tab value="events" label={`Downtime events (${data.events.length})`} />
              <Tab value="lines" label={`Lines produced (${data.lines.length})`} />
            </Tabs>
            <Box sx={{ flex: 1, minHeight: 0 }}>
              {tab === 'periods' && (
                <DataTable
                  autoHeight={false}
                  maxHeight="52vh"
                  columns={[
                    { key: 'periodLabel', label: 'Period', render: (r) => <b>{r.periodLabel}</b> },
                    { key: 'plannedKg', label: 'Planned (kg)', render: (r) => fmtNum(r.plannedKg) },
                    { key: 'producedKg', label: 'Produced (kg)', render: (r) => fmtNum(r.producedKg) },
                    {
                      key: 'achievementPct',
                      label: 'Achievement',
                      render: (r) => (r.plannedKg > 0 ? <PctBar value={r.achievementPct} width={90} /> : '—'),
                    },
                    { key: 'runningMinutes', label: 'Run Time', render: (r) => fmtDuration(r.runningMinutes) },
                    { key: 'idleMinutes', label: 'Idle', render: (r) => fmtDuration(r.idleMinutes) },
                    { key: 'downtimeMinutes', label: 'Downtime', render: (r) => fmtDuration(r.downtimeMinutes) },
                    { key: 'setupMinutes', label: 'Setup', render: (r) => fmtDuration(r.setupMinutes) },
                    {
                      key: 'utilizationPct',
                      label: 'Utilization',
                      render: (r) => <PctBar value={r.utilizationPct} thresholds={{ good: 75, warn: 50 }} width={90} />,
                    },
                  ]}
                  rows={data.periods.map((r) => ({ ...r, id: r.periodKey }))}
                />
              )}
              {tab === 'events' && (
                <DataTable
                  autoHeight={false}
                  maxHeight="52vh"
                  columns={[
                    {
                      key: 'reason',
                      label: 'Reason',
                      render: (r) => (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" fontWeight={600}>
                            {r.reason}
                          </Typography>
                          {r.isSetup && <Chip size="small" label="Setup" color="info" variant="outlined" sx={{ height: 20 }} />}
                        </Stack>
                      ),
                    },
                    { key: 'shiftName', label: 'Shift', render: (r) => `${dayjs(r.date).format('DD MMM')} · ${r.shiftName}` },
                    { key: 'startedAt', label: 'Started', render: (r) => dayjs(r.startedAt).format('DD MMM YYYY, hh:mm A') },
                    {
                      key: 'endedAt',
                      label: 'Ended',
                      render: (r) => (r.ongoing ? <Chip size="small" color="error" label="Ongoing" /> : dayjs(r.endedAt).format('hh:mm A')),
                    },
                    { key: 'minutes', label: 'Duration', render: (r) => <b>{fmtDuration(r.minutes)}</b> },
                  ]}
                  rows={data.events}
                  emptyMessage="No downtime recorded for this machine in the period"
                />
              )}
              {tab === 'lines' && (
                <DataTable
                  autoHeight={false}
                  maxHeight="52vh"
                  columns={[
                    { key: 'orderNo', label: 'Order No', render: (r) => <b>{r.orderNo}</b> },
                    {
                      key: 'itemCode',
                      label: 'Item / Customer',
                      render: (r) => (
                        <Box>
                          <Typography variant="body2" fontWeight={600}>
                            {r.itemCode}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {r.customerName}
                          </Typography>
                        </Box>
                      ),
                    },
                    { key: 'lotNo', label: 'Lot No', render: (r) => r.lotNo || '—' },
                    { key: 'plannedKg', label: 'Line Qty (kg)', render: (r) => fmtNum(r.plannedKg) },
                    {
                      key: 'producedSheets',
                      label: 'Produced in period',
                      render: (r) => (
                        <Box>
                          <Typography variant="body2" fontWeight={700}>
                            {fmtKg(r.producedKg)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {fmtNum(r.producedSheets)} sheets / slits
                          </Typography>
                        </Box>
                      ),
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      render: (r) => (
                        <Chip
                          size="small"
                          variant="outlined"
                          label={STATUS_LABEL[r.status] || r.status}
                          color={r.status === 'COMPLETED' ? 'success' : r.status === 'RUNNING' ? 'primary' : 'default'}
                        />
                      ),
                    },
                    {
                      key: 'lastProducedAt',
                      label: 'Last update',
                      render: (r) => (r.lastProducedAt ? dayjs(r.lastProducedAt).format('DD MMM, hh:mm A') : '—'),
                    },
                  ]}
                  rows={data.lines}
                  emptyMessage="Nothing was produced on this machine in the period"
                />
              )}
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
