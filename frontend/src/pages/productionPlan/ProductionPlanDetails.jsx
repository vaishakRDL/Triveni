import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import Skeleton from '@mui/material/Skeleton';
import { alpha } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CalendarViewWeekIcon from '@mui/icons-material/CalendarViewWeek';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import ScheduleIcon from '@mui/icons-material/Schedule';
import CloudSyncOutlinedIcon from '@mui/icons-material/CloudSyncOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import SearchIcon from '@mui/icons-material/Search';
import StatusBadge from '../../components/common/StatusBadge';
import DataTable from '../../components/common/DataTable';
import { usePlan } from '../../hooks/useProductionPlans';
import { dimensionColumns } from '../../utils/dimensions';

const fmtNumber = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }));
const fmtDate = (v) => (v ? dayjs(v).format('DD MMM YYYY') : '—');

// Line production status (machine_planning.production_status) -> label + palette colour.
const PRODUCTION_STATUS = {
  NOT_STARTED: { label: 'Not Started', color: null },
  RUNNING: { label: 'Running', color: 'info' },
  STOPPED: { label: 'Stopped', color: 'warning' },
  COMPLETED: { label: 'Completed', color: 'success' },
};

// Priority letters/codes from the plan - High/Medium/Low (and P1..P3) get a colour, anything else neutral.
const PRIORITY_COLOR = { H: 'error', P1: 'error', M: 'warning', P2: 'warning', L: 'info', P3: 'info' };

function SoftChip({ label, color, sx }) {
  return (
    <Chip
      label={label}
      size="small"
      sx={(theme) => ({
        fontWeight: 700,
        height: 22,
        bgcolor: alpha(color ? theme.palette[color].main : theme.palette.text.secondary, 0.12),
        color: color ? `${color}.dark` : 'text.secondary',
        border: `1px solid ${alpha(color ? theme.palette[color].main : theme.palette.text.secondary, 0.25)}`,
        ...sx,
      })}
    />
  );
}

const COLUMNS = [
  {
    key: 'order_no',
    label: 'Order No',
    // The line's own Order No from the source (Excel/API); falls back to the order's generated number.
    render: (row) => (
      <Typography variant="body2" fontWeight={600} noWrap>
        {row.source_order_no || row.order_no}
      </Typography>
    ),
  },
  {
    key: 'priority',
    label: 'Priority',
    render: (row) => (row.priority ? <SoftChip label={row.priority} color={PRIORITY_COLOR[String(row.priority).toUpperCase()]} /> : '—'),
  },
  {
    key: 'item_code',
    label: 'Item / Customer',
    render: (row) => (
      <Box sx={{ minWidth: 180 }}>
        <Typography variant="body2" fontWeight={700} color="primary.main" sx={{ wordBreak: 'break-word' }}>
          {row.item_code}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', wordBreak: 'break-word' }}>
          {row.customer_name}
        </Typography>
      </Box>
    ),
  },
  { key: 'division', label: 'Div', render: (row) => row.division || '—' },
  ...dimensionColumns().map((c) => ({
    ...c,
    render: (row) => (
      <Typography variant="body2" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {c.render(row)}
      </Typography>
    ),
  })),
  {
    key: 'quantity',
    label: 'Qty (kg)',
    render: (row) => (
      <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {fmtNumber(row.quantity)}
      </Typography>
    ),
  },
  {
    key: 'lot_no',
    label: 'Lot / Coil',
    render: (row) => (
      <Box>
        <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
          {row.lot_no || '—'}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
          Coil: {row.coil_no || '—'}
        </Typography>
      </Box>
    ),
  },
  {
    key: 'machine_code',
    label: 'Machine',
    render: (row) =>
      row.machine_code ? (
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ whiteSpace: 'nowrap' }}>
          <PrecisionManufacturingOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Box>
            <Typography variant="body2" fontWeight={700}>
              {row.machine_code}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {row.operator_name || 'No operator'}
            </Typography>
          </Box>
        </Stack>
      ) : (
        <StatusBadge status="Unassigned" />
      ),
  },
  {
    key: 'schedule_date',
    label: 'Schedule',
    render: (row) =>
      row.schedule_date ? (
        <Box sx={{ whiteSpace: 'nowrap' }}>
          <Typography variant="body2">{fmtDate(row.schedule_date)}</Typography>
          <Typography variant="caption" color="text.secondary">
            {row.shift_name || '—'}
          </Typography>
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Not scheduled
        </Typography>
      ),
  },
  {
    key: 'production_status',
    label: 'Production',
    render: (row) => {
      const s = PRODUCTION_STATUS[row.production_status] || { label: row.production_status || '—', color: null };
      return (
        <Box sx={{ whiteSpace: 'nowrap' }}>
          <SoftChip label={s.label} color={s.color} />
          {Number(row.produced_qty) > 0 && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
              {fmtNumber(row.produced_qty)} pcs{row.produced_weight != null ? ` · ${fmtNumber(row.produced_weight)} kg` : ''}
            </Typography>
          )}
        </Box>
      );
    },
  },
];

/** One fact in the order details strip: tinted icon badge in its own colour, small uppercase
 * label, value, and an optional secondary line. */
function InfoItem({ icon, color, label, value, secondary }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0, px: { md: 2.5 }, py: { xs: 0.5, md: 0 } }}>
      <Box
        sx={(theme) => ({
          width: 40,
          height: 40,
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          color: `${color}.main`,
          bgcolor: alpha(theme.palette[color].main, theme.palette.mode === 'dark' ? 0.2 : 0.1),
          border: `1px solid ${alpha(theme.palette[color].main, 0.18)}`,
        })}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          fontWeight={600}
          sx={{ display: 'block', textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 11, lineHeight: 1.6 }}
        >
          {label}
        </Typography>
        <Typography variant="body2" fontWeight={700} noWrap title={typeof value === 'string' ? value : undefined}>
          {value}
        </Typography>
        {secondary && (
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {secondary}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

export default function ProductionPlanDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: order, isLoading } = usePlan(Number(id));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const goBack = () => navigate('/production-plans');

  const lines = useMemo(() => order?.detailRows || [], [order]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lines;
    return lines.filter((r) =>
      [r.source_order_no, r.item_code, r.customer_name, r.lot_no, r.coil_no, r.machine_code, r.operator_name, r.division]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [lines, search]);
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (isLoading || !order) {
    return (
      <Box>
        <LinearProgress sx={{ mb: 3 }} />
        <Skeleton variant="rounded" height={64} sx={{ mb: 2 }} />
        <Skeleton variant="rounded" height={110} sx={{ mb: 2 }} />
        <Skeleton variant="rounded" height={320} />
      </Box>
    );
  }

  const total = lines.length || Number(order.total_rows) || 0;
  const isApi = /^External API/i.test(order.source_file_name || '');
  // "External API (2026-12-07)" -> "Plan for 07 Dec 2026"; an Excel upload shows its file name.
  const apiPlanDate = isApi ? (order.source_file_name.match(/\d{4}-\d{2}-\d{2}/) || [])[0] : null;
  const sourceDetail = isApi ? (apiPlanDate ? `Plan for ${fmtDate(apiPlanDate)}` : null) : order.source_file_name || null;

  return (
    <Box>

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', md: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              flexShrink: 0,
            }}
          >
            <AssignmentOutlinedIcon />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="h5" fontWeight={800} noWrap>
                {order.order_no}
              </Typography>
              <StatusBadge status={order.status} />
            </Stack>
            {/* <Typography variant="body2" color="text.secondary">
              Production Order · {total} line item{total === 1 ? '' : 's'} · Order date {fmtDate(order.order_date)}
            </Typography> */}
          </Box>
        </Stack>
        <Stack direction="row" spacing={1.25} sx={{ flexShrink: 0 }}>
          <Button variant="outlined" color="inherit" startIcon={<ArrowBackIcon />} onClick={goBack}>
            Back to Orders
          </Button>
          <Button variant="contained" startIcon={<CalendarViewWeekIcon />} onClick={() => navigate('/planning')}>
            Machine Planning
          </Button>
        </Stack>
      </Stack>

      {/* Order details - one strip, four facts, divided on wide screens */}
      <Paper
        variant="outlined"
        sx={(theme) => ({
          position: 'relative',
          overflow: 'hidden',
          px: { xs: 2, sm: 2.5, md: 0.5 },
          py: { xs: 2, md: 2.25 },
          mb: 3,
          background: `linear-gradient(110deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.12 : 0.045)} 0%, ${theme.palette.background.paper} 55%)`,
          // Accent bar down the left edge
          '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: 'primary.main' },
        })}
      >
        <Box
          sx={(theme) => ({
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
            rowGap: 2,
            // Vertical dividers between the four items on wide screens only
            '& > *:not(:first-of-type)': { borderLeft: { md: `1px solid ${theme.palette.divider}` } },
          })}
        >
          <InfoItem
            icon={<CalendarMonthOutlinedIcon fontSize="small" />}
            color="primary"
            label="Order Date"
            value={fmtDate(order.order_date)}
            secondary={order.order_date ? dayjs(order.order_date).format('dddd') : null}
          />
          <InfoItem
            icon={isApi ? <CloudSyncOutlinedIcon fontSize="small" /> : <InsertDriveFileOutlinedIcon fontSize="small" />}
            color="info"
            label="Source"
            value={isApi ? 'External API' : 'Excel Upload'}
            secondary={sourceDetail}
          />
          <InfoItem
            icon={<PersonOutlineIcon fontSize="small" />}
            color="secondary"
            label="Created By"
            value={order.created_by_name || '—'}
            secondary="Imported the order"
          />
          <InfoItem
            icon={<ScheduleIcon fontSize="small" />}
            color="success"
            label="Created On"
            value={order.created_at ? dayjs(order.created_at).format('DD MMM YYYY') : '—'}
            secondary={order.created_at ? dayjs(order.created_at).format('hh:mm A') : null}
          />
        </Box>
      </Paper>

      {/* Line items */}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={1.5}
          sx={{ mb: 2 }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="subtitle1" fontWeight={700}>
              Line Items
            </Typography>
            <Chip size="small" label={search ? `${filtered.length} of ${total}` : total} />
          </Stack>
          <TextField
            size="small"
            placeholder="Search item, customer, lot, machine..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
            sx={{ width: { xs: '100%', sm: 320 } }}
          />
        </Stack>
        <Divider sx={{ mb: 2, display: { xs: 'none', sm: 'block' } }} />
        <DataTable
          columns={COLUMNS}
          rows={pageRows}
          emptyMessage={search ? 'No line items match your search' : 'No line items in this order'}
          meta={filtered.length > 25 ? { page, pageSize, total: filtered.length } : undefined}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          tableSx={{
            '& .MuiTableCell-root': { px: 2, py: 1.25, verticalAlign: 'middle' },
            '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)': { bgcolor: 'action.hover' },
          }}
        />
      </Paper>
    </Box>
  );
}
