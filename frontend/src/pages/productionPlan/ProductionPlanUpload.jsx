import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import { alpha } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import InputAdornment from '@mui/material/InputAdornment';
import DownloadIcon from '@mui/icons-material/Download';
import DescriptionIcon from '@mui/icons-material/Description';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import CloseIcon from '@mui/icons-material/Close';
import CheckIcon from '@mui/icons-material/Check';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CloudSyncIcon from '@mui/icons-material/CloudSync';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import InputIcon from '@mui/icons-material/Input';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import IconButton from '@mui/material/IconButton';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import Collapse from '@mui/material/Collapse';
import Fade from '@mui/material/Fade';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import PageHeader from '../../components/common/PageHeader';
import ExcelUpload from '../../components/common/ExcelUpload';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import SectionTitle from '../../components/common/SectionTitle';
import { useUploadExcel, useFetchExternalPlan, useConfirmImport, useImportRows } from '../../hooks/useProductionPlans';
import { useShiftSummary } from '../../hooks/useMachinePlanning';
import * as productionPlanApi from '../../api/productionPlan.api';
import { dimensionColumns } from '../../utils/dimensions';

/** Compact, clickable count card for the row-review modal's summary strip: tinted accent bar,
 * icon chip, the count, its share of all rows (with a thin bar) and a one-line caption. Smaller
 * than KpiCard so the strip stays short and the table keeps most of the modal's height. */
function ModalSummaryCard({ icon, color, label, value, total, caption, selected, onClick }) {
  const percent = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return (
    <Box
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onClick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick())}
      sx={(theme) => ({
        position: 'relative',
        overflow: 'hidden',
        minWidth: 0,
        p: { xs: 1.25, sm: 1.75 },
        pl: { xs: 1.75, sm: 2.25 },
        borderRadius: 2,
        border: '1px solid',
        borderColor: selected ? `${color}.main` : 'divider',
        bgcolor: selected ? alpha(theme.palette[color].main, theme.palette.mode === 'dark' ? 0.18 : 0.08) : 'background.paper',
        boxShadow: selected ? `0 0 0 1px ${theme.palette[color].main}` : 'none',
        cursor: 'pointer',
        outline: 'none',
        transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
        '&:hover': {
          borderColor: `${color}.main`,
          bgcolor: alpha(theme.palette[color].main, theme.palette.mode === 'dark' ? 0.14 : 0.05),
        },
        '&:focus-visible': {
          boxShadow: `0 0 0 3px ${alpha(theme.palette[color].main, 0.35)}`,
        },
        // Accent bar down the left edge - the card's colour at a glance.
        '&::before': {
          content: '""',
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: 4,
          bgcolor: `${color}.main`,
        },
      })}
    >
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box
          sx={{
            width: { xs: 30, sm: 38 },
            height: { xs: 30, sm: 38 },
            borderRadius: '10px',
            display: { xs: 'none', sm: 'flex' },
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            color: `${color}.main`,
            bgcolor: (theme) => alpha(theme.palette[color].main, 0.14),
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            fontWeight={600}
            sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}
            noWrap
          >
            {label}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="baseline">
            <Typography variant="h5" fontWeight={700} color={`${color}.main`} lineHeight={1.2}>
              {value}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: { xs: 'none', sm: 'inline' } }}>
              {caption}
            </Typography>
          </Stack>
        </Box>
        <Typography variant="body2" fontWeight={700} color={`${color}.main`} sx={{ display: { xs: 'none', md: 'block' } }}>
          {percent}%
        </Typography>
      </Stack>
      <Box
        sx={{
          mt: 1.25,
          height: 4,
          borderRadius: 2,
          bgcolor: (theme) => alpha(theme.palette[color].main, 0.15),
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            width: `${percent}%`,
            height: '100%',
            bgcolor: `${color}.main`,
            transition: 'width 0.3s ease',
          }}
        />
      </Box>
    </Box>
  );
}

const STEPS = [
  { label: 'Fetch Plan', caption: 'Excel workbook or external API' },
  { label: 'Review & Validate', caption: 'Check every row before import' },
  { label: 'Schedule Plan', caption: 'Pick rows, date & shift' },
];

/** Compact horizontal progress bar for the three steps - number badge (a tick once done), title,
 * caption, and a connector that fills in as steps complete. */
function StepProgress({ activeStep }) {
  return (
    <Stack direction="row" alignItems="center" spacing={{ xs: 1, sm: 2 }}>
      {STEPS.map((step, i) => {
        const done = i < activeStep;
        const current = i === activeStep;
        const tone = done ? 'success' : current ? 'primary' : null;
        return (
          <Stack
            key={step.label}
            direction="row"
            alignItems="center"
            spacing={{ xs: 1, sm: 2 }}
            sx={{ flex: i < STEPS.length - 1 ? 1 : '0 0 auto', minWidth: 0 }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
              <Box
                sx={(theme) => ({
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  fontSize: 14,
                  fontWeight: 700,
                  color: tone ? `${tone}.contrastText` : 'text.secondary',
                  bgcolor: tone ? `${tone}.main` : 'transparent',
                  border: tone ? 'none' : `2px solid ${theme.palette.divider}`,
                  boxShadow: current ? `0 0 0 4px ${alpha(theme.palette.primary.main, 0.18)}` : 'none',
                  transition: 'all 0.2s ease',
                })}
              >
                {done ? <CheckIcon sx={{ fontSize: 18 }} /> : i + 1}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" fontWeight={700} color={tone ? 'text.primary' : 'text.secondary'} noWrap>
                  {step.label}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: { xs: 'none', md: 'block' } }}>
                  {step.caption}
                </Typography>
              </Box>
            </Stack>
            {i < STEPS.length - 1 && (
              <Box
                sx={{
                  flex: 1,
                  height: 3,
                  minWidth: 16,
                  borderRadius: 2,
                  bgcolor: 'divider',
                  overflow: 'hidden',
                }}
              >
                <Box
                  sx={{
                    height: '100%',
                    width: done ? '100%' : current ? '35%' : 0,
                    bgcolor: done ? 'success.main' : 'primary.main',
                    transition: 'width 0.4s ease',
                  }}
                />
              </Box>
            )}
          </Stack>
        );
      })}
    </Stack>
  );
}

/** "Source loaded" tile - shared by the uploaded-file and fetched-from-API states. */
function LoadedSourceTile({ icon, title, status, failed, meta, actionLabel, onAction, actionDisabled }) {
  const tone = failed ? 'error' : 'success';
  return (
    <Box
      sx={(theme) => ({
        p: 2,
        borderRadius: 2,
        border: '1px solid',
        borderColor: alpha(theme.palette[tone].main, 0.35),
        bgcolor: alpha(theme.palette[tone].main, theme.palette.mode === 'dark' ? 0.12 : 0.05),
      })}
    >
      <Stack direction="row" spacing={1.75} alignItems="center">
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: `${tone}.main`,
            color: `${tone}.contrastText`,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={700} noWrap>
            {title}
          </Typography>
          <Typography variant="caption" color={`${tone}.main`} fontWeight={600} sx={{ display: 'block' }}>
            {status}
          </Typography>
          {meta && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {meta}
            </Typography>
          )}
        </Box>
        <Button
          size="small"
          variant="outlined"
          startIcon={<AutorenewIcon />}
          onClick={onAction}
          disabled={actionDisabled}
          sx={{ flexShrink: 0 }}
        >
          {actionLabel}
        </Button>
      </Stack>
    </Box>
  );
}

// Roomier than DataTable's default dense cell padding - this table is the whole point of the
// modal it's shown in, not a compact list squeezed under other page content, so it gets more
// breathing room between columns and rows.
const ROW_TABLE_SX = {
  '& .MuiTableCell-root': { px: 2.5, py: 1.5 },
  '& .MuiTableHead-root .MuiTableCell-root': { py: 1.75 },
};

// Column definitions are static - defined once at module level rather than rebuilt every render.
const VALID_ROW_COLUMNS = [
  { key: 'sourceRowNo', label: 'Row No' },
  { key: 'machineCode', label: 'Machine' },
  {
    key: 'operatorName',
    label: 'Operator',
    render: (r) => r.operatorName || '—',
  },
  { key: 'priority', label: 'Priority' },
  { key: 'customerName', label: 'Customer' },
  { key: 'itemCode', label: 'Item' },
  ...dimensionColumns(),
  { key: 'quantity', label: 'Qty' },
  { key: 'lotNo', label: 'Lot No' },
  { key: 'division', label: 'Division' },
  { key: 'scheduleDate', label: 'Schedule Date' },
  { key: 'doDate', label: 'DO Date', render: (r) => r.doDate || '—' },
];

const INVALID_ROW_COLUMNS = [
  { key: 'row_no', label: 'Row No' },
  {
    key: 'raw_data',
    label: 'Sheet',
    render: (e) => e.raw_data?.sheetName || '—',
  },
  { key: 'column_name', label: 'Column' },
  { key: 'error_message', label: 'Error' },
];

const ALL_ROW_BASE_COLUMNS = [
  { key: 'rowNo', label: 'Row No' },
  {
    key: 'status',
    label: 'Status',
    render: (r) => <Chip size="small" label={r.status} color={r.status === 'Valid' ? 'success' : 'error'} variant="outlined" />,
  },
  {
    key: 'customerName',
    label: 'Customer',
    render: (r) => r.row?.customerName || '—',
  },
  {
    key: 'machineCode',
    label: 'Machine',
    render: (r) => r.row?.machineCode || '—',
  },
  { key: 'itemCode', label: 'Item', render: (r) => r.row?.itemCode || '—' },
  ...dimensionColumns((r) => r.row),
  { key: 'quantity', label: 'Qty', render: (r) => r.row?.quantity ?? '—' },
  { key: 'lotNo', label: 'Lot No', render: (r) => r.row?.lotNo || '—' },
];
const ALL_ROW_ERROR_COLUMN = {
  key: 'error',
  label: 'Error',
  render: (r) => r.messages?.join('; ') || '—',
};

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  const kb = bytes / 1024;
  return kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function SummaryRow({ label, value, chip }) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.75 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      {chip ? (
        <Chip label={value} size="small" color="success" variant="outlined" />
      ) : (
        <Typography variant="body2" fontWeight={600}>
          {value}
        </Typography>
      )}
    </Stack>
  );
}

// Replaces a plain ToggleButtonGroup with two clickable tiles - same role (pick 'file' vs 'api'),
// but carries a description and reads as a real choice instead of a skinny segmented control.
function SourceOptionCard({ active, icon, title, description, onClick }) {
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{
        flex: 1,
        p: 2.25,
        cursor: 'pointer',
        borderColor: active ? 'primary.main' : 'divider',
        borderWidth: active ? 2 : 1,
        bgcolor: (theme) => (active ? alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.18 : 0.06) : 'transparent'),
        transition: 'border-color 0.15s ease, background-color 0.15s ease',
        '&:hover': {
          borderColor: 'primary.main',
          bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.14 : 0.045),
        },
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: active ? 'primary.main' : 'action.selected',
            color: active ? 'primary.contrastText' : 'text.secondary',
            flexShrink: 0,
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" fontWeight={700} noWrap>
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {description}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}

export default function ProductionPlanUpload() {
  const navigate = useNavigate();
  const uploadMutation = useUploadExcel();
  const apiFetchMutation = useFetchExternalPlan();
  const confirmMutation = useConfirmImport();
  const { data: shiftOptions } = useShiftSummary();
  const [source, setSource] = useState('file'); // 'file' | 'api' - which Step 1 is active
  const [progress, setProgress] = useState(null);
  const [activeView, setActiveView] = useState(null); // null | 'all' | 'valid' | 'invalid' - which KPI card is open
  // The dialog's rows are paged server-side (an API import can be thousands of rows) - only the
  // current page is ever fetched or rendered.
  const [rowsPage, setRowsPage] = useState(1);
  const [rowsPageSize, setRowsPageSize] = useState(50);
  const [orderDate, setOrderDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [shiftId, setShiftId] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false); // Schedule & Confirm modal, opened from Valid Rows
  const [fileMeta, setFileMeta] = useState(null);
  const [apiFetchParams, setApiFetchParams] = useState({
    date: dayjs().format('YYYY-MM-DD'),
  });
  const [apiFetchedFor, setApiFetchedFor] = useState(null);
  // Which valid rows get imported. Rows are paged server-side, so the selection is kept as a base
  // mode plus the indexes toggled away from it: 'all' + toggled = rows unticked, 'none' + toggled
  // = rows ticked. Select-all over thousands of rows stays O(1); confirm sends just the toggles.
  const [selection, setSelection] = useState({
    mode: 'all',
    toggled: new Set(),
  });

  const applyDefaults = (fetched, { prefillDate = true } = {}) => {
    // Pre-fill Shift (and, for API fetches, the Schedule Date) from the source's own data -
    // still just a starting point, editable below before confirming. Excel imports never take the
    // date from the sheet: the Schedule Date selected on this screen applies to every row.
    if (prefillDate && fetched.defaultScheduleDate) setOrderDate(fetched.defaultScheduleDate);
    if (fetched.defaultShiftId) setShiftId(String(fetched.defaultShiftId));
  };

  const resetRowsView = () => {
    setActiveView(null);
    setScheduleOpen(false);
    setRowsPage(1);
    setSelection({ mode: 'all', toggled: new Set() });
  };

  const handleFileSelected = async (file) => {
    resetRowsView();
    uploadMutation.reset();
    setFileMeta({ name: file.name, size: file.size });
    const uploaded = await uploadMutation.mutateAsync({
      file,
      onUploadProgress: (evt) => setProgress(Math.round((evt.loaded * 100) / evt.total)),
    });
    applyDefaults(uploaded, { prefillDate: false });
  };

  const changeFile = () => {
    setFileMeta(null);
    uploadMutation.reset();
    resetRowsView();
    setOrderDate(dayjs().format('YYYY-MM-DD'));
    setShiftId('');
  };

  const handleFetchFromApi = async () => {
    resetRowsView();
    apiFetchMutation.reset();
    const fetched = await apiFetchMutation.mutateAsync(apiFetchParams);
    setApiFetchedFor({ ...apiFetchParams });
    applyDefaults(fetched);
  };

  const fetchAgain = () => {
    apiFetchMutation.reset();
    setApiFetchedFor(null);
    resetRowsView();
    setOrderDate(dayjs().format('YYYY-MM-DD'));
    setShiftId('');
  };

  const changeSource = (next) => {
    if (!next || next === source) return;
    setSource(next);
    resetRowsView();
    setOrderDate(dayjs().format('YYYY-MM-DD'));
    setShiftId('');
    setFileMeta(null);
    uploadMutation.reset();
    setApiFetchedFor(null);
    apiFetchMutation.reset();
  };

  const activeMutation = source === 'file' ? uploadMutation : apiFetchMutation;
  const result = activeMutation.data;

  // Clicking a KPI card a second time closes it; clicking a different one swaps the view (back to
  // page 1). Each page is fetched on demand and cached per import/view/page by react-query.
  // Switch the open modal to another list (summary cards inside the modal) - never closes it.
  const showView = (view) => {
    setRowsPage(1);
    setScheduleOpen(false);
    setActiveView(view);
  };

  const closeRowsModal = () => {
    setScheduleOpen(false);
    setActiveView(null);
  };

  const toggleView = (view) => {
    setRowsPage(1);
    setScheduleOpen(false);
    setActiveView((current) => (current === view ? null : view));
  };

  const {
    data: rowsData,
    isLoading: rowsLoading,
    isFetching: rowsFetching,
  } = useImportRows(result?.importId, {
    view: activeView,
    page: rowsPage,
    pageSize: rowsPageSize,
  });
  const rowsTotal = rowsData?.meta?.total ?? 0;

  const ALL_ROW_COLUMNS = [
    ...ALL_ROW_BASE_COLUMNS,
    // Only shown when the import actually has invalid rows - with Machine broken out as its own
    // column, this is purely for the error message, so a clean import doesn't need it.
    ...(rowsData?.hasErrors ? [ALL_ROW_ERROR_COLUMN] : []),
  ];

  // Excel imports save every row with the Schedule Date selected on this screen (see
  // confirmImport in poExcelImport.service.js), so the preview shows that date, not the sheet's.
  const isRowSelected = (rowIndex) => (selection.mode === 'all') !== selection.toggled.has(rowIndex);
  const toggleRows = (rowIndexes, select) =>
    setSelection((s) => {
      const toggled = new Set(s.toggled);
      for (const i of rowIndexes) {
        // A row is "toggled" exactly when its state differs from the base mode.
        if (select === (s.mode === 'all')) toggled.delete(i);
        else toggled.add(i);
      }
      return { ...s, toggled };
    });
  const totalValidRows = result?.validRows ?? 0;
  const selectedCount = selection.mode === 'all' ? totalValidRows - selection.toggled.size : selection.toggled.size;
  const pageRowIndexes = activeView === 'valid' ? (rowsData?.rows || []).map((r) => r.rowIndex) : [];
  const pageSelectedCount = pageRowIndexes.filter(isRowSelected).length;

  const selectColumn = {
    key: 'select',
    label: (
      <Checkbox
        size="small"
        sx={{ p: 0.5 }}
        checked={pageRowIndexes.length > 0 && pageSelectedCount === pageRowIndexes.length}
        indeterminate={pageSelectedCount > 0 && pageSelectedCount < pageRowIndexes.length}
        onChange={(e) => toggleRows(pageRowIndexes, e.target.checked)}
        inputProps={{ 'aria-label': 'Select all rows on this page' }}
      />
    ),
    render: (r) => (
      <Checkbox
        size="small"
        sx={{ p: 0.5 }}
        checked={isRowSelected(r.rowIndex)}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => toggleRows([r.rowIndex], e.target.checked)}
        inputProps={{ 'aria-label': `Select row ${r.sourceRowNo}` }}
      />
    ),
  };

  const validRowColumns = [
    selectColumn,
    ...(source === 'file'
      ? VALID_ROW_COLUMNS.map((c) => (c.key === 'scheduleDate' ? { ...c, render: () => orderDate || '—' } : c))
      : VALID_ROW_COLUMNS),
  ];

  const handleConfirm = async () => {
    const order = await confirmMutation.mutateAsync({
      importId: result.importId,
      orderDate,
      shiftId: shiftId ? Number(shiftId) : null,
      // Nothing unticked -> omit, which imports every valid row.
      selection:
        selection.mode === 'all' && selection.toggled.size === 0
          ? undefined
          : {
              mode: selection.mode === 'all' ? 'except' : 'only',
              rowIndexes: [...selection.toggled],
            },
    });
    navigate(`/production-plans/${order.id}`);
  };

  const activeStep = !result ? 0 : result.validRows > 0 ? 2 : 1;

  // Loaded-source tiles - shown inside Choose Data Source while it's open, and as the compact
  // source strip above the Validation Summary once that card has collapsed.
  const fileTile = fileMeta ? (
    <LoadedSourceTile
      icon={<InsertDriveFileIcon />}
      title={fileMeta.name}
      status={uploadMutation.isPending ? 'Uploading...' : uploadMutation.isError ? 'Upload failed' : '✓ Uploaded successfully'}
      failed={uploadMutation.isError}
      meta={`${formatBytes(fileMeta.size)} · Uploaded just now`}
      actionLabel="Change File"
      onAction={changeFile}
      actionDisabled={uploadMutation.isPending}
    />
  ) : null;
  const apiTile = apiFetchedFor ? (
    <LoadedSourceTile
      icon={<CloudSyncIcon />}
      title={`Plan for ${dayjs(apiFetchedFor.date).format('DD MMM YYYY')}`}
      status={apiFetchMutation.isPending ? 'Fetching...' : apiFetchMutation.isError ? 'Fetch failed' : '✓ Fetched successfully'}
      failed={apiFetchMutation.isError}
      meta="From the external Production Plan API"
      actionLabel="Fetch Again"
      onAction={fetchAgain}
      actionDisabled={apiFetchMutation.isPending}
    />
  ) : null;
  const selectedShift = shiftOptions?.find((s) => String(s.shiftId) === String(shiftId));
  const selectedShiftName = selectedShift
    ? `${selectedShift.shiftName}${selectedShift.description ? ` (${selectedShift.description})` : ''}`
    : null;
  const canSchedule = result && result.validRows > 0;

  return (
    <Box>
      <PageHeader
        title="Upload Production Order"
        subtitle="Import a production plan from an Excel file or an external API"
        onBack={() => navigate('/production-plans')}
        actions={
          source === 'file' && (
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => productionPlanApi.downloadTemplate()}>
              Download Template
            </Button>
          )
        }
      />

      <Stack spacing={3}>
        <Paper
          variant="outlined"
          sx={{
            px: { xs: 2, sm: 3 },
            py: { xs: 2, sm: 2.5 },
            background: (theme) =>
              `linear-gradient(120deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.14 : 0.06)} 0%, transparent 60%)`,
          }}
        >
          <StepProgress activeStep={activeStep} />
        </Paper>

        {/* One column, one step at a time: Choose Data Source collapses away once the plan has been
            fetched / uploaded and validated, and the Validation Summary takes its place. */}
        <Box>
          <Collapse in={!result} timeout={350} unmountOnExit>
            <Paper variant="outlined" sx={{ p: 3, display: 'flex', flexDirection: 'column' }}>
              <SectionTitle
                icon={<InputIcon fontSize="small" />}
                title="Choose Data Source"
                subtitle="Upload a workbook or pull today's plan straight from the API"
              />

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
                <SourceOptionCard
                  active={source === 'file'}
                  icon={<UploadFileIcon fontSize="small" />}
                  title="Import from Excel"
                  description="Upload a process-plan workbook (.xlsx)"
                  onClick={() => changeSource('file')}
                />
                <SourceOptionCard
                  active={source === 'api'}
                  icon={<CloudSyncIcon fontSize="small" />}
                  title="Import from API"
                  description="Fetch a day's plan from the external system"
                  onClick={() => changeSource('api')}
                />
              </Stack>

              <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1, mb: 1.5 }}>
                {source === 'file' ? 'Workbook' : 'Plan date'}
              </Typography>

              {source === 'file' ? (
                !fileMeta ? (
                  <ExcelUpload onFileSelected={handleFileSelected} uploading={uploadMutation.isPending} progress={progress} compact />
                ) : (
                  fileTile
                )
              ) : !apiFetchedFor ? (
                <Box
                  sx={(theme) => ({
                    p: 2,
                    borderRadius: 2,
                    border: `1px dashed ${alpha(theme.palette.primary.main, 0.4)}`,
                    bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.03),
                  })}
                >
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
                    <TextField
                      label="Date"
                      type="date"
                      size="small"
                      InputLabelProps={{ shrink: true }}
                      value={apiFetchParams.date}
                      onChange={(e) => setApiFetchParams((p) => ({ ...p, date: e.target.value }))}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <CalendarMonthIcon fontSize="small" color="action" />
                          </InputAdornment>
                        ),
                      }}
                      sx={{ flex: 1, minWidth: 0, bgcolor: 'background.paper' }}
                    />
                    <Button
                      variant="contained"
                      startIcon={<CloudSyncIcon />}
                      onClick={handleFetchFromApi}
                      disabled={apiFetchMutation.isPending || !apiFetchParams.date}
                      sx={{ flexShrink: 0 }}
                    >
                      {apiFetchMutation.isPending ? 'Fetching...' : 'Fetch Plan'}
                    </Button>
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>
                    Pulls every order line the external system has scheduled for this date.
                  </Typography>
                </Box>
              ) : (
                apiTile
              )}

              {activeMutation.isError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {activeMutation.error.response?.data?.message || (source === 'file' ? 'Upload failed' : 'Fetch failed')}
                </Alert>
              )}
            </Paper>
          </Collapse>

          {result && (
            <Fade in timeout={450}>
              <Box>
                {/* Compact source strip - what was loaded, with Change File / Fetch Again to go back. */}
                <Box sx={{ mb: 3 }}>{source === 'file' ? fileTile : apiTile}</Box>
                <Paper variant="outlined" sx={{ p: 3 }}>
                  <SectionTitle
                    icon={<AssignmentTurnedInIcon fontSize="small" />}
                    title="Validation Summary"
                    subtitle="Click a tile to inspect its rows"
                  />

                  {result.invalidRows === 0 ? (
                    <Alert icon={<CheckCircleIcon fontSize="inherit" />} severity="success" sx={{ mb: 3 }}>
                      {result.validRows} row{result.validRows === 1 ? '' : 's'} ready for scheduling.
                    </Alert>
                  ) : (
                    <Alert severity="warning" sx={{ mb: 3 }}>
                      {result.invalidRows} row{result.invalidRows === 1 ? '' : 's'} need attention
                      {result.validRows > 0 ? ` - the other ${result.validRows} can still be imported.` : '.'}
                    </Alert>
                  )}

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr)',
                        sm: 'repeat(3, minmax(0, 1fr))',
                      },
                      gap: 2,
                    }}
                  >
                    <KpiCard
                      icon={<DescriptionIcon fontSize="small" />}
                      color="info"
                      label="Total Rows"
                      value={result.totalRows}
                      caption="All rows in the file"
                      onClick={() => toggleView('all')}
                      selected={activeView === 'all'}
                    />
                    <KpiCard
                      icon={<CheckCircleIcon fontSize="small" />}
                      color="success"
                      label="Valid Rows"
                      value={result.validRows}
                      caption="Ready to import"
                      onClick={() => toggleView('valid')}
                      selected={activeView === 'valid'}
                    />
                    <KpiCard
                      icon={<ErrorOutlineIcon fontSize="small" />}
                      color="error"
                      label="Invalid Rows"
                      value={result.invalidRows}
                      caption="Errors found"
                      onClick={() => toggleView('invalid')}
                      selected={activeView === 'invalid'}
                    />
                  </Box>

                  {/* Valid vs invalid share of the source rows */}
                  {result.totalRows > 0 && (
                    <Box sx={{ mt: 2.5 }}>
                      <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.75 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          Row quality
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {Math.round((Math.min(result.validRows, result.totalRows) / result.totalRows) * 100)}% valid
                        </Typography>
                      </Stack>
                      <Box
                        sx={{
                          display: 'flex',
                          height: 8,
                          borderRadius: 4,
                          overflow: 'hidden',
                          bgcolor: 'divider',
                        }}
                      >
                        <Box
                          sx={{
                            width: `${(Math.min(result.validRows, result.totalRows) / result.totalRows) * 100}%`,
                            bgcolor: 'success.main',
                            transition: 'width 0.4s ease',
                          }}
                        />
                        <Box
                          sx={{
                            flex: 1,
                            bgcolor: result.invalidRows ? 'error.main' : 'transparent',
                            opacity: 0.85,
                          }}
                        />
                      </Box>
                    </Box>
                  )}

                  <Divider sx={{ my: 3 }} />

                  {/* The next step - scheduling happens inside the Valid Rows modal. */}
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {result.validRows ? 'Ready to schedule' : 'Nothing to schedule'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {result.validRows
                          ? 'Select the rows to import, then set the Schedule Date and Shift.'
                          : 'Fix the errors in the source, then upload / fetch again.'}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
                      {result.invalidRows > 0 && (
                        <Button
                          variant="outlined"
                          color="error"
                          startIcon={<DownloadIcon />}
                          onClick={() => productionPlanApi.downloadImportErrors(result.importId)}
                        >
                          Error Report
                        </Button>
                      )}
                      <Button
                        variant="contained"
                        size="large"
                        endIcon={<ArrowForwardIcon />}
                        disabled={!result.validRows}
                        onClick={() => showView('valid')}
                      >
                        Review &amp; Schedule
                      </Button>
                    </Stack>
                  </Stack>

                  <Dialog
                    open={!!activeView}
                    onClose={closeRowsModal}
                    maxWidth="lg"
                    fullWidth
                    // Stronger than the app-wide "modest" backdrop (theme.js) - this dialog is the
                    // whole point of the interaction (reviewing import rows), so the page behind it
                    // should read as clearly out-of-focus rather than just faintly tinted.
                    slotProps={{
                      backdrop: { sx: { backgroundColor: alpha('#0F172A', 0.75) } },
                    }}
                    // This MUI version's Dialog has no paper slot (only Modal's root/backdrop are
                    // slots) - PaperProps is the only way to reach the Paper element directly. Capped
                    // below the viewport (not just MUI's default calc(100% - 64px)) so the dialog
                    // never grows tall enough to run under the fixed header or off the bottom of the
                    // screen - a long row list scrolls inside DialogContent below instead.
                    PaperProps={{
                      sx: {
                        maxHeight: 'calc(100vh - 160px)',
                        display: 'flex',
                        flexDirection: 'column',
                      },
                    }}
                  >
                    <DialogTitle
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        px: 3,
                        py: 2.5,
                        flexShrink: 0,
                      }}
                    >
                      <Box>
                        <Typography variant="h6" fontWeight={700} component="div">
                          {activeView === 'all' ? 'All Rows' : activeView === 'valid' ? 'Valid Rows' : 'Invalid Rows'}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {activeView === 'all'
                            ? `${rowsTotal} row${rowsTotal === 1 ? '' : 's'}`
                            : activeView === 'valid'
                              ? `${selectedCount} of ${rowsTotal} row${rowsTotal === 1 ? '' : 's'} selected to import`
                              : `${rowsTotal} issue${rowsTotal === 1 ? '' : 's'} to fix`}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        {activeView === 'valid' && (
                          <>
                            <Button
                              size="small"
                              disabled={selectedCount === totalValidRows}
                              onClick={() => setSelection({ mode: 'all', toggled: new Set() })}
                            >
                              Select all {totalValidRows}
                            </Button>
                            <Button
                              size="small"
                              color="inherit"
                              disabled={selectedCount === 0}
                              onClick={() => setSelection({ mode: 'none', toggled: new Set() })}
                            >
                              Clear selection
                            </Button>
                          </>
                        )}
                        {activeView === 'invalid' && result.invalidRows > 0 && (
                          <Button
                            size="small"
                            startIcon={<DownloadIcon />}
                            onClick={() => productionPlanApi.downloadImportErrors(result.importId)}
                          >
                            Download Error Report
                          </Button>
                        )}
                        <IconButton size="small" onClick={closeRowsModal}>
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    </DialogTitle>
                    {/* Summary strip - sits between the header and the scrolling table (flexShrink 0),
                      so it never scrolls under the header or pushes the pagination footer off. */}
                    <Box
                      sx={{
                        flexShrink: 0,
                        px: 3,
                        pb: 2,
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: { xs: 1, sm: 2 },
                      }}
                    >
                      <ModalSummaryCard
                        icon={<DescriptionIcon fontSize="small" />}
                        color="info"
                        label="Total Rows"
                        value={result.totalRows}
                        total={result.totalRows}
                        caption="in the source"
                        selected={activeView === 'all'}
                        onClick={() => showView('all')}
                      />
                      <ModalSummaryCard
                        icon={<CheckCircleIcon fontSize="small" />}
                        color="success"
                        label="Valid Rows"
                        value={result.validRows}
                        total={result.totalRows}
                        caption={activeView === 'valid' ? `${selectedCount} selected` : 'ready to import'}
                        selected={activeView === 'valid'}
                        onClick={() => showView('valid')}
                      />
                      <ModalSummaryCard
                        icon={<ErrorOutlineIcon fontSize="small" />}
                        color="error"
                        label="Invalid Rows"
                        value={result.invalidRows}
                        total={result.totalRows}
                        caption={result.invalidRows ? 'need fixing' : 'no errors'}
                        selected={activeView === 'invalid'}
                        onClick={() => showView('invalid')}
                      />
                    </Box>
                    <DialogContent
                      dividers
                      sx={{
                        p: 3,
                        overflowY: 'auto',
                        bgcolor: (theme) => (theme.palette.mode === 'dark' ? alpha(theme.palette.common.white, 0.03) : 'grey.50'),
                      }}
                    >
                      {activeView && (
                        <Box
                          sx={{
                            opacity: rowsFetching && !rowsLoading ? 0.6 : 1,
                            transition: 'opacity 0.15s ease',
                          }}
                        >
                          <DataTable
                            columns={
                              activeView === 'all' ? ALL_ROW_COLUMNS : activeView === 'valid' ? validRowColumns : INVALID_ROW_COLUMNS
                            }
                            rows={rowsData?.rows}
                            loading={rowsLoading}
                            emptyMessage={activeView === 'all' ? 'No rows' : activeView === 'valid' ? 'No valid rows' : 'No errors'}
                            tableSx={ROW_TABLE_SX}
                            // Clicking anywhere on a valid row toggles it, not just the checkbox.
                            onRowClick={activeView === 'valid' ? (r) => toggleRows([r.rowIndex], !isRowSelected(r.rowIndex)) : undefined}
                            meta={rowsData?.meta}
                            onPageChange={setRowsPage}
                            onPageSizeChange={(size) => {
                              setRowsPageSize(size);
                              setRowsPage(1);
                            }}
                          />
                        </Box>
                      )}
                    </DialogContent>
                    {/* Valid Rows only: the selection made above feeds straight into Schedule & Confirm.
                      Fixed footer (flexShrink 0) - the table scrolls, this bar never does. */}
                    {activeView === 'valid' && (
                      <DialogActions
                        sx={{
                          flexShrink: 0,
                          px: 3,
                          py: 2,
                          gap: 2,
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          borderTop: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Chip
                            size="small"
                            color={selectedCount ? 'success' : 'default'}
                            label={`${selectedCount} of ${totalValidRows} selected`}
                          />
                          <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                            {selectedCount ? 'Only the selected rows will be imported.' : 'Tick at least one row to continue.'}
                          </Typography>
                        </Stack>
                        <Stack direction="row" spacing={1}>
                          <Button color="inherit" onClick={closeRowsModal}>
                            Close
                          </Button>
                          <Button
                            variant="contained"
                            startIcon={<PlaylistAddCheckIcon />}
                            disabled={selectedCount === 0}
                            onClick={() => {
                              confirmMutation.reset();
                              setScheduleOpen(true);
                            }}
                          >
                            Schedule &amp; Confirm ({selectedCount})
                          </Button>
                        </Stack>
                      </DialogActions>
                    )}
                  </Dialog>

                  {/* Schedule & Confirm - opened from the Valid Rows modal, stacked on top of it, and
                    imports exactly the rows selected there (handleConfirm sends that selection). */}
                  <Dialog
                    open={scheduleOpen && activeView === 'valid'}
                    onClose={() => !confirmMutation.isPending && setScheduleOpen(false)}
                    maxWidth="xs"
                    fullWidth
                    PaperProps={{
                      sx: {
                        maxHeight: 'calc(100vh - 160px)',
                        display: 'flex',
                        flexDirection: 'column',
                      },
                    }}
                  >
                    <DialogTitle
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        px: 3,
                        py: 2,
                        flexShrink: 0,
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <PlaylistAddCheckIcon color="primary" />
                        <Typography variant="h6" fontWeight={700} component="div">
                          Schedule &amp; Confirm
                        </Typography>
                      </Stack>
                      <IconButton size="small" disabled={confirmMutation.isPending} onClick={() => setScheduleOpen(false)}>
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </DialogTitle>
                    <DialogContent dividers sx={{ px: 3, py: 2.5, overflowY: 'auto' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                        {source === 'api'
                          ? 'The Schedule Date below applies to every selected row. The API does not return a shift - select the Shift these rows belong to.'
                          : 'The Schedule Date below applies to every selected row. Shift is matched from each row - set it below only as a fallback.'}
                      </Typography>

                      <Stack spacing={2} sx={{ mb: 3 }}>
                        <TextField
                          label="Schedule Date"
                          type="date"
                          size="small"
                          fullWidth
                          InputLabelProps={{ shrink: true }}
                          value={orderDate}
                          onChange={(e) => setOrderDate(e.target.value)}
                          InputProps={{
                            startAdornment: (
                              <InputAdornment position="start">
                                <CalendarMonthIcon fontSize="small" color="action" />
                              </InputAdornment>
                            ),
                          }}
                        />
                        <TextField
                          select
                          label="Shift"
                          size="small"
                          fullWidth
                          required={source === 'api'}
                          value={shiftId}
                          onChange={(e) => setShiftId(e.target.value)}
                          InputProps={{
                            startAdornment: (
                              <InputAdornment position="start">
                                <AccessTimeIcon fontSize="small" color="action" />
                              </InputAdornment>
                            ),
                          }}
                        >
                          <MenuItem value="">
                            <em>None - leave unmatched rows unscheduled</em>
                          </MenuItem>
                          {shiftOptions?.map((s) => (
                            <MenuItem key={s.shiftId} value={s.shiftId}>
                              {s.shiftName}
                              {s.description ? ` (${s.description})` : ''}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Stack>

                      <Typography variant="subtitle2" fontWeight={700} color="text.secondary" sx={{ mb: 0.5 }}>
                        Import Summary
                      </Typography>
                      <Paper variant="outlined" sx={{ px: 2, py: 0.5, bgcolor: 'action.hover' }}>
                        <SummaryRow
                          label="Rows to Import"
                          value={selectedCount === totalValidRows ? `All ${totalValidRows}` : `${selectedCount} of ${totalValidRows}`}
                        />
                        <Divider />
                        <SummaryRow label="Schedule Date" value={orderDate ? dayjs(orderDate).format('DD MMM YYYY') : '—'} />
                        <Divider />
                        <SummaryRow label="Shift" value={selectedShiftName || 'None'} />
                        <Divider />
                        <SummaryRow label="Order No" value="Auto-generated" chip />
                      </Paper>

                      {confirmMutation.isError && (
                        <Alert severity="error" sx={{ mt: 2 }}>
                          {confirmMutation.error.response?.data?.message || 'Import failed'}
                        </Alert>
                      )}
                    </DialogContent>
                    <DialogActions sx={{ flexShrink: 0, px: 3, py: 2, gap: 1 }}>
                      <Button color="inherit" disabled={confirmMutation.isPending} onClick={() => setScheduleOpen(false)}>
                        Back to rows
                      </Button>
                      <Button
                        variant="contained"
                        startIcon={<RocketLaunchIcon />}
                        disabled={!orderDate || (source === 'api' && !shiftId) || selectedCount === 0 || confirmMutation.isPending}
                        onClick={handleConfirm}
                      >
                        {confirmMutation.isPending
                          ? 'Importing...'
                          : `Import & Schedule ${selectedCount} Row${selectedCount === 1 ? '' : 's'}`}
                      </Button>
                    </DialogActions>
                  </Dialog>
                </Paper>
              </Box>
            </Fade>
          )}
        </Box>
      </Stack>
    </Box>
  );
}
