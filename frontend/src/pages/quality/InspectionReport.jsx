import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Chip from '@mui/material/Chip';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Alert from '@mui/material/Alert';
import Collapse from '@mui/material/Collapse';
import LinearProgress from '@mui/material/LinearProgress';
import Table from '@mui/material/Table';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import SaveIcon from '@mui/icons-material/Save';
import ReplayIcon from '@mui/icons-material/Replay';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import HistoryIcon from '@mui/icons-material/History';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import DownloadIcon from '@mui/icons-material/Download';
import DescriptionIcon from '@mui/icons-material/Description';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import { alpha } from '@mui/material/styles';
import PageHeader from '../../components/common/PageHeader';
import AttachmentUploader from '../../components/quality/AttachmentUploader';
import StatusBadge from '../../components/common/StatusBadge';
import SectionTitle from '../../components/common/SectionTitle';
import { QUALITY_STATUS_LABELS, STAGE_LABELS } from '../../constants';
import * as mastersApi from '../../api/masters.api';
import { downloadInspectionPdf, downloadInspectionExcel } from '../../api/qualityInspection.api';
import {
  useInspection,
  useSaveParameterResults,
  useAddDefect,
  useRemoveDefect,
  useRecordDecision,
  useReopenInspection,
  useReleaseToInventory,
  useRetryExternalSync,
} from '../../hooks/useQualityInspections';
import { useInspectionPlan, useInspectionPlans } from '../../hooks/useQualityInspectionPlans';
import { useDefectCatalog } from '../../hooks/useQualityDefectCatalog';
import { useAttachments } from '../../hooks/useQualityAttachments';
import { useInventoryTransactionByInspection } from '../../hooks/useInventory';
import InventoryTransactionDialog from '../../components/inventory/InventoryTransactionDialog';
import { formatDimensions } from '../../utils/dimensions';

const EDITABLE_STATUSES = ['UNDER_INSPECTION', 'HOLD'];

// Soft tinted "pill" button used in the bottom action card: light tinted background, matching
// colored text/icon and a faint border of the same hue.
const tintedButtonSx = (color) => (theme) => ({
  px: 2.5,
  py: 0.75,
  borderRadius: 2,
  textTransform: 'none',
  fontWeight: 500,
  color: theme.palette[color].main,
  bgcolor: alpha(theme.palette[color].main, 0.08),
  border: `1px solid ${alpha(theme.palette[color].main, 0.3)}`,
  boxShadow: 'none',
  '&:hover': {
    bgcolor: alpha(theme.palette[color].main, 0.16),
    borderColor: alpha(theme.palette[color].main, 0.5),
    boxShadow: 'none',
  },
});
const CATEGORY_LABELS = {
  DIMENSION: 'Dimension',
  WEIGHT: 'Weight',
  SURFACE_FINISH: 'Surface Finish',
  VISUAL: 'Visual Inspection',
  HARDNESS: 'Hardness',
  COLOR: 'Color',
  THREAD_CHECK: 'Thread Check',
  FUNCTIONAL_TEST: 'Functional Test',
  CUSTOM: 'Custom',
};

// xs/sm/md/lg escalate the column count as the viewport widens (2 -> 3 -> 4 -> 6 columns) so a
// wide desktop screen packs fields closer together instead of stretching a handful of short
// label/value pairs across the whole width - that stretching was the main "spread out" look.
function InfoField({ label, value }) {
  return (
    <Grid item xs={6} sm={4} md={3} lg={2}>
      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={700} sx={{ mt: 0.25 }}>
        {value ?? '—'}
      </Typography>
    </Grid>
  );
}

/** Live preview under the decision form's quantity fields - shows exactly what will happen to
 * Finished Goods stock if this decision is released, before the inspector commits to it. Only
 * the accepted quantity ever moves to FG stock; rework/rejected are shown for context but never
 * counted as a receipt. */
function InventoryImpactPreview({ produced, accepted, rework, rejected, lotNo }) {
  const acceptedNum = Number(accepted) || 0;
  const reworkNum = Number(rework) || 0;
  const rejectedNum = Number(rejected) || 0;
  const producedNum = Number(produced) || 0;
  const overCommitted = acceptedNum + reworkNum + rejectedNum > producedNum;

  return (
    <Paper
      variant="outlined"
      sx={{ p: 2, bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'action.hover' : 'grey.50') }}
    >
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        <Inventory2Icon fontSize="small" color="action" />
        <Typography variant="subtitle2" fontWeight={700}>
          Inventory Impact Preview
        </Typography>
      </Stack>
      <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
        <InfoField label="Produced Sheets / Slits" value={producedNum} />
        <InfoField label="Accepted Quantity" value={acceptedNum} />
        <InfoField label="Rework Quantity" value={reworkNum} />
        <InfoField label="Rejected Quantity" value={rejectedNum} />
      </Grid>
      <Divider sx={{ mb: 1.5 }} />
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
        <Typography variant="body2" fontWeight={700}>
          FG Store Receipt
        </Typography>
        <Typography variant="h6" fontWeight={800} color="success.main">
          +{acceptedNum}
        </Typography>
      </Stack>
      <Grid container spacing={1.5}>
        <InfoField label="Warehouse" value="Finished Goods Warehouse" />
        <InfoField label="Location" value="Default Location" />
        <InfoField label="Batch" value={lotNo || '—'} />
      </Grid>
      {overCommitted && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          Accepted + Rework + Rejected cannot exceed the produced sheets / slits ({producedNum}).
        </Alert>
      )}
    </Paper>
  );
}

const emptyParamRow = () => ({
  key: `new-${Math.random()}`,
  planParameterId: null,
  parameterName: '',
  parameterCategory: 'CUSTOM',
  specification: '',
  tolerance: '',
  unitOfMeasure: '',
  actualValue: '',
  result: null,
  remarks: '',
});

export default function InspectionReport() {
  const navigate = useNavigate();
  const { id } = useParams();
  const inspectionId = Number(id);

  const { data: inspection, isLoading } = useInspection(inspectionId);
  const { data: plan, isLoading: planLoading } = useInspectionPlan(inspection?.inspection_plan_id);
  const normName = (s) => (s || '').trim().toLowerCase();
  // The plan this inspection linked to at start time can since have been edited to a different
  // Customer/Item entirely (a full re-scope, not just a parameter tweak) - unlike this inspection's
  // own header fields (order_no/lot_no/item_code/etc.), the linked plan is NOT a frozen snapshot,
  // it's still fetched live by id, deliberately so a genuine correction to the plan's parameters
  // shows up on a still-pending inspection. But if the edit changed *which* item/customer the plan
  // is for, it no longer describes this inspection at all - showing its parameters would silently
  // present the wrong plan's checklist as if it applied here (the exact fix for e.g. Plan #1: named
  // "CR Final Inspection" but edited to item_code HR - a CR inspection linked to it should not go
  // on showing HR's parameters).
  // Only a scope the plan actually has can go stale: an Item-only plan has no customer, and a
  // General plan has neither - its NULL item_code means "any item", not a mismatch.
  const planStale =
    !!plan &&
    ((!!plan.item_code && plan.item_code !== inspection?.item_code) ||
      (!!plan.customer_id && normName(plan.customer_name) !== normName(inspection?.customer_name)));
  // If this inspection started before a matching Inspection Plan existed (inspection_plan_id is
  // null), or the one it linked to has since drifted to a different item (planStale, above), look
  // for a plan that actually matches now - same 3-tier rule the backend uses at creation time (see
  // qualityInspectionPlan.repository.js#findMatchingPlan): this exact customer + item first, then
  // an item-only plan with no customer tied to it (legacy), then a fully generic plan (legacy) -
  // and offer to load it. Matched by customer_name text (both sides free text, same best-effort
  // comparison qualityInspection.service.js#startInspection does server-side) since this
  // inspection's own denormalized customer_name is what's available here, not a resolved customer id.
  // One plan serves both FPI and LPI (plans are no longer typed in the builder) - any FPI/FINAL
  // plan qualifies, preferring one whose type matches this inspection's when legacy data has both.
  const { data: allPlans } = useInspectionPlans({ activeOnly: true });
  const sharedPlans = allPlans
    ?.filter((p) => p.inspection_type === 'FINAL' || p.inspection_type === 'FPI')
    .sort((a, b) => (b.inspection_type === inspection?.inspection_type) - (a.inspection_type === inspection?.inspection_type) || b.id - a.id);
  const catchUpPlan =
    (!inspection?.inspection_plan_id || planStale) && sharedPlans
      ? sharedPlans.find(
          (p) => p.customer_name && normName(p.customer_name) === normName(inspection?.customer_name) && p.item_code === inspection?.item_code
        ) ||
        sharedPlans.find((p) => !p.customer_id && p.item_code === inspection?.item_code) ||
        sharedPlans.find((p) => !p.customer_id && !p.item_code)
      : null;
  const { data: catchUpPlanDetail } = useInspectionPlan(catchUpPlan?.id);
  const { data: defectCatalog } = useDefectCatalog({ activeOnly: true });
  const { data: users } = useQuery({
    queryKey: ['users-for-capa'],
    queryFn: () => mastersApi.listUsers({ pageSize: 200 }).then((r) => r.data),
  });

  const saveParams = useSaveParameterResults(inspectionId);
  const addDefect = useAddDefect(inspectionId);
  const removeDefect = useRemoveDefect(inspectionId);
  const recordDecision = useRecordDecision(inspectionId);
  const reopen = useReopenInspection(inspectionId);
  const release = useReleaseToInventory(inspectionId);
  const retrySync = useRetryExternalSync(inspectionId);
  const { data: releasedTransaction } = useInventoryTransactionByInspection(
    inspection?.released_to_inventory ? inspectionId : null
  );
  // Just for the "Attachments (n)" button's count - AttachmentUploader itself calls the exact
  // same hook/key once its modal opens, so this doesn't add a second request, just reads the
  // already-cached result (or primes the cache before the modal ever opens).
  const { data: inspectionAttachments } = useAttachments('INSPECTION', inspectionId);

  const [paramRows, setParamRows] = useState([]);
  const [defectForm, setDefectForm] = useState({ defectCatalogId: '', quantityRejected: '', notes: '' });
  const [decisionForm, setDecisionForm] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [defectsOpen, setDefectsOpen] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [viewTransactionId, setViewTransactionId] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadInspectionPdf(id, inspection?.inspection_no);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadExcel = async () => {
    setDownloadingExcel(true);
    try {
      await downloadInspectionExcel(id, inspection?.inspection_no);
    } finally {
      setDownloadingExcel(false);
    }
  };

  // Re-seed the editable forms only when we land on a genuinely different inspection, or a
  // reopen bumps its attempt_no (a fresh measurement round with no results/defects yet on the
  // server for that attempt) - NOT on every background refetch after a save, which would wipe
  // whatever the inspector is mid-typing. Same "don't clobber unsaved work" reasoning as the
  // wasOpen pattern used for permanently-mounted dialogs elsewhere in this app.
  useEffect(() => {
    if (!inspection) return;
    const key = `${inspection.id}:${inspection.attempt_no}`;
    if (loadedKey === key) return;
    // A fresh inspection (no saved parameterResults yet) with a matched plan needs that plan's
    // parameters to seed the table - but useInspectionPlan only starts fetching once `inspection`
    // itself has loaded (it depends on inspection.inspection_plan_id), so this effect's first run
    // can fire before `plan` has actually arrived. Marking loadedKey done right away used to lock
    // in an empty table forever in that case: the guard above would then block every later re-run
    // of this effect, including the one where `plan` finally showed up, since "done" was already
    // recorded. Wait for the plan to actually finish loading before deciding there's nothing to
    // seed from it.
    if (!inspection.parameterResults?.length && inspection.inspection_plan_id && planLoading) return;
    setLoadedKey(key);

    if (inspection.parameterResults?.length) {
      setParamRows(
        inspection.parameterResults.map((r) => ({
          key: `existing-${r.id}`,
          planParameterId: r.plan_parameter_id,
          parameterName: r.parameter_name,
          parameterCategory: r.parameter_category,
          specification: r.specification || '',
          tolerance: r.tolerance || '',
          unitOfMeasure: r.unit_of_measure || '',
          actualValue: r.actual_value || '',
          result: r.result,
          remarks: r.remarks || '',
        }))
      );
    } else if (plan?.parameters?.length && !planStale) {
      setParamRows(
        plan.parameters.map((p) => ({
          key: `plan-${p.id}`,
          planParameterId: p.id,
          parameterName: p.parameter_name,
          parameterCategory: p.parameter_category,
          specification: p.specification || '',
          tolerance: p.tolerance || '',
          unitOfMeasure: p.unit_of_measure || '',
          actualValue: '',
          result: null,
          remarks: '',
        }))
      );
    } else {
      setParamRows([]);
    }

    setDecisionForm({
      status: 'APPROVED',
      quantityAccepted: inspection.quantity_accepted ?? (inspection.stage === 'FPI' ? inspection.sample_size || 1 : inspection.quantity_produced),
      quantityRework: inspection.quantity_rework ?? 0,
      quantityRejected: inspection.quantity_rejected ?? 0,
      rejectionReason: inspection.rejection_reason || '',
      rootCause: inspection.root_cause || '',
      correctiveAction: inspection.corrective_action || '',
      preventiveAction: inspection.preventive_action || '',
      remarks: inspection.remarks || '',
      addCapa: false,
      capaCorrectiveAction: '',
      capaPreventiveAction: '',
      capaOwnerId: '',
      capaDueDate: '',
    });
  }, [inspection, plan, planLoading, loadedKey]);

  if (isLoading || !inspection || !decisionForm) return <LinearProgress />;

  const editable = EDITABLE_STATUSES.includes(inspection.status);
  const statusLabel = QUALITY_STATUS_LABELS[inspection.status] || inspection.status;
  // Mirrors qualityInspection.service.js#recordDecision exactly: an FPI report snapshots
  // quantity_produced at FPI-start time (often 0, since FPI fires right before the bulk run even
  // starts) - what's actually being measured there is the plan's sample size, not the eventual
  // full lot quantity. LPI is unaffected - quantity_produced there is always the lot's real
  // final count, same ceiling as before.
  const decisionCeiling = inspection.stage === 'FPI' ? Number(inspection.sample_size || 1) : Number(inspection.quantity_produced);

  const updateParamRow = (idx, patch) => setParamRows((rows) => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const removeParamRow = (idx) => setParamRows((rows) => rows.filter((_, i) => i !== idx));

  // "Approve"/"Reject" in the bottom action bar are shortcuts into the same Record Decision
  // modal/form, just pre-selecting its Decision dropdown - every other status (Rework Required,
  // Hold, Partially Accepted, Approved with Deviation) is still reachable from inside the modal.
  const openDecision = (presetStatus) => {
    if (presetStatus) setDecisionForm((f) => ({ ...f, status: presetStatus }));
    setDecisionOpen(true);
  };

  const loadCatchUpPlan = () => {
    if (!catchUpPlanDetail?.parameters?.length) return;
    setParamRows(
      catchUpPlanDetail.parameters.map((p) => ({
        key: `plan-${p.id}`,
        planParameterId: p.id,
        parameterName: p.parameter_name,
        parameterCategory: p.parameter_category,
        specification: p.specification || '',
        tolerance: p.tolerance || '',
        unitOfMeasure: p.unit_of_measure || '',
        actualValue: '',
        result: null,
        remarks: '',
      }))
    );
  };

  const saveParameters = () => {
    saveParams.mutate(
      paramRows.map((r) => ({
        planParameterId: r.planParameterId,
        parameterName: r.parameterName,
        parameterCategory: r.parameterCategory,
        specification: r.specification || null,
        tolerance: r.tolerance || null,
        unitOfMeasure: r.unitOfMeasure || null,
        actualValue: r.actualValue || null,
        result: r.result,
        remarks: r.remarks || null,
      }))
    );
  };

  const submitDefect = () => {
    if (!defectForm.defectCatalogId || !defectForm.quantityRejected) return;
    addDefect.mutate(
      {
        defectCatalogId: Number(defectForm.defectCatalogId),
        quantityRejected: Number(defectForm.quantityRejected),
        notes: defectForm.notes || null,
      },
      { onSuccess: () => setDefectForm({ defectCatalogId: '', quantityRejected: '', notes: '' }) }
    );
  };

  const submitDecision = () => {
    const payload = {
      status: decisionForm.status,
      quantityAccepted: decisionForm.quantityAccepted === '' ? null : Number(decisionForm.quantityAccepted),
      quantityRework: decisionForm.quantityRework === '' ? null : Number(decisionForm.quantityRework),
      quantityRejected: decisionForm.quantityRejected === '' ? null : Number(decisionForm.quantityRejected),
      rejectionReason: decisionForm.rejectionReason || null,
      rootCause: decisionForm.rootCause || null,
      correctiveAction: decisionForm.correctiveAction || null,
      preventiveAction: decisionForm.preventiveAction || null,
      remarks: decisionForm.remarks || null,
      capa: decisionForm.addCapa
        ? {
            correctiveAction: decisionForm.capaCorrectiveAction,
            preventiveAction: decisionForm.capaPreventiveAction || null,
            ownerId: decisionForm.capaOwnerId ? Number(decisionForm.capaOwnerId) : null,
            dueDate: decisionForm.capaDueDate || null,
          }
        : null,
    };
    recordDecision.mutate(payload, { onSuccess: () => setDecisionOpen(false) });
  };

  return (
    // display:flex column + minHeight so the content Box below (flex: 1) expands to push the
    // sticky bottom bar all the way down on a short page, instead of it just sitting right after
    // whatever content happens to precede it. The bar still uses position:sticky (not margin
    // tricks on itself), so it also works correctly once the page is tall enough to scroll.
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <PageHeader
        title={inspection.inspection_no}
        subtitle={`${inspection.item_code}${inspection.item_name ? ' - ' + inspection.item_name : ''} · ${inspection.customer_name}`}
        actions={
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Chip
              size="small"
              label={STAGE_LABELS[inspection.stage] || inspection.stage}
              color={inspection.stage === 'FPI' ? 'warning' : 'primary'}
              variant="outlined"
            />
            <StatusBadge status={statusLabel} />
            <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
            >
              {downloadingPdf ? 'Preparing…' : 'Download PDF'}
            </Button>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleDownloadExcel}
              disabled={downloadingExcel}
            >
              {downloadingExcel ? 'Preparing…' : 'Download Excel'}
            </Button>
            <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/quality')}>
              Back
            </Button>
          </Stack>
        }
      />

      <Box sx={{ flex: '1 0 auto' }}>
      {/* Line Item Details - collapsed to just the essentials by default (the rest is one click
          away, not gone) so this card doesn't dominate the screen before the inspector even gets
          to the parameters that actually need their attention. */}
      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <SectionTitle
          icon={<DescriptionIcon fontSize="small" />}
          title="Line Item Details"
          subtitle={detailsExpanded ? 'Snapshot captured when this inspection was started' : undefined}
          action={
            <Button
              size="small"
              onClick={() => setDetailsExpanded((v) => !v)}
              endIcon={detailsExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            >
              {detailsExpanded ? 'Show Less' : 'View Full Details'}
            </Button>
          }
        />
        <Grid container spacing={2.5}>
          <InfoField label="Order No" value={inspection.order_no} />
          <InfoField label="Lot No" value={inspection.lot_no} />
          <InfoField label="Item + Size" value={`${inspection.item_code}${formatDimensions(inspection) ? ` / ${formatDimensions(inspection)}` : ''}`} />
          <InfoField label="Machine" value={`${inspection.machine_code} - ${inspection.machine_name}`} />
          <InfoField label="Produced Sheets / Slits" value={inspection.quantity_produced} />
          <InfoField
            label="Produced Weight (kg)"
            value={inspection.produced_weight != null ? Number(inspection.produced_weight).toFixed(2) : '—'}
          />
          <InfoField label="Inspection Date" value={dayjs(inspection.inspection_datetime).format('DD-MMM-YYYY HH:mm')} />
        </Grid>
        <Collapse in={detailsExpanded}>
          <Grid container spacing={2.5} sx={{ mt: 0.5 }}>
            {inspection.coil_no && <InfoField label="Coil No" value={inspection.coil_no} />}
            {inspection.grade && <InfoField label="Grade" value={inspection.grade} />}
            {inspection.coil_size && <InfoField label="Coil Size" value={inspection.coil_size} />}
            {inspection.coil_wt != null && <InfoField label="Coil Wt (kg)" value={inspection.coil_wt} />}
            <InfoField label="Operator" value={inspection.operator_name} />
            <InfoField label="Shift" value={inspection.shift_name} />
            <InfoField label="Stage" value={STAGE_LABELS[inspection.stage] || inspection.stage} />
            <InfoField label="Inspection Type" value={inspection.inspection_type} />
            <InfoField label="Sample Size" value={inspection.sample_size} />
            <InfoField label="Attempt" value={inspection.attempt_no} />
            <InfoField label="Inspector" value={inspection.inspector_full_name} />
            <InfoField
              label="Released to Inventory"
              value={inspection.released_to_inventory ? `Yes (${dayjs(inspection.released_at).format('DD-MMM-YYYY')})` : 'No'}
            />
          </Grid>
        </Collapse>
      </Paper>

      {inspection.status === 'REWORK_REQUIRED' && (
        <Alert
          severity="warning"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" startIcon={<ReplayIcon />} onClick={() => reopen.mutate()} disabled={reopen.isPending}>
              Reopen for Re-Inspection
            </Button>
          }
        >
          This lot needs rework before it can be re-inspected. Once the physical rework is done, reopen it to record a fresh measurement pass.
        </Alert>
      )}

      {inspection.stage === 'LPI' &&
        ['APPROVED', 'APPROVED_WITH_DEVIATION', 'PARTIALLY_ACCEPTED'].includes(inspection.status) &&
        !inspection.released_to_inventory && (
        <Alert
          severity="success"
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              startIcon={<Inventory2Icon />}
              onClick={() => release.mutate()}
              disabled={release.isPending}
            >
              Release to Inventory
            </Button>
          }
        >
          This inspection is {QUALITY_STATUS_LABELS[inspection.status]}. Release the accepted quantity ({inspection.quantity_accepted ?? 0} sheets / slits) to Finished Goods Store
          when ready.
        </Alert>
      )}
      {release.isError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {release.error.response?.data?.message || 'Could not release to inventory'}
        </Alert>
      )}
      {!!inspection.released_to_inventory && (
        <Alert
          severity="success"
          icon={<CheckCircleIcon fontSize="inherit" />}
          sx={{ mb: 3 }}
          action={
            releasedTransaction && (
              <Button
                color="inherit"
                size="small"
                startIcon={<ReceiptLongIcon />}
                onClick={() => setViewTransactionId(releasedTransaction.id)}
              >
                View Inventory Transaction
              </Button>
            )
          }
        >
          ✓ {inspection.quantity_accepted} sheets / slits released to Finished Goods Store
          {releasedTransaction ? ` (${releasedTransaction.transaction_no})` : ''}
        </Alert>
      )}

      {!!inspection.released_to_inventory && inspection.ext_sync_status === 'SENT' && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Produced Qty ({inspection.quantity_accepted}) updated in the external system
          {inspection.ext_synced_at ? ` on ${dayjs(inspection.ext_synced_at).format('DD-MMM-YYYY HH:mm')}` : ''}.
        </Alert>
      )}
      {!!inspection.released_to_inventory && inspection.ext_sync_enabled && inspection.ext_sync_status !== 'SENT' && (
        <Alert
          severity={inspection.ext_sync_status === 'FAILED' ? 'error' : 'warning'}
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              startIcon={<ReplayIcon />}
              onClick={() => retrySync.mutate()}
              disabled={retrySync.isPending || inspection.ext_sync_status === 'SENDING'}
            >
              {inspection.ext_sync_status ? 'Retry' : 'Send'}
            </Button>
          }
        >
          {inspection.ext_sync_status === 'FAILED'
            ? `Produced Qty could not be updated in the external system (attempt ${inspection.ext_sync_attempts}): ${inspection.ext_sync_error || 'unknown error'}. Stock release is not affected - it will retry automatically.`
            : inspection.ext_sync_status === 'SENDING'
              ? 'Updating Produced Qty in the external system…'
              : inspection.ext_sync_status === 'PENDING'
                ? `Produced Qty update to the external system is pending${inspection.ext_sync_error ? ` (${inspection.ext_sync_error})` : ''}.`
                : 'Produced Qty has not been sent to the external system (released while the integration was off).'}
          {retrySync.isError && ` — ${retrySync.error.response?.data?.message || 'Retry failed'}`}
        </Alert>
      )}

      <InventoryTransactionDialog transactionId={viewTransactionId} onClose={() => setViewTransactionId(null)} />

      {/* Parameter results */}
      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <SectionTitle icon={<PlaylistAddCheckIcon fontSize="small" />} title="Inspection Parameters" />
        {editable && !paramRows.length && catchUpPlanDetail?.parameters?.length > 0 && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" startIcon={<PlaylistAddCheckIcon />} onClick={loadCatchUpPlan}>
                Load Parameters
              </Button>
            }
          >
            {planStale
              ? `The plan this inspection linked to has since been edited for a different item, so its parameters no longer apply here. "${catchUpPlanDetail.plan_name}" matches this Customer + Item now - `
              : `This inspection started before "${catchUpPlanDetail.plan_name}" existed, so its `}
            {catchUpPlanDetail.parameters.length} parameters weren't pre-filled. Load them now instead of adding each one by hand.
          </Alert>
        )}
        {!editable && !paramRows.length && (
          <Alert severity="info" variant="outlined">
            No parameters were recorded for this inspection.
          </Alert>
        )}
        {editable && !paramRows.length && !catchUpPlanDetail?.parameters?.length && (
          <Alert severity="info" variant="outlined">
            No Inspection Plan is defined for this Customer + Item yet, so there's nothing to pre-fill. Add one from Quality -&gt;
            Inspection Plans, or record the decision below without parameter-level results.
          </Alert>
        )}
        {paramRows.length > 0 && (
          <Table
            size="small"
            sx={{
              // Head cells already get a solid background + bold/uppercase styling from the
              // theme's MuiTableCell.head override (theme.js) - overriding it with a
              // semi-transparent action.hover here just washed that out.
              '& .MuiTableCell-root': { border: '1px solid', borderColor: 'divider' },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Parameter</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Specification</TableCell>
                <TableCell>Tolerance</TableCell>
                <TableCell>UOM</TableCell>
                <TableCell>Actual Value</TableCell>
                <TableCell>Result</TableCell>
                <TableCell>Remarks</TableCell>
                {editable && <TableCell />}
              </TableRow>
            </TableHead>
            <TableBody>
              {paramRows.map((row, idx) => (
                <TableRow key={row.key}>
                  <TableCell sx={{ minWidth: 160 }}>{row.parameterName}</TableCell>
                  <TableCell sx={{ minWidth: 150 }}>{CATEGORY_LABELS[row.parameterCategory]}</TableCell>
                  <TableCell>{row.specification || '—'}</TableCell>
                  <TableCell>{row.tolerance || '—'}</TableCell>
                  <TableCell>{row.unitOfMeasure || '—'}</TableCell>
                  <TableCell sx={{ minWidth: 140 }}>
                    {editable ? (
                      <TextField
                        size="small"
                        fullWidth
                        value={row.actualValue}
                        onChange={(e) => updateParamRow(idx, { actualValue: e.target.value })}
                      />
                    ) : (
                      row.actualValue || '—'
                    )}
                  </TableCell>
                  <TableCell>
                    {editable ? (
                      <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={row.result}
                        onChange={(e, val) => updateParamRow(idx, { result: val })}
                      >
                        <ToggleButton value="PASS" color="success">
                          Pass
                        </ToggleButton>
                        <ToggleButton value="FAIL" color="error">
                          Fail
                        </ToggleButton>
                      </ToggleButtonGroup>
                    ) : (
                      row.result && <Chip size="small" label={row.result} color={row.result === 'PASS' ? 'success' : 'error'} />
                    )}
                  </TableCell>
                  <TableCell sx={{ minWidth: 140 }}>
                    {editable ? (
                      <TextField
                        size="small"
                        fullWidth
                        value={row.remarks}
                        onChange={(e) => updateParamRow(idx, { remarks: e.target.value })}
                      />
                    ) : (
                      row.remarks || '—'
                    )}
                  </TableCell>
                  {editable && (
                    <TableCell>
                      <IconButton size="small" color="error" onClick={() => removeParamRow(idx)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {editable && paramRows.length > 0 && (
          <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
            <Button
              size="small"
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={saveParameters}
              disabled={saveParams.isPending || !paramRows.length}
            >
              {saveParams.isPending ? 'Saving...' : 'Save Parameters'}
            </Button>
          </Stack>
        )}
      </Paper>

      {/* Decision - editable form lives in the Record Decision dialog below; once a decision has
          been recorded there's nothing left to fill in, so the read-only summary just stays on
          the main screen instead of needing its own click-through. */}
      {!editable && (
        <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
          <SectionTitle icon={<FactCheckIcon fontSize="small" />} title="Quality Decision" color="success" />
          <Grid container spacing={2}>
            <InfoField label="Quantity Accepted" value={inspection.quantity_accepted} />
            <InfoField label="Quantity Rework" value={inspection.quantity_rework} />
            <InfoField label="Quantity Rejected" value={inspection.quantity_rejected} />
            <InfoField label="Rejection Reason" value={inspection.rejection_reason} />
            <InfoField label="Root Cause" value={inspection.root_cause} />
            <InfoField label="Corrective Action" value={inspection.corrective_action} />
            <InfoField label="Preventive Action" value={inspection.preventive_action} />
            <InfoField label="Remarks" value={inspection.remarks} />
            {inspection.capa && (
              <>
                <Grid item xs={12}>
                  <Divider sx={{ my: 1 }} />
                  <Typography variant="subtitle2" fontWeight={700}>
                    CAPA
                  </Typography>
                </Grid>
                <InfoField label="Corrective Action" value={inspection.capa.corrective_action} />
                <InfoField label="Preventive Action" value={inspection.capa.preventive_action} />
                <InfoField label="Owner" value={inspection.capa.owner_name} />
                <InfoField label="Due Date" value={inspection.capa.due_date} />
                <InfoField label="Status" value={inspection.capa.status} />
              </>
            )}
          </Grid>
        </Paper>
      )}
      </Box>

      {/* Bottom action bar - stays pinned at the bottom of the screen on a short page (pushed
          there by the flex:1 content Box above, not by any margin on this bar itself) and sticks
          to the bottom of the viewport while scrolling on a tall one (position: sticky, not
          fixed, so it naturally respects the sidebar's width without needing to know it).
          Approve/Reject are the only two-tier-colored actions (the actual decision);
          Defects/Attachments/History are equal-weight utility actions, so they share one neutral
          outlined style instead of each getting its own color. */}
      {/* Plain button row - no background card. Negative mb cancels most of the global Footer's
          mt:4 so the buttons sit right above the footer line. */}
      <Box sx={{ mt: 2, mb: -3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap justifyContent="flex-end" alignItems="center">
          {editable ? (
            <>
              <Button startIcon={<CheckCircleOutlineIcon />} sx={tintedButtonSx('success')} onClick={() => openDecision('APPROVED')}>
                Approve
              </Button>
              <Button startIcon={<WarningAmberIcon />} sx={tintedButtonSx('error')} onClick={() => openDecision('REJECTED')}>
                Reject
              </Button>
            </>
          ) : (
            <Chip
              icon={<CheckCircleIcon />}
              label={`Decision recorded: ${QUALITY_STATUS_LABELS[inspection.status] || inspection.status}`}
              color="success"
              variant="outlined"
            />
          )}
          <Button startIcon={<ScienceOutlinedIcon />} sx={tintedButtonSx('primary')} onClick={() => setDefectsOpen(true)}>
            Defects {inspection.defects?.length ? `(${inspection.defects.length})` : ''}
          </Button>
          <Button startIcon={<AttachFileIcon />} sx={tintedButtonSx('primary')} onClick={() => setAttachmentsOpen(true)}>
            Attachments {inspectionAttachments?.length ? `(${inspectionAttachments.length})` : ''}
          </Button>
          <Button startIcon={<HistoryIcon />} sx={tintedButtonSx('primary')} onClick={() => setHistoryOpen(true)}>
            History
          </Button>
        </Stack>
      </Box>

      {/* Defects modal - same form/list as before, just opened on demand instead of always
          taking up screen space. Existing defects, the add-defect form, and each defect's own
          attachment uploader are unchanged - only their container moved. */}
      <Dialog open={defectsOpen} onClose={() => setDefectsOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Defects
          <IconButton size="small" onClick={() => setDefectsOpen(false)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {inspection.defects?.length > 0 ? (
            <Stack spacing={2} sx={{ mb: editable ? 2 : 0 }}>
              {inspection.defects.map((d) => (
                <Paper key={d.id} variant="outlined" sx={{ p: 1.5 }}>
                  <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      label={d.category}
                      color={d.category === 'CRITICAL' ? 'error' : d.category === 'MAJOR' ? 'warning' : 'info'}
                    />
                    <Typography variant="body2" fontWeight={600}>
                      {d.defect_code} - {d.defect_name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Qty: {d.quantity_rejected}
                    </Typography>
                    {d.notes && (
                      <Typography variant="body2" color="text.secondary">
                        {d.notes}
                      </Typography>
                    )}
                    {editable && (
                      <IconButton size="small" color="error" onClick={() => removeDefect.mutate(d.id)} sx={{ ml: 'auto' }}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    )}
                  </Stack>
                  <Box sx={{ mt: 1.5 }}>
                    <AttachmentUploader entityType="DEFECT" entityId={d.id} disabled={!editable} />
                  </Box>
                </Paper>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mb: editable ? 2 : 0 }}>
              No defects logged.
            </Typography>
          )}

          {editable && (
            <Stack spacing={2}>
              <TextField
                select
                size="small"
                label="Defect"
                fullWidth
                value={defectForm.defectCatalogId}
                onChange={(e) => setDefectForm((f) => ({ ...f, defectCatalogId: e.target.value }))}
              >
                {defectCatalog?.map((d) => (
                  <MenuItem key={d.id} value={d.id}>
                    {d.defect_code} - {d.defect_name} ({d.category})
                  </MenuItem>
                ))}
              </TextField>
              <Stack direction="row" spacing={2}>
                <TextField
                  size="small"
                  label="Qty Rejected"
                  type="number"
                  value={defectForm.quantityRejected}
                  onChange={(e) => setDefectForm((f) => ({ ...f, quantityRejected: e.target.value }))}
                  sx={{ width: 140 }}
                />
                <TextField
                  size="small"
                  label="Notes"
                  fullWidth
                  value={defectForm.notes}
                  onChange={(e) => setDefectForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </Stack>
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={submitDefect}
                disabled={addDefect.isPending || !defectForm.defectCatalogId || !defectForm.quantityRejected}
                sx={{ alignSelf: 'flex-start' }}
              >
                Add Defect
              </Button>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDefectsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Attachments modal - same uploader as before, just opened on demand. */}
      <Dialog open={attachmentsOpen} onClose={() => setAttachmentsOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Attachments
          <IconButton size="small" onClick={() => setAttachmentsOpen(false)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <AttachmentUploader entityType="INSPECTION" entityId={inspection.id} disabled={false} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAttachmentsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Record Decision modal - the exact same editable form/validation as before, just opened
          on demand via the Actions bar's "Record Decision" button instead of always being open.
          Closes itself on a successful save (see submitDecision's onSuccess). */}
      <Dialog open={decisionOpen} onClose={() => setDecisionOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Quality Decision
          <IconButton size="small" onClick={() => setDecisionOpen(false)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <TextField
              select
              label="Decision"
              size="small"
              value={decisionForm.status}
              onChange={(e) => setDecisionForm((f) => ({ ...f, status: e.target.value }))}
            >
              <MenuItem value="APPROVED">Approved</MenuItem>
              <MenuItem value="APPROVED_WITH_DEVIATION">Approved with Deviation</MenuItem>
              <MenuItem value="PARTIALLY_ACCEPTED">Partially Accepted</MenuItem>
              <MenuItem value="REWORK_REQUIRED">Rework Required</MenuItem>
              <MenuItem value="REJECTED">Rejected</MenuItem>
              <MenuItem value="HOLD">Hold</MenuItem>
            </TextField>
            <Stack direction="row" spacing={2}>
              <TextField
                label="Qty Accepted"
                type="number"
                size="small"
                fullWidth
                value={decisionForm.quantityAccepted}
                onChange={(e) => setDecisionForm((f) => ({ ...f, quantityAccepted: e.target.value }))}
              />
              <TextField
                label="Qty Rework"
                type="number"
                size="small"
                fullWidth
                value={decisionForm.quantityRework}
                onChange={(e) => setDecisionForm((f) => ({ ...f, quantityRework: e.target.value }))}
              />
              <TextField
                label="Qty Rejected"
                type="number"
                size="small"
                fullWidth
                value={decisionForm.quantityRejected}
                onChange={(e) => setDecisionForm((f) => ({ ...f, quantityRejected: e.target.value }))}
              />
            </Stack>

            <InventoryImpactPreview
              produced={decisionCeiling}
              accepted={decisionForm.quantityAccepted}
              rework={decisionForm.quantityRework}
              rejected={decisionForm.quantityRejected}
              lotNo={inspection.lot_no}
            />

            {decisionForm.status === 'REJECTED' && (
              <TextField
                label="Rejection Reason"
                required
                size="small"
                fullWidth
                value={decisionForm.rejectionReason}
                onChange={(e) => setDecisionForm((f) => ({ ...f, rejectionReason: e.target.value }))}
              />
            )}
            <TextField
              label="Root Cause"
              size="small"
              fullWidth
              value={decisionForm.rootCause}
              onChange={(e) => setDecisionForm((f) => ({ ...f, rootCause: e.target.value }))}
            />
            <TextField
              label="Remarks"
              size="small"
              fullWidth
              value={decisionForm.remarks}
              onChange={(e) => setDecisionForm((f) => ({ ...f, remarks: e.target.value }))}
            />

            <Divider />
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                size="small"
                clickable
                color={decisionForm.addCapa ? 'primary' : 'default'}
                label={decisionForm.addCapa ? 'CAPA will be recorded' : '+ Add CAPA (Corrective/Preventive Action)'}
                onClick={() => setDecisionForm((f) => ({ ...f, addCapa: !f.addCapa }))}
              />
            </Stack>
            {decisionForm.addCapa && (
              <Stack spacing={2} sx={{ pl: 1, borderLeft: '3px solid', borderColor: 'primary.main' }}>
                <TextField
                  label="Corrective Action"
                  required
                  size="small"
                  fullWidth
                  value={decisionForm.capaCorrectiveAction}
                  onChange={(e) => setDecisionForm((f) => ({ ...f, capaCorrectiveAction: e.target.value }))}
                />
                <TextField
                  label="Preventive Action"
                  size="small"
                  fullWidth
                  value={decisionForm.capaPreventiveAction}
                  onChange={(e) => setDecisionForm((f) => ({ ...f, capaPreventiveAction: e.target.value }))}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    select
                    label="Owner"
                    size="small"
                    fullWidth
                    value={decisionForm.capaOwnerId}
                    onChange={(e) => setDecisionForm((f) => ({ ...f, capaOwnerId: e.target.value }))}
                  >
                    <MenuItem value="">Unassigned</MenuItem>
                    {users?.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        {u.full_name}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="Due Date"
                    type="date"
                    size="small"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    value={decisionForm.capaDueDate}
                    onChange={(e) => setDecisionForm((f) => ({ ...f, capaDueDate: e.target.value }))}
                  />
                </Stack>
              </Stack>
            )}

            {recordDecision.isError && <Alert severity="error">{recordDecision.error.response?.data?.message || 'Save failed'}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDecisionOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={submitDecision}
            disabled={
              recordDecision.isPending ||
              (decisionForm.status === 'REJECTED' && !decisionForm.rejectionReason) ||
              (decisionForm.addCapa && !decisionForm.capaCorrectiveAction) ||
              Number(decisionForm.quantityAccepted || 0) + Number(decisionForm.quantityRework || 0) + Number(decisionForm.quantityRejected || 0) >
                decisionCeiling
            }
          >
            {recordDecision.isPending ? 'Recording...' : 'Record Decision'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Status History modal - same timeline as before, opened from the bottom bar's "History"
          button instead of sitting open in the main flow. */}
      <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Status History
          <IconButton size="small" onClick={() => setHistoryOpen(false)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            {inspection.statusHistory?.map((h) => (
              <Stack key={h.id} direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <StatusBadge status={QUALITY_STATUS_LABELS[h.to_status] || h.to_status} />
                <Typography variant="body2" color="text.secondary">
                  {h.from_status ? `from ${QUALITY_STATUS_LABELS[h.from_status] || h.from_status}` : 'started'} · {h.changed_by_name || 'System'} ·{' '}
                  {dayjs(h.changed_at).format('DD-MMM-YYYY HH:mm')}
                </Typography>
                {h.remarks && (
                  <Typography variant="body2" color="text.secondary">
                    — {h.remarks}
                  </Typography>
                )}
              </Stack>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
