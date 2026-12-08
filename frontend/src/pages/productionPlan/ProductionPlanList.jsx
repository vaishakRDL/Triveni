import { useState } from 'react';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import DialogContentText from '@mui/material/DialogContentText';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import LinearProgress from '@mui/material/LinearProgress';
import InputAdornment from '@mui/material/InputAdornment';
import SearchIcon from '@mui/icons-material/Search';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import FilterAltOffOutlinedIcon from '@mui/icons-material/FilterAltOffOutlined';
import CloudSyncOutlinedIcon from '@mui/icons-material/CloudSyncOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PageHeader from '../../components/common/PageHeader';
import FilterBar from '../../components/common/FilterBar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import KpiCard from '../../components/common/KpiCard';
import { usePlans, useDeletePlan } from '../../hooks/useProductionPlans';
import { PLAN_STATUSES } from '../../constants';

/** Confirms before deleting an order - this cascades to every machine_planning row under it, so
 * it's worded plainly. The backend refuses (409) if any row already has produced_qty logged. */
function DeleteConfirmDialog({ row, onClose }) {
  const mutation = useDeletePlan();

  const confirm = async () => {
    await mutation.mutateAsync(row.id);
    onClose();
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Delete Production Order?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          This will permanently delete order <strong>{row.order_no}</strong> and every machine plan row under it. This cannot be undone.
        </DialogContentText>
        {mutation.isError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {mutation.error.response?.data?.message || 'Delete failed'}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button variant="contained" color="error" onClick={confirm} disabled={mutation.isPending}>
          {mutation.isPending ? 'Deleting...' : 'Delete'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const fmtNumber = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }));
const initials = (name) =>
  String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** Where an order came from - "External API (2026-12-07)" from Fetch from API, else a file name. */
function SourceLabel({ source }) {
  if (!source) return null;
  const isApi = /^External API/i.test(source);
  return (
    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: 'text.secondary', minWidth: 0 }}>
      {isApi ? <CloudSyncOutlinedIcon sx={{ fontSize: 14 }} /> : <InsertDriveFileOutlinedIcon sx={{ fontSize: 14 }} />}
      <Typography variant="caption" noWrap sx={{ maxWidth: 220 }} title={source}>
        {isApi ? 'External API' : source}
      </Typography>
    </Stack>
  );
}

/** Scheduled lines vs total lines, with a thin progress bar. */
function LinesCell({ assigned, total }) {
  const t = Number(total) || 0;
  const a = Math.min(Number(assigned) || 0, t);
  const pct = t ? Math.round((a / t) * 100) : 0;
  return (
    <Box sx={{ minWidth: 120 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
        <Typography variant="body2" fontWeight={600}>
          {a}
          <Typography component="span" variant="body2" color="text.secondary">
            {' '}
            / {t}
          </Typography>
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {pct}%
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={pct}
        color={pct === 100 ? 'success' : 'primary'}
        sx={{ mt: 0.5, height: 5, borderRadius: 3, bgcolor: 'action.hover' }}
      />
    </Box>
  );
}

const buildColumns = ({ onView, onDelete }) => [
  {
    key: 'order_no',
    label: 'Order No',
    sortable: true,
    render: (row) => (
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700} color="primary.main">
          {row.order_no}
        </Typography>
        <SourceLabel source={row.source_file_name} />
      </Box>
    ),
  },
  {
    key: 'order_date',
    label: 'Order Date',
    sortable: true,
    render: (row) => (row.order_date ? dayjs(row.order_date).format('DD MMM YYYY') : '—'),
  },
  {
    key: 'assigned_rows',
    label: 'Lines Scheduled',
    render: (row) => <LinesCell assigned={row.assigned_rows} total={row.total_rows} />,
  },
  {
    key: 'total_quantity',
    label: 'Total Qty (kg)',
    sortable: true,
    render: (row) => (
      <Typography variant="body2" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {fmtNumber(row.total_quantity)}
      </Typography>
    ),
  },
  { key: 'status', label: 'Status', sortable: true, render: (row) => <StatusBadge status={row.status} /> },
  {
    key: 'created_by_name',
    label: 'Created By',
    render: (row) =>
      row.created_by_name ? (
        <Stack direction="row" spacing={1} alignItems="center">
          <Avatar sx={{ width: 26, height: 26, fontSize: 11, fontWeight: 700, bgcolor: 'secondary.main' }}>
            {initials(row.created_by_name)}
          </Avatar>
          <Typography variant="body2" noWrap>
            {row.created_by_name}
          </Typography>
        </Stack>
      ) : (
        '—'
      ),
  },
  {
    key: 'created_at',
    label: 'Created',
    sortable: true,
    render: (row) =>
      row.created_at ? (
        <Box>
          <Typography variant="body2">{dayjs(row.created_at).format('DD MMM YYYY')}</Typography>
          <Typography variant="caption" color="text.secondary">
            {dayjs(row.created_at).format('hh:mm A')}
          </Typography>
        </Box>
      ) : (
        '—'
      ),
  },
  {
    key: 'actions',
    label: '',
    render: (row) => (
      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
        <Tooltip title="View order">
          <IconButton
            size="small"
            color="primary"
            onClick={(e) => {
              e.stopPropagation();
              onView(row);
            }}
          >
            <VisibilityOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton
            size="small"
            color="error"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(row);
            }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    ),
  },
];

export default function ProductionPlanList() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ page: 1, pageSize: 25, sortBy: 'created_at', sortDir: 'DESC' });
  const [deleting, setDeleting] = useState(null);

  const { data, isLoading } = usePlans(filters);
  // Headline counts for the KPI tiles - one-row queries, only their meta.total is used.
  const { data: allCount } = usePlans({ page: 1, pageSize: 1 });
  const { data: pendingCount } = usePlans({ page: 1, pageSize: 1, status: 'Pending' });
  const { data: completedCount } = usePlans({ page: 1, pageSize: 1, status: 'Completed' });

  const update = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
  const hasFilters = !!(filters.search || filters.status || filters.fromDate || filters.toDate);
  const clearFilters = () => setFilters((f) => ({ page: 1, pageSize: f.pageSize, sortBy: f.sortBy, sortDir: f.sortDir }));

  return (
    <Box>
      <PageHeader
        icon={<AssignmentOutlinedIcon />}
        title="Production Orders"
        // subtitle="All imported production orders - click an order to see its line items" 
        actions={
          <Button variant="contained" startIcon={<UploadFileIcon />} onClick={() => navigate('/production-plans/upload')}>
            Upload Order
          </Button>
        }
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))' }, gap: { xs: 1, sm: 2 }, mb: 2 }}>
        <KpiCard
          icon={<AssignmentOutlinedIcon fontSize="small" />}
          color="info"
          label="All Orders"
          value={allCount?.meta?.total ?? '—'}
          caption="Show every order"
          onClick={() => update({ status: '' })}
          selected={!filters.status}
        />
        <KpiCard
          icon={<PendingActionsOutlinedIcon fontSize="small" />}
          color="warning"
          label="Pending"
          value={pendingCount?.meta?.total ?? '—'}
          caption="Lines still to schedule"
          onClick={() => update({ status: filters.status === 'Pending' ? '' : 'Pending' })}
          selected={filters.status === 'Pending'}
        />
        <KpiCard
          icon={<TaskAltIcon fontSize="small" />}
          color="success"
          label="Completed"
          value={completedCount?.meta?.total ?? '—'}
          caption="Every line scheduled"
          onClick={() => update({ status: filters.status === 'Completed' ? '' : 'Completed' })}
          selected={filters.status === 'Completed'}
        />
      </Box>

      <FilterBar>
        <TextField
          placeholder="Search Order No"
          size="small"
          value={filters.search || ''}
          onChange={(e) => update({ search: e.target.value })}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
          sx={{ minWidth: { sm: 240 } }}
        />
        <TextField
          select
          label="Status"
          size="small"
          sx={{ width: { sm: 180 } }}
          value={filters.status || ''}
          onChange={(e) => update({ status: e.target.value })}
        >
          <MenuItem value="">All</MenuItem>
          {PLAN_STATUSES.map((s) => (
            <MenuItem key={s} value={s}>
              {s}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="From Date"
          type="date"
          size="small"
          InputLabelProps={{ shrink: true }}
          value={filters.fromDate || ''}
          onChange={(e) => update({ fromDate: e.target.value })}
        />
        <TextField
          label="To Date"
          type="date"
          size="small"
          InputLabelProps={{ shrink: true }}
          value={filters.toDate || ''}
          onChange={(e) => update({ toDate: e.target.value })}
        />
        {hasFilters && (
          <Button
            size="small"
            color="inherit"
            startIcon={<FilterAltOffOutlinedIcon />}
            onClick={clearFilters}
            sx={{ flex: '0 0 auto !important' }}
          >
            Clear filters
          </Button>
        )}
      </FilterBar>

      <DataTable
        columns={buildColumns({ onView: (row) => navigate(`/production-plans/${row.id}`), onDelete: (row) => setDeleting(row) })}
        rows={data?.data}
        meta={data?.meta}
        loading={isLoading}
        sortBy={filters.sortBy}
        sortDir={filters.sortDir}
        onSortChange={(key) => update({ sortBy: key, sortDir: filters.sortBy === key && filters.sortDir === 'ASC' ? 'DESC' : 'ASC' })}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize, page: 1 })}
        onRowClick={(row) => navigate(`/production-plans/${row.id}`)}
        emptyMessage={hasFilters ? 'No orders match these filters' : 'No production orders yet - use Upload Order to import one'}
        tableSx={{ '& .MuiTableBody-root .MuiTableCell-root': { py: 1.25 } }}
      />

      {deleting && <DeleteConfirmDialog row={deleting} onClose={() => setDeleting(null)} />}
    </Box>
  );
}
