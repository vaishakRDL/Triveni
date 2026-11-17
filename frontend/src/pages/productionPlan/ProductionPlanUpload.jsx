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
import Stepper from '@mui/material/Stepper';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import InputAdornment from '@mui/material/InputAdornment';
import DownloadIcon from '@mui/icons-material/Download';
import DescriptionIcon from '@mui/icons-material/Description';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import CloseIcon from '@mui/icons-material/Close';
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
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import IconButton from '@mui/material/IconButton';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import PageHeader from '../../components/common/PageHeader';
import ExcelUpload from '../../components/common/ExcelUpload';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import SectionTitle from '../../components/common/SectionTitle';
import { useUploadExcel, useFetchExternalPlan, useConfirmImport, useImportRows } from '../../hooks/useProductionPlans';
import { useShiftSummary } from '../../hooks/useMachinePlanning';
import * as productionPlanApi from '../../api/productionPlan.api';

const STEPS = ['Fetch Plan', 'Review & Validate', 'Schedule Plan'];

// How far down the sidebar sticks while scrolling - clears the fixed app header (see layout
// shell) plus a little breathing room, so it doesn't start out pinned flush under it.
const SIDEBAR_STICKY_TOP = 88;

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
  { key: 'operatorName', label: 'Operator', render: (r) => r.operatorName || '—' },
  { key: 'priority', label: 'Priority' },
  { key: 'customerName', label: 'Customer' },
  { key: 'itemCode', label: 'Item' },
  { key: 'size', label: 'Size' },
  { key: 'quantity', label: 'Qty' },
  { key: 'lotNo', label: 'Lot No' },
  { key: 'division', label: 'Division' },
  { key: 'scheduleDate', label: 'Schedule Date' },
  { key: 'doDate', label: 'DO Date', render: (r) => r.doDate || '—' },
];

const INVALID_ROW_COLUMNS = [
  { key: 'row_no', label: 'Row No' },
  { key: 'raw_data', label: 'Sheet', render: (e) => e.raw_data?.sheetName || '—' },
  { key: 'column_name', label: 'Column' },
  { key: 'error_message', label: 'Error' },
];

const ALL_ROW_BASE_COLUMNS = [
  { key: 'rowNo', label: 'Row No' },
  { key: 'status', label: 'Status', render: (r) => <Chip size="small" label={r.status} color={r.status === 'Valid' ? 'success' : 'error'} variant="outlined" /> },
  { key: 'customerName', label: 'Customer', render: (r) => r.row?.customerName || '—' },
  { key: 'machineCode', label: 'Machine', render: (r) => r.row?.machineCode || '—' },
  { key: 'itemCode', label: 'Item', render: (r) => r.row?.itemCode || '—' },
  { key: 'size', label: 'Size', render: (r) => r.row?.size || '—' },
  { key: 'quantity', label: 'Qty', render: (r) => r.row?.quantity ?? '—' },
  { key: 'lotNo', label: 'Lot No', render: (r) => r.row?.lotNo || '—' },
];
const ALL_ROW_ERROR_COLUMN = { key: 'error', label: 'Error', render: (r) => r.messages?.join('; ') || '—' };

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
  const [fileMeta, setFileMeta] = useState(null);
  const [apiFetchParams, setApiFetchParams] = useState({ date: dayjs().format('YYYY-MM-DD') });
  const [apiFetchedFor, setApiFetchedFor] = useState(null);

  const applyDefaults = (fetched) => {
    // Pre-fill Schedule Date/Shift from the source's own data (the Excel file's first row, or the
    // date+shift the external API was asked for) instead of leaving today's date/no shift as the
    // default - still just a starting point, editable below before confirming.
    if (fetched.defaultScheduleDate) setOrderDate(fetched.defaultScheduleDate);
    if (fetched.defaultShiftId) setShiftId(String(fetched.defaultShiftId));
  };

  const resetRowsView = () => {
    setActiveView(null);
    setRowsPage(1);
  };

  const handleFileSelected = async (file) => {
    resetRowsView();
    uploadMutation.reset();
    setFileMeta({ name: file.name, size: file.size });
    const uploaded = await uploadMutation.mutateAsync({
      file,
      onUploadProgress: (evt) => setProgress(Math.round((evt.loaded * 100) / evt.total)),
    });
    applyDefaults(uploaded);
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
  const toggleView = (view) => {
    setRowsPage(1);
    setActiveView((current) => (current === view ? null : view));
  };

  const { data: rowsData, isLoading: rowsLoading, isFetching: rowsFetching } = useImportRows(result?.importId, {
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

  const handleConfirm = async () => {
    const order = await confirmMutation.mutateAsync({
      importId: result.importId,
      orderDate,
      shiftId: shiftId ? Number(shiftId) : null,
    });
    navigate(`/production-plans/${order.id}`);
  };

  const activeStep = !result ? 0 : result.validRows > 0 ? 2 : 1;
  const selectedShift = shiftOptions?.find((s) => String(s.shiftId) === String(shiftId));
  const selectedShiftName = selectedShift ? `${selectedShift.shiftName}${selectedShift.description ? ` (${selectedShift.description})` : ''}` : null;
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
            p: { xs: 2, sm: 3 },
            background: (theme) =>
              `linear-gradient(135deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.12 : 0.05)} 0%, transparent 55%)`,
          }}
        >
          <Stepper activeStep={activeStep} alternativeLabel>
            {STEPS.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </Paper>

        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3, alignItems: 'flex-start' }}>
          {/* Main column: pick a source, see the results */}
          <Stack spacing={3} sx={{ flex: '1 1 0%', minWidth: 0, width: '100%' }}>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <SectionTitle icon={<InputIcon fontSize="small" />} title="Choose Data Source" subtitle="Upload a workbook or pull today's plan straight from the API" />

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

              <Divider sx={{ mb: 3 }} />

              {source === 'file' ? (
                !fileMeta ? (
                  <ExcelUpload onFileSelected={handleFileSelected} uploading={uploadMutation.isPending} progress={progress} compact />
                ) : (
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Box
                      sx={{
                        width: 40,
                        height: 40,
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: 'success.main',
                        color: 'success.contrastText',
                        flexShrink: 0,
                      }}
                    >
                      <InsertDriveFileIcon fontSize="small" />
                    </Box>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700} noWrap>
                        {fileMeta.name}
                      </Typography>
                      <Typography variant="caption" color={uploadMutation.isError ? 'error.main' : 'success.main'}>
                        {uploadMutation.isPending
                          ? 'Uploading...'
                          : uploadMutation.isError
                            ? 'Upload failed'
                            : '✓ Uploaded successfully'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {formatBytes(fileMeta.size)} · Uploaded just now
                      </Typography>
                    </Box>
                    <Button size="small" variant="outlined" startIcon={<AutorenewIcon />} onClick={changeFile} disabled={uploadMutation.isPending}>
                      Change File
                    </Button>
                  </Stack>
                )
              ) : !apiFetchedFor ? (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="Date"
                    type="date"
                    size="small"
                    InputLabelProps={{ shrink: true }}
                    value={apiFetchParams.date}
                    onChange={(e) => setApiFetchParams((p) => ({ ...p, date: e.target.value }))}
                    sx={{ width: { xs: '100%', sm: 220 } }}
                  />
                  <Button
                    variant="contained"
                    startIcon={<CloudSyncIcon />}
                    onClick={handleFetchFromApi}
                    disabled={apiFetchMutation.isPending || !apiFetchParams.date}
                  >
                    {apiFetchMutation.isPending ? 'Fetching...' : 'Fetch Plan'}
                  </Button>
                </Stack>
              ) : (
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: 'success.main',
                      color: 'success.contrastText',
                      flexShrink: 0,
                    }}
                  >
                    <CloudSyncIcon fontSize="small" />
                  </Box>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>
                      {dayjs(apiFetchedFor.date).format('DD MMM YYYY')}
                    </Typography>
                    <Typography variant="caption" color={apiFetchMutation.isError ? 'error.main' : 'success.main'}>
                      {apiFetchMutation.isPending ? 'Fetching...' : apiFetchMutation.isError ? 'Fetch failed' : '✓ Fetched successfully'}
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" startIcon={<AutorenewIcon />} onClick={fetchAgain} disabled={apiFetchMutation.isPending}>
                    Fetch Again
                  </Button>
                </Stack>
              )}
            </Paper>

            {activeMutation.isError && (
              <Alert severity="error">{activeMutation.error.response?.data?.message || (source === 'file' ? 'Upload failed' : 'Fetch failed')}</Alert>
            )}

            {result && (
              <Paper variant="outlined" sx={{ p: 3 }}>
                <SectionTitle
                  icon={<AssignmentTurnedInIcon fontSize="small" />}
                  title="Validation Summary"
                  subtitle="Click a tile below to inspect its rows"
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

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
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
                </Stack>

                <Dialog
                  open={!!activeView}
                  onClose={() => setActiveView(null)}
                  maxWidth="lg"
                  fullWidth
                  // Stronger than the app-wide "modest" backdrop (theme.js) - this dialog is the
                  // whole point of the interaction (reviewing import rows), so the page behind it
                  // should read as clearly out-of-focus rather than just faintly tinted.
                  slotProps={{ backdrop: { sx: { backgroundColor: alpha('#0F172A', 0.75) } } }}
                  // This MUI version's Dialog has no paper slot (only Modal's root/backdrop are
                  // slots) - PaperProps is the only way to reach the Paper element directly. Capped
                  // below the viewport (not just MUI's default calc(100% - 64px)) so the dialog
                  // never grows tall enough to run under the fixed header or off the bottom of the
                  // screen - a long row list scrolls inside DialogContent below instead.
                  PaperProps={{ sx: { maxHeight: 'calc(100vh - 160px)', display: 'flex', flexDirection: 'column' } }}
                >
                  <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 3, py: 2.5, flexShrink: 0 }}>
                    <Box>
                      <Typography variant="h6" fontWeight={700} component="div">
                        {activeView === 'all' ? 'All Rows' : activeView === 'valid' ? 'Valid Rows' : 'Invalid Rows'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {activeView === 'all'
                          ? `${rowsTotal} row${rowsTotal === 1 ? '' : 's'}`
                          : activeView === 'valid'
                            ? `${rowsTotal} row${rowsTotal === 1 ? '' : 's'} ready to import`
                            : `${rowsTotal} issue${rowsTotal === 1 ? '' : 's'} to fix`}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      {activeView === 'invalid' && result.invalidRows > 0 && (
                        <Button size="small" startIcon={<DownloadIcon />} onClick={() => productionPlanApi.downloadImportErrors(result.importId)}>
                          Download Error Report
                        </Button>
                      )}
                      <IconButton size="small" onClick={() => setActiveView(null)}>
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </DialogTitle>
                  <DialogContent
                    dividers
                    sx={{
                      p: 3,
                      overflowY: 'auto',
                      bgcolor: (theme) => (theme.palette.mode === 'dark' ? alpha(theme.palette.common.white, 0.03) : 'grey.50'),
                    }}
                  >
                    {activeView && (
                      <Box sx={{ opacity: rowsFetching && !rowsLoading ? 0.6 : 1, transition: 'opacity 0.15s ease' }}>
                        <DataTable
                          columns={activeView === 'all' ? ALL_ROW_COLUMNS : activeView === 'valid' ? VALID_ROW_COLUMNS : INVALID_ROW_COLUMNS}
                          rows={rowsData?.rows}
                          loading={rowsLoading}
                          emptyMessage={activeView === 'all' ? 'No rows' : activeView === 'valid' ? 'No valid rows' : 'No errors'}
                          tableSx={ROW_TABLE_SX}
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
                </Dialog>
              </Paper>
            )}
          </Stack>

          {/* Sidebar: stays visible while scrolling through the results above, since scheduling
              and confirming is the one action this whole screen is building up to. */}
          <Box sx={{ width: { xs: '100%', md: 360 }, flexShrink: 0 }}>
            <Box sx={{ position: { md: 'sticky' }, top: { md: SIDEBAR_STICKY_TOP } }}>
              {canSchedule ? (
                <Paper variant="outlined" sx={{ p: 3 }}>
                  <SectionTitle icon={<PlaylistAddCheckIcon fontSize="small" />} title="Schedule & Confirm" />
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                    {source === 'api'
                      ? 'The API does not return a shift - select the Shift these rows belong to before importing.'
                      : 'Date and Shift are matched automatically from each row - set them below only as a fallback.'}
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
                      InputProps={{ startAdornment: <InputAdornment position="start"><CalendarMonthIcon fontSize="small" color="action" /></InputAdornment> }}
                    />
                    <TextField
                      select
                      label="Shift"
                      size="small"
                      fullWidth
                      value={shiftId}
                      onChange={(e) => setShiftId(e.target.value)}
                      InputProps={{ startAdornment: <InputAdornment position="start"><AccessTimeIcon fontSize="small" color="action" /></InputAdornment> }}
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
                  <Paper variant="outlined" sx={{ px: 2, py: 0.5, mb: 3, bgcolor: 'action.hover' }}>
                    <SummaryRow label="Rows to Import" value={result.validRows} />
                    <Divider />
                    <SummaryRow label="Schedule Date" value={dayjs(orderDate).format('DD MMM YYYY')} />
                    <Divider />
                    <SummaryRow label="Shift" value={selectedShiftName || 'None'} />
                    <Divider />
                    <SummaryRow label="Order No" value="Auto-generated" chip />
                  </Paper>

                  {confirmMutation.isError && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                      {confirmMutation.error.response?.data?.message || 'Import failed'}
                    </Alert>
                  )}

                  <Button
                    variant="contained"
                    size="large"
                    fullWidth
                    startIcon={<RocketLaunchIcon />}
                    disabled={!orderDate || (source === 'api' && !shiftId) || confirmMutation.isPending}
                    onClick={handleConfirm}
                    sx={{ py: 1.5 }}
                  >
                    {confirmMutation.isPending ? 'Importing...' : `Import & Schedule ${result.validRows} Row${result.validRows === 1 ? '' : 's'}`}
                  </Button>
                </Paper>
              ) : (
                <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>
                  <InfoOutlinedIcon sx={{ fontSize: 36, mb: 1, color: 'text.disabled' }} />
                  <Typography variant="subtitle2" fontWeight={700} color="text.primary" sx={{ mb: 0.5 }}>
                    Nothing to schedule yet
                  </Typography>
                  <Typography variant="body2">
                    {!result
                      ? 'Upload an Excel file or fetch a plan from the API to see scheduling options here.'
                      : 'This import has no valid rows to schedule - fix the errors above and try again.'}
                  </Typography>
                </Paper>
              )}
            </Box>
          </Box>
        </Box>
      </Stack>
    </Box>
  );
}
