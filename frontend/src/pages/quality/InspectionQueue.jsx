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
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import FilterBar from '../../components/common/FilterBar';
import DataTable from '../../components/common/DataTable';
import KpiCard from '../../components/common/KpiCard';
import StatusBadge from '../../components/common/StatusBadge';
import RaiseObservationDialog from '../../components/quality/RaiseObservationDialog';
import { QUALITY_STATUS_LABELS, STAGE_LABELS } from '../../constants';
import { usePendingInspectionQueue, useStartInspection } from '../../hooks/useQualityInspections';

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
    { key: 'order_no', label: 'Order No' },
    { key: 'coil_no', label: 'Coil No', render: (row) => row.coil_no || '—' },
    { key: 'lot_no', label: 'Lot No', render: (row) => row.lot_no || '—' },
    { key: 'item_code', label: 'Item' },
    { key: 'customer_name', label: 'Customer' },
    { key: 'machine_code', label: 'Machine', render: (row) => `${row.machine_code} - ${row.machine_name}` },
    { key: 'quantity', label: 'Qty Produced', render: (row) => row.produced_qty },
    {
      key: 'needs',
      label: 'Needs',
      render: (row) => (
        <Stack direction="row" spacing={0.5}>
          {!!row.needs_fpi && <Chip size="small" label={STAGE_LABELS.FPI} color="warning" variant="outlined" />}
          {!!row.needs_lpi && <Chip size="small" label={STAGE_LABELS.LPI} color="primary" variant="outlined" />}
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
          sx={{ minWidth: 150 }}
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
        return reason ? <StatusBadge status={QUALITY_STATUS_LABELS[reason] || reason} /> : <Chip size="small" label="Raise new" variant="outlined" />;
      },
    },
    {
      key: 'actions',
      label: '',
      render: (row) => {
        const type = getType(row);
        const reason = type === 'FPI' ? row.fpi_pending_reason : type === 'LPI' ? row.lpi_pending_reason : null;
        return (
          <Button
            size="small"
            variant="contained"
            startIcon={<PlayArrowIcon fontSize="small" />}
            onClick={(e) => {
              e.stopPropagation();
              handleAction(row);
            }}
            disabled={startInspection.isPending}
            // Fixed size so the button doesn't resize/jump between rows - its label changes
            // quite a bit by type/state ("Start" vs "Reopen & Inspect" vs "Raise Observation").
            sx={{ width: 180, height: 32, whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            {type === 'OBSERVATION' ? 'Raise Observation' : REASON_ACTION_LABEL[reason] || 'Open'}
          </Button>
        );
      },
    },
  ];

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <KpiCard icon={<PendingActionsIcon fontSize="small" />} color="warning" label="Pending First Piece" value={data?.meta?.fpiCount ?? '—'} />
        <KpiCard icon={<PlaylistAddCheckIcon fontSize="small" />} color="primary" label="Pending Last Piece" value={data?.meta?.lpiCount ?? '—'} />
      </Stack>

      <FilterBar>
        <TextField
          size="small"
          placeholder="Search order, lot, coil, item, customer or machine..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          sx={{ minWidth: 320 }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" color="action" /></InputAdornment> }}
        />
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
        emptyMessage="Nothing is pending quality inspection right now"
        maxHeight="60vh"
      />

      <RaiseObservationDialog
        open={!!observingRow}
        onClose={() => setObservingRow(null)}
        machinePlanningId={observingRow?.machine_planning_id}
        lockedMachine={observingRow ? { id: observingRow.machine_id, machine_code: observingRow.machine_code, machine_name: observingRow.machine_name } : undefined}
      />
    </Box>
  );
}
