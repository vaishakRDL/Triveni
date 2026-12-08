import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import InputAdornment from '@mui/material/InputAdornment';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { alpha } from '@mui/material/styles';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import FilterAltOffOutlinedIcon from '@mui/icons-material/FilterAltOffOutlined';
import FilterBar from '../../components/common/FilterBar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { QUALITY_STATUS_LABELS, STAGE_LABELS } from '../../constants';
import { useInspections } from '../../hooks/useQualityInspections';

const STATUS_OPTIONS = ['UNDER_INSPECTION', 'APPROVED', 'APPROVED_WITH_DEVIATION', 'PARTIALLY_ACCEPTED', 'REWORK_REQUIRED', 'REJECTED', 'HOLD'];

const fmtNumber = (v, digits = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: digits }));

function SoftChip({ label, color, icon }) {
  return (
    <Chip
      label={label}
      icon={icon}
      size="small"
      sx={(theme) => ({
        fontWeight: 700,
        height: 22,
        bgcolor: alpha(theme.palette[color].main, 0.12),
        color: `${color}.dark`,
        border: `1px solid ${alpha(theme.palette[color].main, 0.25)}`,
        '& .MuiChip-icon': { color: 'inherit', fontSize: 14 },
      })}
    />
  );
}

/** Accepted / rework / rejected split as a thin stacked bar with the numbers underneath. */
function ResultCell({ row }) {
  const accepted = Number(row.quantity_accepted) || 0;
  const rework = Number(row.quantity_rework) || 0;
  const rejected = Number(row.quantity_rejected) || 0;
  const total = accepted + rework + rejected;
  if (!total) {
    return (
      <Typography variant="caption" color="text.secondary">
        Not decided
      </Typography>
    );
  }
  const seg = (n, color) => (n ? <Box sx={{ width: `${(n / total) * 100}%`, bgcolor: `${color}.main` }} /> : null);
  return (
    <Box sx={{ minWidth: 130 }}>
      <Box sx={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', bgcolor: 'action.hover' }}>
        {seg(accepted, 'success')}
        {seg(rework, 'warning')}
        {seg(rejected, 'error')}
      </Box>
      <Stack direction="row" spacing={1} sx={{ mt: 0.5, whiteSpace: 'nowrap' }}>
        <Typography variant="caption" color="success.main" fontWeight={700}>
          ✓ {fmtNumber(accepted, 0)}
        </Typography>
        {rework > 0 && (
          <Typography variant="caption" color="warning.main" fontWeight={700}>
            ↺ {fmtNumber(rework, 0)}
          </Typography>
        )}
        <Typography variant="caption" color={rejected ? 'error.main' : 'text.secondary'} fontWeight={700}>
          ✕ {fmtNumber(rejected, 0)}
        </Typography>
      </Stack>
    </Box>
  );
}

const COLUMNS = [
  {
    key: 'inspection_no',
    label: 'Inspection',
    render: (row) => (
      <Box sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="body2" fontWeight={700} color="primary.main">
          {row.inspection_no}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {row.inspection_datetime ? dayjs(row.inspection_datetime).format('DD MMM YYYY, hh:mm A') : '—'}
        </Typography>
      </Box>
    ),
  },
  {
    key: 'stage',
    label: 'Stage',
    render: (row) => <SoftChip label={STAGE_LABELS[row.stage] || row.stage} color={row.stage === 'FPI' ? 'warning' : 'primary'} />,
  },
  {
    key: 'order_no',
    label: 'Order / Lot',
    render: (row) => (
      <Box sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="body2" fontWeight={600}>
          {row.order_no || '—'}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Lot {row.lot_no || '—'} · Coil {row.coil_no || '—'}
        </Typography>
      </Box>
    ),
  },
  {
    key: 'item_code',
    label: 'Item / Customer',
    render: (row) => (
      <Box sx={{ minWidth: 170 }}>
        <Typography variant="body2" fontWeight={700} sx={{ wordBreak: 'break-word' }}>
          {row.item_code}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', wordBreak: 'break-word' }}>
          {row.customer_name}
        </Typography>
      </Box>
    ),
  },
  {
    key: 'machine_code',
    label: 'Machine / Inspector',
    render: (row) => (
      <Box sx={{ whiteSpace: 'nowrap' }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <PrecisionManufacturingOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography variant="body2" fontWeight={700}>
            {row.machine_code || '—'}
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {row.inspector_full_name || 'No inspector'}
        </Typography>
      </Box>
    ),
  },
  {
    key: 'quantity_produced',
    label: 'Produced',
    render: (row) => (
      <Box sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {fmtNumber(row.quantity_produced, 0)}{' '}
          <Typography component="span" variant="caption" color="text.secondary">
            sheets / slits
          </Typography>
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {row.produced_weight != null ? `${fmtNumber(row.produced_weight)} kg` : 'Weight —'}
        </Typography>
      </Box>
    ),
  },
  { key: 'result', label: 'Accepted / Rejected', render: (row) => <ResultCell row={row} /> },
  {
    key: 'status',
    label: 'Status',
    render: (row) => <StatusBadge status={QUALITY_STATUS_LABELS[row.status] || row.status} />,
  },
  {
    key: 'released_to_inventory',
    label: 'Stock',
    render: (row) =>
      row.released_to_inventory ? (
        <Tooltip title={row.released_at ? `Released ${dayjs(row.released_at).format('DD MMM YYYY, hh:mm A')}` : 'Released to inventory'}>
          <span>
            <SoftChip label="Released" color="success" icon={<Inventory2OutlinedIcon />} />
          </span>
        </Tooltip>
      ) : (
        <Typography variant="caption" color="text.secondary">
          Not released
        </Typography>
      ),
  },
];

const icon = (Component) => ({
  startAdornment: (
    <InputAdornment position="start">
      <Component fontSize="small" color="action" />
    </InputAdornment>
  ),
});

/** Full traceability/history view across every inspection ever recorded - Production Order,
 * Batch/Lot, Machine, Operator, Inspector are all denormalized onto quality_inspections at
 * creation time, so this list (and each row's detail) stays accurate even if the source
 * machine_planning row is later edited. */
export default function InspectionList() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ page: 1 });

  const { data, isLoading } = useInspections(filters);
  const set = (patch) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const hasFilters = !!(filters.stage || filters.status || filters.itemCode || filters.customerName || filters.dateFrom || filters.dateTo);

  return (
    <Box>
      <FilterBar>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={filters.stage || ''}
          onChange={(e, value) => value !== null && set({ stage: value || undefined })}
          sx={{ flex: '0 0 auto !important', '& .MuiToggleButton-root': { px: 1.5, textTransform: 'none', fontWeight: 600, height: 40 } }}
        >
          <ToggleButton value="">All stages</ToggleButton>
          <ToggleButton value="FPI">{STAGE_LABELS.FPI}</ToggleButton>
          <ToggleButton value="LPI">{STAGE_LABELS.LPI}</ToggleButton>
        </ToggleButtonGroup>
        <TextField
          select
          label="Status"
          size="small"
          sx={{ width: { sm: 180 } }}
          value={filters.status || ''}
          onChange={(e) => set({ status: e.target.value || undefined })}
        >
          <MenuItem value="">All statuses</MenuItem>
          {STATUS_OPTIONS.map((s) => (
            <MenuItem key={s} value={s}>
              {QUALITY_STATUS_LABELS[s]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          placeholder="Item code"
          size="small"
          value={filters.itemCode || ''}
          onChange={(e) => set({ itemCode: e.target.value || undefined })}
          InputProps={icon(CategoryOutlinedIcon)}
          sx={{ width: { sm: 170 } }}
        />
        <TextField
          placeholder="Customer"
          size="small"
          value={filters.customerName || ''}
          onChange={(e) => set({ customerName: e.target.value || undefined })}
          InputProps={icon(BusinessOutlinedIcon)}
          sx={{ width: { sm: 190 } }}
        />
        <TextField
          label="From"
          type="date"
          size="small"
          InputLabelProps={{ shrink: true }}
          value={filters.dateFrom || ''}
          onChange={(e) => set({ dateFrom: e.target.value || undefined })}
          sx={{ width: { sm: 160 } }}
        />
        <TextField
          label="To"
          type="date"
          size="small"
          InputLabelProps={{ shrink: true }}
          value={filters.dateTo || ''}
          onChange={(e) => set({ dateTo: e.target.value || undefined })}
          sx={{ width: { sm: 160 } }}
        />
        {hasFilters && (
          <Button
            size="small"
            color="inherit"
            startIcon={<FilterAltOffOutlinedIcon />}
            onClick={() => setFilters({ page: 1 })}
            sx={{ flex: '0 0 auto !important' }}
          >
            Clear filters
          </Button>
        )}
      </FilterBar>

      <DataTable
        columns={COLUMNS}
        rows={data?.rows}
        meta={data?.meta}
        loading={isLoading}
        onRowClick={(row) => navigate(`/quality/inspections/${row.id}`)}
        onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
        emptyMessage={hasFilters ? 'No inspections match these filters' : 'No inspections recorded yet'}
        tableSx={{
          '& .MuiTableCell-root': { px: 1.75, py: 1, verticalAlign: 'middle' },
          '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)': { bgcolor: 'action.hover' },
        }}
      />
    </Box>
  );
}
