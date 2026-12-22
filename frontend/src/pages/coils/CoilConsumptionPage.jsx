import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Checkbox from '@mui/material/Checkbox';
import ListItemText from '@mui/material/ListItemText';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';
import CircularProgress from '@mui/material/CircularProgress';
import InputAdornment from '@mui/material/InputAdornment';
import Snackbar from '@mui/material/Snackbar';
import { alpha } from '@mui/material/styles';
import TollOutlinedIcon from '@mui/icons-material/TollOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import TableViewOutlinedIcon from '@mui/icons-material/TableViewOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import SearchIcon from '@mui/icons-material/Search';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import { useCoilOptions, useCoilReport, useSetCoilLocation } from '../../hooks/useCoils';
import { useAuth } from '../../contexts/AuthContext';
import { PERMISSIONS } from '../../constants';
import { exportCoilReport } from '../../api/coil.api';
import { ReportCard, PctBar, fmtNum } from '../reports/reportUi';
import { CoilStatusChip } from './coilUi';
import CoilTraceDialog from './CoilTraceDialog';

const FMT = 'YYYY-MM-DD';
const PRESETS = [
  { value: 'last7', label: 'Last 7 days', range: () => [dayjs().subtract(6, 'day'), dayjs()] },
  { value: 'last30', label: 'Last 30 days', range: () => [dayjs().subtract(29, 'day'), dayjs()] },
  { value: 'thisMonth', label: 'This month', range: () => [dayjs().startOf('month'), dayjs()] },
  {
    value: 'lastMonth',
    label: 'Last month',
    range: () => [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')],
  },
];

function MultiSelect({ label, allLabel, options, value, onChange }) {
  return (
    <TextField
      select
      size="small"
      label={label}
      fullWidth
      SelectProps={{
        multiple: true,
        displayEmpty: true,
        renderValue: (sel) =>
          !sel.length ? allLabel : sel.length === 1 ? options.find((o) => o.value === sel[0])?.label : `${sel.length} selected`,
      }}
      InputLabelProps={{ shrink: true }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <MenuItem key={o.value} value={o.value} dense>
          <Checkbox size="small" checked={value.includes(o.value)} sx={{ py: 0.25 }} />
          <ListItemText primary={o.label} />
        </MenuItem>
      ))}
    </TextField>
  );
}

const SORTERS = {
  coilNo: (r) => r.coilNo,
  grade: (r) => r.grade || '',
  openingWeight: (r) => r.openingWeight,
  consumedWeight: (r) => r.consumedWeight,
  remainingWeight: (r) => r.remainingWeight,
  utilizationPct: (r) => r.utilizationPct ?? -1,
  orderCount: (r) => r.orderCount,
  status: (r) => r.status,
  receivedAt: (r) => r.receivedAt || '',
  location: (r) => r.location || '',
};

/** Coil Consumption & Tracking report - raw material coil stock, consumption, utilization and
 * FG traceability (drill-down). Coil info itself is captured in the operator app. */
export default function CoilConsumptionPage() {
  const { data: options } = useCoilOptions();
  const [preset, setPreset] = useState('last30');
  const [from, setFrom] = useState(dayjs().subtract(29, 'day').format(FMT));
  const [to, setTo] = useState(dayjs().format(FMT));
  const [coilNo, setCoilNo] = useState('');
  const [grade, setGrade] = useState('');
  const [orderNo, setOrderNo] = useState('');
  const [machineIds, setMachineIds] = useState([]);
  const [shiftIds, setShiftIds] = useState([]);
  const [applied, setApplied] = useState(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ by: 'receivedAt', dir: 'DESC' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [traceId, setTraceId] = useState(null);
  const [exporting, setExporting] = useState(null);
  const [exportError, setExportError] = useState('');
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.COIL_MANAGE);
  const locationMutation = useSetCoilLocation();

  const allDates = preset === 'all';
  const rangeInvalid = !allDates && (!from || !to || dayjs(to).isBefore(dayjs(from)));
  const params = useMemo(
    () => ({
      from: allDates ? undefined : from,
      to: allDates ? undefined : to,
      coilNo: coilNo.trim() || undefined,
      grade: grade || undefined,
      orderNo: orderNo.trim() || undefined,
      machineIds: machineIds.length ? machineIds.join(',') : undefined,
      shiftIds: shiftIds.length ? shiftIds.join(',') : undefined,
    }),
    [allDates, from, to, coilNo, grade, orderNo, machineIds, shiftIds]
  );
  const activeCount = [coilNo.trim(), grade, orderNo.trim(), machineIds.length, shiftIds.length].filter(Boolean).length;
  const resetFilters = () => {
    applyPreset('last30');
    setCoilNo('');
    setGrade('');
    setOrderNo('');
    setMachineIds([]);
    setShiftIds([]);
  };
  const isStale = !!applied && JSON.stringify(applied) !== JSON.stringify(params);
  const { data, isLoading, isFetching, isError, error, refetch } = useCoilReport(applied);
  // View always fetches fresh figures: new filters load a new report, and the same filters re-fetch
  // it (consumption changes all the time while lines run, so a cached copy goes stale quickly).
  const runView = () => {
    if (rangeInvalid) return;
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) refetch();
    else setApplied(params);
  };

  const applyPreset = (value) => {
    setPreset(value);
    const p = PRESETS.find((x) => x.value === value);
    if (!p) return;
    const [a, b] = p.range();
    setFrom(a.format(FMT));
    setTo(b.format(FMT));
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (data?.coils || []).filter(
      (c) => !q || [c.coilNo, c.grade, c.coilSize, c.status, c.location].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
    const get = SORTERS[sort.by] || SORTERS.receivedAt;
    const dir = sort.dir === 'ASC' ? 1 : -1;
    return [...list].sort((a, b) => (get(a) > get(b) ? dir : get(a) < get(b) ? -dir : 0));
  }, [data, search, sort]);

  // Back to the first page whenever the list itself changes (new report, search or sort).
  useEffect(() => setPage(1), [data, search, sort, pageSize]);
  const pageRows = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page, pageSize]);

  const doExport = async (format) => {
    setExporting(format);
    setExportError('');
    try {
      await exportCoilReport(format, applied);
    } catch (err) {
      let message = 'Export failed';
      try {
        message = JSON.parse(await err.response?.data?.text?.()).message || message;
      } catch {
        /* keep default */
      }
      setExportError(message);
    } finally {
      setExporting(null);
    }
  };

  const columns = [
    {
      key: 'coilNo',
      label: 'Coil No',
      sortable: true,
      render: (r) => (
        <Box>
          <Typography variant="body2" fontWeight={700} color="primary.main">
            {r.coilNo}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {[r.coilSize, r.division].filter(Boolean).join(' · ') || '—'}
          </Typography>
        </Box>
      ),
    },
    { key: 'grade', label: 'Grade', sortable: true, render: (r) => r.grade || '—' },
    {
      key: 'openingWeight',
      label: 'Opening (kg)',
      sortable: true,
      render: (r) => (
        <Box>
          <Typography variant="body2">{fmtNum(r.openingWeight)}</Typography>
          {r.additionalWeight > 0 && (
            <Typography variant="caption" color="info.main">
              +{fmtNum(r.additionalWeight)} added
            </Typography>
          )}
        </Box>
      ),
    },
    {
      key: 'consumedWeight',
      label: 'Consumed (kg)',
      sortable: true,
      render: (r) => (
        <Box>
          <Typography variant="body2" fontWeight={700}>
            {fmtNum(r.consumedWeight)}
          </Typography>
          {r.shortageWeight > 0 && (
            <Typography variant="caption" color="error.main">
              +{fmtNum(r.shortageWeight)} short
            </Typography>
          )}
        </Box>
      ),
    },
    {
      key: 'remainingWeight',
      label: 'Remaining (kg)',
      sortable: true,
      render: (r) => (
        <Typography variant="body2" fontWeight={700} sx={{ color: r.remainingWeight <= 0 ? 'text.secondary' : 'success.main' }}>
          {fmtNum(r.remainingWeight)}
        </Typography>
      ),
    },
    {
      key: 'utilizationPct',
      label: 'Utilization',
      sortable: true,
      render: (r) => <PctBar value={r.utilizationPct} thresholds={{ good: 90, warn: 50 }} width={100} />,
    },
    { key: 'orderCount', label: 'Orders', sortable: true, render: (r) => fmtNum(r.orderCount) },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <CoilStatusChip status={r.status} /> },
    {
      key: 'receivedAt',
      label: 'Received',
      sortable: true,
      render: (r) => (r.receivedAt ? dayjs(r.receivedAt).format('DD MMM YYYY') : '—'),
    },
    {
      key: 'location',
      label: 'Location',
      sortable: true,
      render: (r) =>
        canManage ? (
          // Clicking the row opens the trace dialog, so the picker keeps its clicks to itself.
          <Box onClick={(e) => e.stopPropagation()}>
            <TextField
              select
              size="small"
              variant="standard"
              value={r.locationId ?? ''}
              disabled={locationMutation.isPending && locationMutation.variables?.id === r.id}
              onChange={(e) =>
                locationMutation.mutate(
                  { id: r.id, locationId: e.target.value === '' ? null : Number(e.target.value) },
                  { onError: (err) => setExportError(err.response?.data?.message || 'Could not update the location') }
                )
              }
              SelectProps={{ displayEmpty: true }}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="">
                <em>Not set</em>
              </MenuItem>
              {(options?.locations || []).map((l) => (
                <MenuItem key={l.id} value={l.id}>
                  {l.label}
                </MenuItem>
              ))}
              {/* A coil still at a location that was since deactivated keeps showing it. */}
              {r.locationId && !(options?.locations || []).some((l) => l.id === r.locationId) && (
                <MenuItem value={r.locationId} disabled>
                  {r.location}
                </MenuItem>
              )}
            </TextField>
          </Box>
        ) : (
          r.location || '—'
        ),
    },
  ];

  return (
    <Box>
      <PageHeader
        icon={<TollOutlinedIcon />}
        title="Coil Consumption"
        subtitle="Raw material coil stock, consumption, utilization and FG traceability"
      />

      <Paper
        variant="outlined"
        sx={(t) => ({
          mb: 2.5,
          borderRadius: 3,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          boxShadow: `0 4px 14px ${alpha(t.palette.primary.main, 0.06)}`,
        })}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={(t) => ({
            px: 2,
            py: 1,
            borderBottom: `1px solid ${t.palette.divider}`,
            background: `linear-gradient(90deg, ${alpha(t.palette.primary.main, 0.06)}, ${alpha(t.palette.primary.main, 0.01)})`,
          })}
        >
          <FilterAltOutlinedIcon fontSize="small" color="primary" />
          <Typography variant="subtitle2" fontWeight={700}>
            Filters
          </Typography>
          {activeCount > 0 && (
            <Chip size="small" color="primary" label={`${activeCount} active`} sx={{ height: 20, fontSize: 11, fontWeight: 700 }} />
          )}
          <Button
            size="small"
            startIcon={<RestartAltIcon fontSize="small" />}
            onClick={resetFilters}
            disabled={!activeCount && preset === 'last30'}
            sx={{ textTransform: 'none', color: 'text.secondary' }}
          >
            Reset
          </Button>
          <Box sx={{ flex: 1 }} />
          <Button
            variant="outlined"
            size="small"
            startIcon={exporting === 'xlsx' ? <CircularProgress size={14} /> : <TableViewOutlinedIcon sx={{ color: 'success.main' }} />}
            onClick={() => doExport('xlsx')}
            disabled={!!exporting || !applied}
            sx={{ borderRadius: 999, px: 1.75, bgcolor: 'background.paper' }}
          >
            Excel
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={exporting === 'pdf' ? <CircularProgress size={14} /> : <PictureAsPdfOutlinedIcon sx={{ color: 'error.main' }} />}
            onClick={() => doExport('pdf')}
            disabled={!!exporting || !applied}
            sx={{ borderRadius: 999, px: 1.75, bgcolor: 'background.paper' }}
          >
            PDF
          </Button>
        </Stack>

        <Box
          sx={{
            p: 2,
            pt: 2.25,
            display: 'grid',
            columnGap: 1.5,
            rowGap: 2.25,
            alignItems: 'center',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(3, minmax(0, 1fr))',
              lg: 'repeat(5, minmax(0, 1fr))',
            },
            // Wide screens: everything on one row, View at the end.
            '@media (min-width: 1800px)': {
              gridTemplateColumns: `${allDates ? '' : 'repeat(2, minmax(0, 0.9fr)) '}repeat(6, minmax(0, 1fr)) auto`,
            },
            '& .MuiInputBase-root': { borderRadius: 2, bgcolor: 'background.paper' },
          }}
        >
          <TextField select fullWidth size="small" label="Date range" value={preset} onChange={(e) => applyPreset(e.target.value)}>
            {PRESETS.map((p) => (
              <MenuItem key={p.value} value={p.value}>
                {p.label}
              </MenuItem>
            ))}
            <MenuItem value="all">All dates</MenuItem>
            <MenuItem value="custom">Custom</MenuItem>
          </TextField>
          {!allDates && (
            <>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="From"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPreset('custom');
                }}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                fullWidth
                size="small"
                type="date"
                label="To"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPreset('custom');
                }}
                InputLabelProps={{ shrink: true }}
                error={rangeInvalid}
                helperText={rangeInvalid ? 'Before From' : undefined}
                FormHelperTextProps={{ sx: { position: 'absolute', bottom: -18, m: 0 } }}
              />
            </>
          )}
          <TextField
            fullWidth
            size="small"
            label="Coil No"
            placeholder="Any coil"
            value={coilNo}
            onChange={(e) => setCoilNo(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runView()}
            InputLabelProps={{ shrink: true }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: 'text.disabled' }} />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            fullWidth
            size="small"
            label="Grade"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            SelectProps={{ displayEmpty: true }}
            InputLabelProps={{ shrink: true }}
          >
            <MenuItem value="">All grades</MenuItem>
            {(options?.grades || []).map((g) => (
              <MenuItem key={g} value={g}>
                {g}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            fullWidth
            size="small"
            label="Production Order"
            placeholder="Any order"
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runView()}
            InputLabelProps={{ shrink: true }}
          />
          <MultiSelect
            label="Machine"
            allLabel="All machines"
            value={machineIds}
            onChange={setMachineIds}
            options={(options?.machines || []).map((m) => ({ value: m.id, label: m.machineCode }))}
          />
          <MultiSelect
            label="Shift"
            allLabel="All shifts"
            value={shiftIds}
            onChange={setShiftIds}
            options={(options?.shifts || []).map((s) => ({ value: s.id, label: s.shiftName }))}
          />
          <Button
            variant="contained"
            startIcon={<VisibilityOutlinedIcon />}
            onClick={runView}
            disabled={rangeInvalid}
            sx={(t) => ({
              height: 40,
              px: 3,
              justifySelf: 'start',
              borderRadius: 2,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              boxShadow: `0 4px 12px ${alpha(t.palette.primary.main, 0.3)}`,
              ...(isStale && { boxShadow: `0 0 0 3px ${alpha(t.palette.primary.main, 0.25)}` }),
            })}
          >
            View
          </Button>
        </Box>
      </Paper>

      {isStale && (
        <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
          Filters changed – click <b>View</b> to update the report.
        </Alert>
      )}

      {!applied ? (
        <Paper variant="outlined" sx={{ borderRadius: 3, py: 8, px: 3, textAlign: 'center' }}>
          <TollOutlinedIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
          <Typography variant="subtitle1" fontWeight={700}>
            Choose the filters, then click View
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Coils received or consumed in the date range are listed with their stock, consumption and utilization.
          </Typography>
        </Paper>
      ) : isError ? (
        <Alert severity="error">{error.response?.data?.message || 'Could not load the coil report'}</Alert>
      ) : isLoading || !data ? (
        <LinearProgress sx={{ borderRadius: 1 }} />
      ) : (
        <Stack spacing={2.5} sx={{ opacity: isFetching ? 0.7 : 1, transition: 'opacity .2s' }}>
          <ReportCard
            sx={{ height: { xs: 560, md: 'max(440px, calc(100vh - 370px))' } }}
            title="Coil-wise Consumption"
            subtitle={`${rows.length} coil${rows.length === 1 ? '' : 's'} · click a coil for FG traceability`}
            action={
              <TextField
                size="small"
                placeholder="Search coil, grade, status…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ width: 240 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
            }
            bodySx={{ p: 0, display: 'flex', flexDirection: 'column', '& > .MuiPaper-root': { border: 0, borderRadius: 0 } }}
          >
            <DataTable
              fillHeight
              columns={columns}
              rows={pageRows}
              meta={{ page, pageSize, total: rows.length }}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              sortBy={sort.by}
              sortDir={sort.dir}
              onSortChange={(key) => setSort((s) => ({ by: key, dir: s.by === key && s.dir === 'DESC' ? 'ASC' : 'DESC' }))}
              onRowClick={(r) => setTraceId(r.id)}
              emptyMessage="No coils match these filters"
            />
          </ReportCard>
        </Stack>
      )}

      <CoilTraceDialog coilId={traceId} onClose={() => setTraceId(null)} />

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
