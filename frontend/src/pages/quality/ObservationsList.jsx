import { useState } from 'react';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import VisibilityIcon from '@mui/icons-material/Visibility';
import LockIcon from '@mui/icons-material/Lock';
import FindInPageIcon from '@mui/icons-material/FindInPage';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import FilterBar from '../../components/common/FilterBar';
import DataTable from '../../components/common/DataTable';
import KpiCard from '../../components/common/KpiCard';
import StatusBadge from '../../components/common/StatusBadge';
import { OBSERVATION_STATUS_LABELS, DEFECT_CATEGORY_LABELS } from '../../constants';
import { useObservations, useObservation, useTransitionObservationStatus, useAddObservationCorrectiveAction } from '../../hooks/useQualityObservations';
import RaiseObservationDialog from '../../components/quality/RaiseObservationDialog';

const STATUS_OPTIONS = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const SEVERITY_OPTIONS = ['CRITICAL', 'MAJOR', 'MINOR'];
const SEVERITY_COLORS = { CRITICAL: 'error', MAJOR: 'warning', MINOR: 'default' };

// Open -> In Progress -> Resolved -> Closed, plus reopening In Progress back to Open. Mirrors
// qualityObservation.service.js#LEGAL_NEXT_STATUS exactly - the backend is still the real
// enforcement, this is only so the UI doesn't show a button that would just come back as a 400.
const NEXT_STATUS_ACTIONS = {
  OPEN: [{ toStatus: 'IN_PROGRESS', label: 'Start Work', icon: <HourglassTopIcon fontSize="small" /> }],
  IN_PROGRESS: [
    { toStatus: 'RESOLVED', label: 'Mark Resolved', icon: <TaskAltIcon fontSize="small" /> },
    { toStatus: 'OPEN', label: 'Reopen', icon: <FindInPageIcon fontSize="small" /> },
  ],
  RESOLVED: [
    { toStatus: 'CLOSED', label: 'Close', icon: <DoneAllIcon fontSize="small" /> },
    { toStatus: 'IN_PROGRESS', label: 'Reopen', icon: <FindInPageIcon fontSize="small" /> },
  ],
  CLOSED: [],
};

/** Observation (Quality Observations): ad-hoc issues raised during an ongoing run,
 * independent of the First/Last Piece inspection-report flow - multiple observations can exist
 * for the same lot, or none tied to a lot at all (just a machine/process issue). The unified
 * Inspection tab's "Observation" row action also raises into this same table, pre-scoped to that
 * lot - see RaiseObservationDialog. */
export default function ObservationsList() {
  const [filters, setFilters] = useState({ page: 1 });
  const [raising, setRaising] = useState(false);
  const [viewingId, setViewingId] = useState(null);
  const [correctiveActionDraft, setCorrectiveActionDraft] = useState('');

  const { data, isLoading } = useObservations(filters);
  const { data: viewing } = useObservation(viewingId);
  const transitionStatus = useTransitionObservationStatus();
  const saveCorrectiveAction = useAddObservationCorrectiveAction(viewingId);

  const counts = STATUS_OPTIONS.reduce((acc, s) => ({ ...acc, [s]: data?.rows?.filter((r) => r.status === s).length || 0 }), {});

  const handleTransition = async (row, toStatus) => {
    await transitionStatus.mutateAsync({ id: row.id, toStatus });
  };

  const openDetail = (row) => {
    saveCorrectiveAction.reset();
    setCorrectiveActionDraft(row.corrective_action || '');
    setViewingId(row.id);
  };

  const saveDraft = () => saveCorrectiveAction.mutate(correctiveActionDraft);

  const columns = [
    { key: 'observation_no', label: 'Observation No' },
    { key: 'raised_at', label: 'Raised', render: (row) => dayjs(row.raised_at).format('DD-MMM-YYYY HH:mm') },
    { key: 'machine_code', label: 'Machine', render: (row) => `${row.machine_code} - ${row.machine_name}` },
    { key: 'item_code', label: 'Item', render: (row) => row.item_code || '—' },
    { key: 'lot_no', label: 'Lot No', render: (row) => row.lot_no || '—' },
    { key: 'defect_name', label: 'Defect', render: (row) => row.defect_name || '—' },
    {
      key: 'severity',
      label: 'Severity',
      render: (row) => <Chip size="small" label={DEFECT_CATEGORY_LABELS[row.severity] || row.severity} color={SEVERITY_COLORS[row.severity]} />,
    },
    { key: 'quantity_affected', label: 'Qty Affected', render: (row) => row.quantity_affected ?? '—' },
    { key: 'responsible_name', label: 'Responsible', render: (row) => row.responsible_name || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={OBSERVATION_STATUS_LABELS[row.status] || row.status} />,
    },
    {
      key: 'actions',
      label: '',
      render: (row) => (
        <Stack direction="row" spacing={0.5} onClick={(e) => e.stopPropagation()}>
          <IconButton size="small" onClick={() => openDetail(row)}>
            <VisibilityIcon fontSize="small" />
          </IconButton>
          {(NEXT_STATUS_ACTIONS[row.status] || []).map((action) => (
            <Button
              key={action.toStatus}
              size="small"
              variant="outlined"
              startIcon={action.icon}
              onClick={() => handleTransition(row, action.toStatus)}
              disabled={transitionStatus.isPending}
            >
              {action.label}
            </Button>
          ))}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <KpiCard icon={<FindInPageIcon fontSize="small" />} color="info" label="Open" value={counts.OPEN} />
        <KpiCard icon={<HourglassTopIcon fontSize="small" />} color="warning" label="In Progress" value={counts.IN_PROGRESS} />
        <KpiCard icon={<TaskAltIcon fontSize="small" />} color="success" label="Resolved" value={counts.RESOLVED} />
        <KpiCard icon={<LockIcon fontSize="small" />} color="secondary" label="Closed" value={counts.CLOSED} />
      </Stack>

      <FilterBar>
        <TextField
          select
          label="Status"
          size="small"
          sx={{ minWidth: 160 }}
          value={filters.status || ''}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value || undefined, page: 1 }))}
        >
          <MenuItem value="">All</MenuItem>
          {STATUS_OPTIONS.map((s) => (
            <MenuItem key={s} value={s}>
              {OBSERVATION_STATUS_LABELS[s]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Severity"
          size="small"
          sx={{ minWidth: 160 }}
          value={filters.severity || ''}
          onChange={(e) => setFilters((f) => ({ ...f, severity: e.target.value || undefined, page: 1 }))}
        >
          <MenuItem value="">All</MenuItem>
          {SEVERITY_OPTIONS.map((s) => (
            <MenuItem key={s} value={s}>
              {DEFECT_CATEGORY_LABELS[s]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Item Code"
          size="small"
          value={filters.itemCode || ''}
          onChange={(e) => setFilters((f) => ({ ...f, itemCode: e.target.value || undefined, page: 1 }))}
        />
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setRaising(true)} sx={{ ml: { sm: 'auto' } }}>
          Raise Observation
        </Button>
      </FilterBar>

      {transitionStatus.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {transitionStatus.error.response?.data?.message || 'Could not update observation status'}
        </Alert>
      )}

      <DataTable
        columns={columns}
        rows={data?.rows}
        meta={data?.meta}
        loading={isLoading}
        onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
        emptyMessage="No quality observations raised yet"
      />

      <RaiseObservationDialog open={raising} onClose={() => setRaising(false)} />

      <Dialog open={!!viewingId} onClose={() => setViewingId(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{viewing?.observation_no || 'Observation'}</DialogTitle>
        <DialogContent>
          {viewing && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <StatusBadge status={OBSERVATION_STATUS_LABELS[viewing.status] || viewing.status} />
                <Chip size="small" label={DEFECT_CATEGORY_LABELS[viewing.severity] || viewing.severity} color={SEVERITY_COLORS[viewing.severity]} />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {viewing.machine_code} - {viewing.machine_name}
                {viewing.item_code ? ` · ${viewing.item_code}` : ''}
                {viewing.customer_name ? ` · ${viewing.customer_name}` : ''}
                {viewing.lot_no ? ` · Lot ${viewing.lot_no}` : ''}
              </Typography>
              <Typography variant="body2">{viewing.observation_details}</Typography>

              {saveCorrectiveAction.isError && (
                <Alert severity="error">{saveCorrectiveAction.error.response?.data?.message || 'Could not save corrective action'}</Alert>
              )}
              <TextField
                label="Corrective Action"
                multiline
                minRows={2}
                value={correctiveActionDraft}
                onChange={(e) => setCorrectiveActionDraft(e.target.value)}
                disabled={viewing.status === 'CLOSED'}
              />
              {viewing.status !== 'CLOSED' && (
                <Button
                  size="small"
                  variant="outlined"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={saveDraft}
                  disabled={saveCorrectiveAction.isPending || correctiveActionDraft === (viewing.corrective_action || '')}
                >
                  {saveCorrectiveAction.isPending ? 'Saving...' : 'Save Corrective Action'}
                </Button>
              )}

              <Divider />
              <Typography variant="subtitle2" fontWeight={700}>
                History
              </Typography>
              <Stack spacing={1}>
                {viewing.statusHistory?.map((h) => (
                  <Stack key={h.id} direction="row" spacing={1} alignItems="center">
                    <StatusBadge status={OBSERVATION_STATUS_LABELS[h.to_status] || h.to_status} />
                    <Typography variant="caption" color="text.secondary">
                      {dayjs(h.changed_at).format('DD-MMM-YYYY HH:mm')} by {h.changed_by_name || 'System'}
                      {h.remarks ? ` - ${h.remarks}` : ''}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewingId(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
