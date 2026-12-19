import { useState, useMemo, useEffect } from 'react';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import LinearProgress from '@mui/material/LinearProgress';
import { alpha } from '@mui/material/styles';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturing';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import SearchIcon from '@mui/icons-material/Search';
import CalendarViewWeekIcon from '@mui/icons-material/CalendarViewWeek';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import { useMachines } from '../../hooks/useMachines';
import { useShiftSummary, useByMachine } from '../../hooks/useMachinePlanning';
import { dimensionColumns } from '../../utils/dimensions';

const fmtNumber = (v, digits = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: digits }));

// Line production status (machine_planning.production_status) -> label + palette colour.
const PRODUCTION_STATUS = {
  NOT_STARTED: { label: 'Not Started', color: null },
  RUNNING: { label: 'Running', color: 'info' },
  STOPPED: { label: 'Stopped', color: 'warning' },
  COMPLETED: { label: 'Completed', color: 'success' },
};

// Priority codes from the plan - High/Medium/Low (and P1..P3) get a colour, anything else neutral.
const PRIORITY_COLOR = { H: 'error', P1: 'error', M: 'warning', P2: 'warning', L: 'info', P3: 'info' };

function SoftChip({ label, color }) {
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
      })}
    />
  );
}

const stacked = (primary, secondary, { bold = false, color } = {}) => (
  <Box sx={{ whiteSpace: 'nowrap' }}>
    <Typography variant="body2" fontWeight={bold ? 700 : 400} color={color}>
      {primary}
    </Typography>
    {secondary != null && (
      <Typography variant="caption" color="text.secondary">
        {secondary}
      </Typography>
    )}
  </Box>
);

// Code only - the full name made every row wrap to 3-4 lines.
const MACHINE_COLUMN = {
  key: 'machine_code',
  label: 'Machine',
  render: (row) => (
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ whiteSpace: 'nowrap' }}>
      <PrecisionManufacturingOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
      <Typography variant="body2" fontWeight={700}>
        {row.machine_code || '—'}
      </Typography>
    </Stack>
  ),
};

const PLAN_COLUMNS = [
  {
    key: 'order_no',
    label: 'Order No', // the line item's own Order No (from the source system); falls back to the production order's number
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
      <Box sx={{ minWidth: 170 }}>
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
  // Original planned slot - a row still pending from an earlier date/shift is carried forward
  // into later views (findPlanWithCarryForward) and flagged here rather than silently re-dated.
  {
    key: 'schedule_date',
    label: 'Schedule',
    render: (row) => (
      <Box sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="body2">{dayjs(row.schedule_date).format('DD MMM YYYY')}</Typography>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Typography variant="caption" color="text.secondary">
            {row.shift_name || '—'}
          </Typography>
          {!!row.is_carried_forward && (
            <Chip size="small" color="warning" variant="outlined" label="Carried forward" sx={{ height: 18, fontSize: 10.5 }} />
          )}
        </Stack>
      </Box>
    ),
  },
  { key: 'operator_name', label: 'Operator', render: (row) => row.operator_name || '—' },
  { key: 'lot_no', label: 'Lot / Coil', render: (row) => stacked(row.lot_no || '—', `Coil: ${row.coil_no || '—'}`) },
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
    key: 'produced_qty',
    label: 'Produced Sheets / Slits (Nos)',
    render: (row) => (
      <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {fmtNumber(row.produced_qty, 0)}
      </Typography>
    ),
  },
  // Calculated by the backend (utils/producedWeight.js) from Produced Sheets / Slits, the line's
  // dimensions and Coil Info - "—" until everything it needs is filled in. Bar = share of Qty.
  {
    key: 'produced_weight',
    label: 'Produced Weight (KG)',
    render: (row) => {
      if (row.produced_weight == null) return '—';
      const pct = Number(row.quantity) > 0 ? Math.min(100, (Number(row.produced_weight) / Number(row.quantity)) * 100) : 0;
      return (
        <Box sx={{ minWidth: 110 }}>
          <Typography variant="body2" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {fmtNumber(row.produced_weight)}
          </Typography>
          <LinearProgress
            variant="determinate"
            value={pct}
            color={pct >= 100 ? 'success' : 'primary'}
            sx={{ mt: 0.5, height: 4, borderRadius: 2, bgcolor: 'action.hover' }}
          />
        </Box>
      );
    },
  },
  {
    key: 'production_status',
    label: 'Status',
    render: (row) => {
      const st = PRODUCTION_STATUS[row.production_status] || { label: row.production_status || '—', color: null };
      return (
        <Box sx={{ whiteSpace: 'nowrap' }}>
          <SoftChip label={st.label} color={st.color} />
          {/* Completion date - a COMPLETED row only shows on its own scheduled date, with this alongside. */}
          {row.produced_date && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
              {dayjs(row.produced_date).format('DD MMM YYYY')}
            </Typography>
          )}
        </Box>
      );
    },
  },
];

const today = dayjs().format('YYYY-MM-DD');

// Vertical space MainLayout takes around a page: app-bar Toolbar (64) + main padding (24 top/bottom)
// + Footer (mt 32 + its own ~37). The page is sized to 100vh minus this so it never scrolls.
const PAGE_CHROME_PX = 64 + 24 * 2 + 32 + 37;

export default function MachinePlanning() {
  const [draft, setDraft] = useState({ date: today, machineId: '', shiftId: '' });
  // Opens already loaded with today's plan across every machine - Load just re-applies the draft
  // (e.g. after narrowing by machine/shift), it isn't required for the initial view any more.
  const [applied, setApplied] = useState({ date: today, machineId: '', shiftId: '' });

  const { data: machines } = useMachines({ pageSize: 200 });
  // Shift options come straight from the Shift master - the same list for every machine/date.
  const { data: shiftOptions } = useShiftSummary();

  const {
    data: planRows,
    isLoading: planLoading,
    refetch: refetchPlan,
  } = useByMachine(
    applied?.machineId ? Number(applied.machineId) : undefined,
    applied?.shiftId ? Number(applied.shiftId) : undefined,
    applied?.date
  );

  // "All machines" view (no Machine filter applied) needs its own Machine column so rows from
  // different machines aren't indistinguishable.
  const machineColumns = useMemo(() => [PLAN_COLUMNS[0], MACHINE_COLUMN, ...PLAN_COLUMNS.slice(1)], []);

  const setDraftField = (patch) => setDraft((d) => ({ ...d, ...patch }));

  // useByMachine's queryKey is built from `applied`'s fields - if Load is clicked again with the
  // same Date/Machine/Shift selection still in the draft, setApplied produces an object that's
  // deep-equal to the current `applied`, so React Query sees the same key and won't refetch on its
  // own (that only happens automatically when the key actually changes). Force it explicitly in
  // that case so Load always hits the API, not just on the first click per distinct selection.
  const handleLoad = () => {
    const next = { ...draft };
    const unchanged = next.date === applied.date && next.machineId === applied.machineId && next.shiftId === applied.shiftId;
    setApplied(next);
    if (unchanged) refetchPlan();
  };


  // Quick client-side narrowing of the loaded plan by search text.
  const [search, setSearch] = useState('');
  const allRows = planRows || [];
  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter(
      (r) =>
        !q ||
        [r.source_order_no, r.order_no, r.item_code, r.customer_name, r.machine_code, r.operator_name, r.lot_no, r.coil_no]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [allRows, search]);

  // Client-side paging over the (narrowed) plan - only one page is rendered at a time. Back to
  // page 1 whenever a new plan loads or the narrowing changes.
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  useEffect(() => setPage(1), [planRows, search]);
  const totalRows = visibleRows.length;
  const pagedRows = useMemo(() => visibleRows.slice((page - 1) * pageSize, page * pageSize), [visibleRows, page, pageSize]);

  // Day stepper: move the date and load it straight away (machine/shift kept).
  const goToDate = (date) => {
    const next = { ...draft, date };
    setDraft(next);
    setApplied(next);
  };

  return (
    // Fills exactly the space between the app header and footer: header + filters stay put and
    // only the grid scrolls (its own header row sticky), so the page itself never scrolls.
    <Box sx={{ display: 'flex', flexDirection: 'column', height: { md: `calc(100vh - ${PAGE_CHROME_PX}px)` }, minHeight: 0 }}>
      <PageHeader
        icon={<CalendarViewWeekIcon />}
        title="Machine Planning"
      />

      <FilterBar>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Tooltip title="Previous day">
            <IconButton
              size="small"
              onClick={() =>
                goToDate(
                  dayjs(draft.date || today)
                    .subtract(1, 'day')
                    .format('YYYY-MM-DD')
                )
              }
            >
              <ChevronLeftIcon />
            </IconButton>
          </Tooltip>
          <TextField
            label="Date"
            type="date"
            size="small"
            InputLabelProps={{ shrink: true }}
            value={draft.date}
            onChange={(e) => setDraftField({ date: e.target.value })}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <CalendarMonthIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: 190, flex: 1 }}
          />
          <Tooltip title="Next day">
            <IconButton
              size="small"
              onClick={() =>
                goToDate(
                  dayjs(draft.date || today)
                    .add(1, 'day')
                    .format('YYYY-MM-DD')
                )
              }
            >
              <ChevronRightIcon />
            </IconButton>
          </Tooltip>
        </Stack>
        <TextField
          select
          label="Machine"
          size="small"
          value={draft.machineId}
          onChange={(e) => setDraftField({ machineId: e.target.value })}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <PrecisionManufacturingIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
          // Fixed width (code only, no machine name) - FilterBar lets children flex, so pin it on sm+.
          sx={{ width: { xs: '100%', sm: 210 }, flex: { sm: '0 0 210px !important' } }}
          SelectProps={{ MenuProps: { PaperProps: { sx: { width: 210, maxHeight: 360 } } } }}
        >
          <MenuItem value="">All machines</MenuItem>
          {machines?.data?.map((m) => (
            <MenuItem key={m.id} value={m.id} title={m.machine_name}>
              {m.machine_code}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Shift"
          size="small"
          value={draft.shiftId}
          onChange={(e) => setDraftField({ shiftId: e.target.value })}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <AccessTimeIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">All shifts</MenuItem>
          {shiftOptions?.map((s) => (
            <MenuItem key={s.shiftId} value={s.shiftId}>
              {s.shiftName}
            </MenuItem>
          ))}
        </TextField>
        <Button variant="contained" startIcon={<SearchIcon />} onClick={handleLoad} disabled={!draft.date} sx={{ height: 40, px: 3 }}>
          Load
        </Button>
        <TextField
          size="small"
          placeholder="Search order, item, customer, lot..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
          // Pushed to the far right of the filter bar (margin-left auto in its flex row).
          sx={{ width: { xs: '100%', sm: 260 }, ml: { sm: 'auto !important' } }}
        />
      </FilterBar>

      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            // Stretch DataTable's own Paper + scroll container to fill this area, so on desktop the
            // rows scroll inside it while the pagination bar stays pinned underneath.
            '& > .MuiPaper-root': { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
            '& .MuiTableContainer-root': { flex: { md: 1 }, minHeight: 0 },
          }}
        >
          <DataTable
            columns={applied.machineId ? PLAN_COLUMNS : machineColumns}
            rows={pagedRows}
            loading={planLoading}
            emptyMessage={search ? 'No lines match your search' : 'Nothing planned on this date yet'}
            // '100%' of the flex area on desktop (the grid scrolls inside it, header sticky);
            // on small screens the page scrolls normally, so just cap it.
            maxHeight={{ xs: '60vh', md: '100%' }}
            meta={{ page, pageSize, total: totalRows }}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            tableSx={{
              '& .MuiTableCell-root': { px: 1.75, py: 1, verticalAlign: 'middle' },
              '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)': { bgcolor: 'action.hover' },
            }}
          />
        </Box>
      </Paper>
    </Box>
  );
}
