import IconButton from '@mui/material/IconButton';
import InspectionQuickView from '../../components/quality/InspectionQuickView';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import InputAdornment from '@mui/material/InputAdornment';
import SearchIcon from '@mui/icons-material/Search';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import Typography from '@mui/material/Typography';
import Tooltip from '@mui/material/Tooltip';
import { alpha } from '@mui/material/styles';
import FilterBar from '../../components/common/FilterBar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import RaiseObservationDialog from '../../components/quality/RaiseObservationDialog';
import { QUALITY_STATUS_LABELS, STAGE_LABELS } from '../../constants';
import { usePendingInspectionQueue, useStartInspection } from '../../hooks/useQualityInspections';

const fmtNumber = (v, digits = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: digits }));

function SoftChip({ label, color }) {
  return (
    <Chip
      label={label}
      size="small"
      sx={(theme) => ({
        fontWeight: 700,
        height: 22,
        bgcolor: alpha(theme.palette[color].main, 0.12),
        color: `${color}.dark`,
        border: `1px solid ${alpha(theme.palette[color].main, 0.25)}`,
      })}
    />
  );
}

const REASON_ACTION_LABEL = { NEW: 'Start', REWORK_REQUIRED: 'Reopen & Inspect', HOLD: 'Resume' };
const SEARCH_DEBOUNCE_MS = 350;

function defaultTypeFor(row) {
  if (row.needs_fpi) return 'FPI';
  if (row.needs_lpi) return 'LPI';
  return 'OBSERVATION';
}

/** The single, unified Inspection tab - the pending work queue. Each row gets an Inspection Type
 * dropdown (First Piece / Observation / Last Piece) so the inspector picks what to do with that
 * lot right there, instead of having to know which tab to look in. Server-side paginated and
 * searchable (by order/lot/coil/item/customer/machine) - see
 * qualityInspection.repository.js#findPendingInspectionQueue; this used to fetch the FPI and LPI
 * pending lists in full and merge them client-side, which doesn't scale and had no way to search
 * or page through a large backlog. */
export default function InspectionQueue() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ page: 1, pageSize: 25 });
  const { data, isLoading } = usePendingInspectionQueue(filters);
  const startInspection = useStartInspection();
  const [selectedType, setSelectedType] = useState({});
  const [observingRow, setObservingRow] = useState(null);
  const [viewing, setViewing] = useState(null);

  // Debounced so typing doesn't fire a request per keystroke; resets to page 1 on every change.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => ({ ...f, search: searchInput || undefined, page: 1 }));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const rows = data?.rows || [];
  const getType = (row) => selectedType[row.machine_planning_id] || defaultTypeFor(row);
  const setType = (row, type) => setSelectedType((s) => ({ ...s, [row.machine_planning_id]: type }));

  const handleAction = async (row) => {
    const type = getType(row);
    if (type === 'OBSERVATION') {
      setObservingRow(row);
      return;
    }
    const inspectionId = type === 'FPI' ? row.fpi_inspection_id : row.lpi_inspection_id;
    const reason = type === 'FPI' ? row.fpi_pending_reason : row.lpi_pending_reason;
    if (reason === 'NEW') {
      const inspection = await startInspection.mutateAsync({ machinePlanningId: row.machine_planning_id, stage: type });
      navigate(`/quality/inspections/${inspection.id}`);
    } else {
      navigate(`/quality/inspections/${inspectionId}`);
    }
  };

  const columns = [
    {
      key: 'order_no',
      label: 'Order No',
      render: (row) => (
        <Typography variant="body2" fontWeight={700} noWrap>
          {row.order_no}
        </Typography>
      ),
    },
    {
      key: 'lot_no',
      label: 'Lot / Coil',
      render: (row) => (
        <Box sx={{ width: 150 }}>
          <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
            {row.lot_no || '—'}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            Coil: {row.coil_no || '—'}
          </Typography>
        </Box>
      ),
    },
    {
      key: 'item_code',
      label: 'Item / Customer',
      render: (row) => (
        <Box sx={{ minWidth: 150 }}>
          <Typography variant="body2" fontWeight={700} color="primary.main" sx={{ wordBreak: 'break-word' }}>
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
      label: 'Machine',
      render: (row) => (
        <Tooltip title={row.machine_name || ''}>
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ whiteSpace: 'nowrap' }}>
            <PrecisionManufacturingOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
            <Typography variant="body2" fontWeight={700}>
              {row.machine_code}
            </Typography>
          </Stack>
        </Tooltip>
      ),
    },
    {
      key: 'quantity',
      label: 'Produced',
      render: (row) => (
        <Box sx={{ whiteSpace: 'nowrap' }}>
          <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {fmtNumber(row.produced_qty, 0)}{' '}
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
    {
      key: 'needs',
      label: 'Needs',
      render: (row) => (
        <Stack direction="row" spacing={0.5}>
          {!!row.needs_fpi && <SoftChip label={STAGE_LABELS.FPI} color="warning" />}
          {!!row.needs_lpi && <SoftChip label={STAGE_LABELS.LPI} color="primary" />}
        </Stack>
      ),
    },
    {
      key: 'type',
      label: 'Inspection Type',
      render: (row) => (
        <TextField
          select
          size="small"
          value={getType(row)}
          onChange={(e) => setType(row, e.target.value)}
          sx={{ width: 118, '& .MuiInputBase-root': { bgcolor: 'background.paper' } }}
          onClick={(e) => e.stopPropagation()}
        >
          {!!row.needs_fpi && <MenuItem value="FPI">FPI</MenuItem>}
          <MenuItem value="OBSERVATION">Observation</MenuItem>
          {!!row.needs_lpi && <MenuItem value="LPI">LPI</MenuItem>}
        </TextField>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => {
        const type = getType(row);
        const reason = type === 'FPI' ? row.fpi_pending_reason : type === 'LPI' ? row.lpi_pending_reason : null;
        return reason ? (
          <StatusBadge status={QUALITY_STATUS_LABELS[reason] || reason} />
        ) : (
          <Chip size="small" label="Raise new" variant="outlined" />
        );
      },
    },
    {
      key: 'actions',
      label: '',
      render: (row) => {
        const type = getType(row);
        const reason = type === 'FPI' ? row.fpi_pending_reason : type === 'LPI' ? row.lpi_pending_reason : null;
        const reports = [
          row.fpi_inspection_id && { stage: 'FPI', id: row.fpi_inspection_id },
          row.lpi_inspection_id && { stage: 'LPI', id: row.lpi_inspection_id },
        ].filter(Boolean);
        return (
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="flex-end">
            <Tooltip title={reports.length ? 'View inspection report' : 'No inspection report yet'}>
              <span>
                <IconButton
                  size="small"
                  color="primary"
                  aria-label="View inspection report"
                  disabled={!reports.length}
                  onClick={(e) => {
                    e.stopPropagation();
                    setViewing(reports);
                  }}
                  sx={(theme) => ({ border: `1px solid ${theme.palette.divider}`, borderRadius: 1.5, width: 32, height: 32 })}
                >
                  <VisibilityOutlinedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Button
              size="small"
              variant={type === 'OBSERVATION' ? 'outlined' : 'contained'}
              startIcon={type === 'OBSERVATION' ? <VisibilityOutlinedIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
              onClick={(e) => {
                e.stopPropagation();
                handleAction(row);
              }}
              disabled={startInspection.isPending}
              // Fixed size so the button doesn't resize/jump between rows - its label changes
              // quite a bit by type/state ("Start" vs "Reopen & Inspect" vs "Raise Observation").
              sx={{ width: 148, height: 32, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {type === 'OBSERVATION' ? 'Raise Observation' : REASON_ACTION_LABEL[reason] || 'Open'}
            </Button>
          </Stack>
        );
      },
    },
  ];

  return (
    <Box>
      <FilterBar>
        <TextField
          size="small"
          placeholder="Search order, lot, coil, item, customer or machine..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          sx={{ minWidth: { sm: 380 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ ml: { sm: 'auto !important' }, flex: '0 0 auto !important' }}>
          Pick the Inspection Type on a row, then start it
        </Typography>
      </FilterBar>

      {startInspection.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {startInspection.error.response?.data?.message || 'Could not start inspection'}
        </Alert>
      )}

      <DataTable
        columns={columns}
        rows={rows}
        meta={data?.meta}
        loading={isLoading}
        onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
        onPageSizeChange={(pageSize) => setFilters((f) => ({ ...f, pageSize, page: 1 }))}
        emptyMessage={filters.search ? 'No lots match your search' : 'Nothing is pending quality inspection right now'}
        tableSx={{
          '& .MuiTableCell-root': { px: 1.1, py: 1, verticalAlign: 'middle' },
          '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)': { bgcolor: 'action.hover' },
        }}
      />

      <RaiseObservationDialog
        open={!!observingRow}
        onClose={() => setObservingRow(null)}
        machinePlanningId={observingRow?.machine_planning_id}
        lockedMachine={
          observingRow
            ? { id: observingRow.machine_id, machine_code: observingRow.machine_code, machine_name: observingRow.machine_name }
            : undefined
        }
      />
      <InspectionQuickView reports={viewing} onClose={() => setViewing(null)} />
    </Box>
  );
}
