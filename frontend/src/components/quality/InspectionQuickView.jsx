import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import LinearProgress from '@mui/material/LinearProgress';
import Alert from '@mui/material/Alert';
import CloseIcon from '@mui/icons-material/Close';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import { alpha } from '@mui/material/styles';
import StatusBadge from '../common/StatusBadge';
import { useInspection } from '../../hooks/useQualityInspections';
import { QUALITY_STATUS_LABELS, STAGE_LABELS } from '../../constants';
import { formatDimensions } from '../../utils/dimensions';

const fmt = (v, digits = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: digits }));

function Field({ label, value, secondary }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: 600, fontSize: 10.5, lineHeight: 1.3 }}
      >
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={700} sx={{ wordBreak: 'break-word' }}>
        {value ?? '—'}
      </Typography>
      {secondary && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          {secondary}
        </Typography>
      )}
    </Box>
  );
}

function FieldGrid({ children, cols = 4 }) {
  return (
    <Box
      sx={(theme) => ({
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', md: `repeat(${cols}, minmax(0,1fr))` },
        gap: 1.75,
        p: 1.75,
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
      })}
    >
      {children}
    </Box>
  );
}

/** Read-only summary of one inspection report. */
function ReportBody({ inspectionId }) {
  const { data: r, isLoading, isError } = useInspection(inspectionId);
  if (isLoading) return <LinearProgress />;
  if (isError || !r) return <Alert severity="error">Could not load this inspection report.</Alert>;

  const params = r.parameterResults || [];
  const pass = params.filter((p) => p.result === 'PASS').length;
  const fail = params.filter((p) => p.result === 'FAIL').length;
  const decided = !['UNDER_INSPECTION', 'HOLD'].includes(r.status);

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <Typography variant="h6" fontWeight={800} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {r.inspection_no}
        </Typography>
        <Chip size="small" label={STAGE_LABELS[r.stage] || r.stage} color={r.stage === 'FPI' ? 'warning' : 'primary'} variant="outlined" />
        <StatusBadge status={QUALITY_STATUS_LABELS[r.status] || r.status} />
        {!!r.released_to_inventory && <Chip size="small" color="success" label="Released to inventory" />}
        <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto !important' }}>
          {dayjs(r.inspection_datetime).format('DD MMM YYYY, hh:mm A')} · {r.inspector_full_name || '—'}
        </Typography>
      </Stack>

      <FieldGrid>
        <Field label="Order No" value={r.order_no} />
        <Field label="Lot No" value={r.lot_no} />
        <Field label="Item + Size" value={r.item_code} secondary={formatDimensions(r) || null} />
        <Field label="Machine" value={r.machine_code} secondary={r.machine_name} />
        <Field label="Customer" value={r.customer_name} />
        <Field label="Coil No" value={r.coil_no} secondary={r.grade ? `Grade ${r.grade}` : null} />
        <Field label="Produced Sheets / Slits (Nos)" value={fmt(r.quantity_produced, 0)} />
        <Field label="Produced Weight (KG)" value={r.produced_weight != null ? fmt(r.produced_weight) : '—'} />
      </FieldGrid>

      <Box>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
          <Typography variant="subtitle2" fontWeight={700}>
            Inspection Parameters
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {params.length} checked
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Chip size="small" label={`${pass} Pass`} color="success" variant="outlined" sx={{ height: 22 }} />
          <Chip size="small" label={`${fail} Fail`} color={fail ? 'error' : 'default'} variant="outlined" sx={{ height: 22 }} />
        </Stack>
        {params.length ? (
          <Box sx={(theme) => ({ border: `1px solid ${theme.palette.divider}`, borderRadius: 2, maxHeight: 300, overflow: 'auto' })}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {['Parameter', 'Specification', 'Tolerance', 'UOM', 'Actual Value', 'Result', 'Remarks'].map((h) => (
                    <TableCell key={h}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {params.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell sx={{ fontWeight: 600 }}>{p.parameter_name}</TableCell>
                    <TableCell>{p.specification || '—'}</TableCell>
                    <TableCell>{p.tolerance || '—'}</TableCell>
                    <TableCell>{p.unit_of_measure || '—'}</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>{p.actual_value || '—'}</TableCell>
                    <TableCell>
                      {p.result ? (
                        <Chip
                          size="small"
                          label={p.result === 'PASS' ? 'Pass' : 'Fail'}
                          color={p.result === 'PASS' ? 'success' : 'error'}
                          sx={{ height: 22 }}
                        />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>{p.remarks || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        ) : (
          <Alert severity="info" variant="outlined">
            No parameters recorded yet.
          </Alert>
        )}
      </Box>

      {decided ? (
        <Box>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
            Quality Decision
          </Typography>
          <FieldGrid cols={4}>
            <Field label="Accepted" value={fmt(r.quantity_accepted, 0)} />
            <Field label="Rework" value={fmt(r.quantity_rework, 0)} />
            <Field label="Rejected" value={fmt(r.quantity_rejected, 0)} />
            <Field label="Accepted Weight" value={r.accepted_weight != null ? `${fmt(r.accepted_weight)} kg` : '—'} />
            {r.rejection_reason && <Field label="Rejection Reason" value={r.rejection_reason} />}
            {r.root_cause && <Field label="Root Cause" value={r.root_cause} />}
            {r.remarks && <Field label="Remarks" value={r.remarks} />}
          </FieldGrid>
        </Box>
      ) : (
        <Box
          sx={(theme) => ({
            px: 1.75,
            py: 1.25,
            borderRadius: 2,
            bgcolor: alpha(theme.palette.info.main, 0.06),
            border: `1px solid ${alpha(theme.palette.info.main, 0.25)}`,
          })}
        >
          <Typography variant="body2">
            No decision recorded yet – the report is {QUALITY_STATUS_LABELS[r.status]?.toLowerCase() || r.status}.
          </Typography>
        </Box>
      )}

      {r.defects?.length > 0 && (
        <Box>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
            Defects
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {r.defects.map((d) => (
              <Chip key={d.id} size="small" variant="outlined" color="error" label={`${d.defect_name} · ${fmt(d.quantity_rejected, 0)}`} />
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

/** Quick read-only view of a lot's inspection report(s) from the Inspection queue. `reports` =
 * [{ stage: 'FPI' | 'LPI', id }] - one tab per existing report. */
export default function InspectionQuickView({ reports, onClose }) {
  const navigate = useNavigate();
  const open = !!reports?.length;
  const [tab, setTab] = useState(0);
  useEffect(() => setTab(0), [reports]);
  const current = open ? reports[Math.min(tab, reports.length - 1)] : null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: '10px',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <FactCheckIcon fontSize="small" />
          </Box>
          <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1 }}>
            Inspection Report
          </Typography>
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
        {open && reports.length > 1 && (
          <Tabs
            value={tab}
            onChange={(e, v) => setTab(v)}
            sx={{ minHeight: 36, mt: 1, '& .MuiTab-root': { minHeight: 36, textTransform: 'none', fontWeight: 600 } }}
          >
            {reports.map((r) => (
              <Tab key={r.id} label={STAGE_LABELS[r.stage] || r.stage} />
            ))}
          </Tabs>
        )}
      </DialogTitle>
      <DialogContent dividers>{current && <ReportBody key={current.id} inspectionId={current.id} />}</DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onClose}>Close</Button>
        {current && (
          <Button
            variant="contained"
            endIcon={<OpenInNewIcon fontSize="small" />}
            onClick={() => navigate(`/quality/inspections/${current.id}`)}
          >
            Open full report
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
