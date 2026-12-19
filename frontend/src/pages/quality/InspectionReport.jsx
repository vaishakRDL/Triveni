import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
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
import FactCheckIcon from '@mui/icons-material/FactCheck';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import TableViewOutlinedIcon from '@mui/icons-material/TableViewOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import { alpha } from '@mui/material/styles';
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

/** Hairline cell borders for a CSS grid of `cols` columns per breakpoint (e.g. { xs: 2, lg: 6 }):
 * a divider between neighbouring cells and between rows, none on the outer edges. */
function gridCellBorders(theme, cols) {
  const line = `1px solid ${theme.palette.divider}`;
  const sx = {
    display: 'grid',
    '& > *': { minWidth: 0, px: 2, py: 1 },
  };
  let prev = null;
  Object.entries(cols).forEach(([bp, n]) => {
    const rules = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, '& > *': { borderLeft: line, borderTop: line } };
    // The smaller breakpoint's edge rules are more specific than '& > *' and still match here, so
    // restore the lines they removed before removing this breakpoint's own edges.
    if (prev) {
      rules[`& > *:nth-of-type(${prev}n+1)`] = { borderLeft: line };
      rules[`& > *:nth-of-type(-n+${prev})`] = { borderTop: line };
    }
    rules[`& > *:nth-of-type(${n}n+1)`] = { borderLeft: 'none' };
    rules[`& > *:nth-of-type(-n+${n})`] = { borderTop: 'none' };
    sx[theme.breakpoints.up(bp)] = rules;
    prev = n;
  });
  return sx;
}

/** Title with a blue accent bar - the Line Item Details / Other Information headings. */
function AccentTitle({ title, subtitle, size = 'h6' }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="stretch" sx={{ minWidth: 0 }}>
      <Box sx={{ width: 5, borderRadius: 4, bgcolor: 'primary.main', flexShrink: 0, minHeight: subtitle ? 36 : 20 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant={size} fontWeight={700} sx={{ lineHeight: 1.3 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

/** One label / value cell of the Line Item Details grids - no card, the grid draws the lines. */
function DetailCell({ label, value, secondary, valueSx }) {
  return (
    <Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: 500, fontSize: 11, lineHeight: 1.3, mb: 0.25 }}
      >
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 700, fontSize: 14.5, lineHeight: 1.35, wordBreak: 'break-word', ...valueSx }}>{value ?? '—'}</Typography>
      {secondary && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', wordBreak: 'break-word' }}>
          {secondary}
        </Typography>
      )}
    </Box>
  );
}

/** `top` for a position:sticky element so it pins right under the fixed app bar - mirrors
 * theme.mixins.toolbar's per-breakpoint heights (56 / 48 landscape / 64). */
function stickyBelowAppBar(theme) {
  const out = {};
  Object.entries(theme.mixins.toolbar).forEach(([key, val]) => {
    if (key === 'minHeight') out.top = val;
    else if (val && typeof val === 'object' && val.minHeight != null) out[key] = { top: val.minHeight };
  });
  return out;
}

const fmtNumber = (v, digits = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: digits }));

/** Action banner for the release / released states - icon badge, title + message, action on the right. */
function ActionBanner({ color, icon, title, children, action }) {
  return (
    <Paper
      variant="outlined"
      sx={(theme) => ({
        mb: 3,
        px: { xs: 2, sm: 2.5 },
        py: 2,
        borderRadius: 3,
        borderColor: alpha(theme.palette[color].main, 0.35),
        background: `linear-gradient(100deg, ${alpha(theme.palette[color].main, theme.palette.mode === 'dark' ? 0.18 : 0.09)} 0%, ${alpha(
          theme.palette[color].main,
          0.02
        )} 70%)`,
      })}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'stretch', sm: 'center' }}>
        <Stack direction="row" spacing={1.75} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              bgcolor: `${color}.main`,
              color: `${color}.contrastText`,
            }}
          >
            {icon}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={800}>
              {title}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {children}
            </Typography>
          </Box>
        </Stack>
        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Stack>
    </Paper>
  );
}

/** Live preview under the decision form's quantity fields - shows exactly what will happen to
 * Finished Goods stock if this decision is released, before the inspector commits to it. Only
 * the accepted quantity ever moves to FG stock; rework/rejected are shown for context but never
 * counted as a receipt. */
function InventoryImpactPreview({ produced, accepted, rework, rejected, lotNo, kgPerPiece }) {
  const acceptedNum = Number(accepted) || 0;
  const reworkNum = Number(rework) || 0;
  const rejectedNum = Number(rejected) || 0;
  const producedNum = Number(produced) || 0;
  const overCommitted = acceptedNum + reworkNum + rejectedNum > producedNum;

  const receiptKg = kgPerPiece ? `${fmtNumber(acceptedNum * kgPerPiece)} kg` : '— kg';

  return (
    <Paper
      variant="outlined"
      sx={(theme) => ({
        borderRadius: 3,
        overflow: 'hidden',
        bgcolor: theme.palette.mode === 'dark' ? 'background.paper' : alpha(theme.palette.primary.main, 0.025),
      })}
    >
      <Box
        sx={(theme) => ({
          px: 1.5,
          py: 1,
          borderBottom: `1px solid ${theme.palette.divider}`,
          background:
            theme.palette.mode === 'dark'
              ? alpha(theme.palette.common.white, 0.02)
              : `linear-gradient(180deg, ${theme.palette.background.paper} 0%, ${alpha(theme.palette.primary.main, 0.03)} 100%)`,
        })}
      >
        <AccentTitle title="Inventory Impact Preview" size="subtitle1" />
      </Box>

      <Stack spacing={1.25} sx={{ p: 1.25 }}>
        <Paper variant="outlined" sx={(theme) => ({ borderRadius: 2.5, ...gridCellBorders(theme, { xs: 2, sm: 4 }) })}>
          <DetailCell label="Produced Sheets / Slits (Nos)" value={fmtNumber(producedNum, 0)} />
          <DetailCell label="Accepted Quantity" value={fmtNumber(acceptedNum, 0)} valueSx={{ color: 'success.main' }} />
          <DetailCell label="Rework Quantity" value={fmtNumber(reworkNum, 0)} valueSx={reworkNum ? { color: 'warning.main' } : undefined} />
          <DetailCell label="Rejected Quantity" value={fmtNumber(rejectedNum, 0)} valueSx={rejectedNum ? { color: 'error.main' } : undefined} />
        </Paper>

        {/* FG Store Receipt - the same soft green panel as the Line Item Details' produced figures.
            Stock is counted in KG: the accepted Sheets / Slits at this lot's weight per piece. */}
        <Box
          sx={(theme) => ({
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            alignItems: 'center',
            borderRadius: 3,
            border: `1px solid ${alpha(theme.palette.success.main, 0.28)}`,
            background:
              theme.palette.mode === 'dark'
                ? alpha(theme.palette.success.main, 0.12)
                : `linear-gradient(135deg, ${alpha(theme.palette.success.light, 0.16)} 0%, ${alpha(theme.palette.success.main, 0.09)} 100%)`,
            boxShadow: `0 4px 14px ${alpha(theme.palette.success.main, 0.12)}, inset 0 1px 0 ${alpha(theme.palette.common.white, 0.6)}`,
            py: 1,
          })}
        >
          {[
            { label: 'FG Store Receipt (kg)', value: `+${receiptKg}` },
            { label: 'Sheets / Slits', value: fmtNumber(acceptedNum, 0) },
          ].map((f, i) => (
            <Box
              key={f.label}
              sx={(theme) => ({
                minWidth: 0,
                px: 2,
                ...(i > 0 && { borderLeft: `1px solid ${alpha(theme.palette.success.dark, 0.22)}` }),
              })}
            >
              <Typography
                noWrap
                sx={(theme) => ({
                  textTransform: 'uppercase',
                  fontSize: 11,
                  fontWeight: 500,
                  letterSpacing: 0.3,
                  color: theme.palette.mode === 'dark' ? 'text.secondary' : alpha(theme.palette.grey[800], 0.85),
                })}
              >
                {f.label}
              </Typography>
              <Typography
                noWrap
                sx={(theme) => ({
                  mt: 0.25,
                  fontSize: { xs: 19, md: 22 },
                  fontWeight: 800,
                  lineHeight: 1.2,
                  color: theme.palette.mode === 'dark' ? theme.palette.success.light : theme.palette.success.dark,
                })}
              >
                {f.value}
              </Typography>
            </Box>
          ))}
        </Box>

        <Paper variant="outlined" sx={(theme) => ({ borderRadius: 2.5, ...gridCellBorders(theme, { xs: 1, sm: 3 }) })}>
          <DetailCell label="Warehouse" value="Finished Goods Warehouse" />
          <DetailCell label="Location" value="Default Location" />
          <DetailCell label="Batch" value={lotNo || '—'} />
        </Paper>

        {overCommitted && (
          <Alert severity="error">Accepted + Rework + Rejected cannot exceed the produced sheets / slits ({producedNum}).</Alert>
        )}
      </Stack>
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
      {/* Report header card - back, identity + stage/status, what was inspected, downloads. Same
          visual language as the detail sections below (soft gradient, hairline border, shadow). */}
      <Paper
        variant="outlined"
        sx={(theme) => ({
          // Sticky: stays pinned just under the fixed app bar while the report scrolls (the
          // document is the scroll container, so `top` = the app bar's height per breakpoint).
          position: 'sticky',
          ...stickyBelowAppBar(theme),
          zIndex: theme.zIndex.appBar - 1,
          mb: 3,
          px: { xs: 1.5, sm: 2 },
          py: 1.5,
          borderRadius: 3,
          // Opaque base under the gradient so content scrolling beneath doesn't show through.
          bgcolor: 'background.paper',
          backgroundImage:
            theme.palette.mode === 'dark'
              ? `linear-gradient(${alpha(theme.palette.primary.main, 0.08)}, ${alpha(theme.palette.primary.main, 0.08)})`
              : `linear-gradient(115deg, ${alpha(theme.palette.primary.main, 0.07)} 0%, ${theme.palette.background.paper} 55%, ${alpha(
                  theme.palette.primary.main,
                  0.03
                )} 100%)`,
          boxShadow: `0 4px 18px ${alpha(theme.palette.primary.main, 0.07)}`,
        })}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', md: 'center' }}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
            <Tooltip title="Back to Quality">
              <IconButton
                size="small"
                onClick={() => navigate('/quality')}
                sx={(theme) => ({
                  width: 36,
                  height: 36,
                  flexShrink: 0,
                  bgcolor: 'background.paper',
                  border: `1px solid ${theme.palette.divider}`,
                  boxShadow: `0 1px 4px ${alpha(theme.palette.common.black, 0.06)}`,
                  '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08), borderColor: alpha(theme.palette.primary.main, 0.4) },
                })}
              >
                <ArrowBackIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Box
              sx={(theme) => ({
                width: 42,
                height: 42,
                borderRadius: '12px',
                display: { xs: 'none', sm: 'grid' },
                placeItems: 'center',
                flexShrink: 0,
                color: 'primary.contrastText',
                background: `linear-gradient(135deg, ${theme.palette.primary.light} 0%, ${theme.palette.primary.main} 55%, ${theme.palette.primary.dark} 100%)`,
                boxShadow: `0 6px 14px ${alpha(theme.palette.primary.main, 0.28)}`,
                '& svg': { fontSize: 22 },
              })}
            >
              <FactCheckIcon />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography
                  sx={{ fontSize: { xs: 18, sm: 21 }, fontWeight: 800, letterSpacing: -0.2, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}
                  noWrap
                >
                  {inspection.inspection_no}
                </Typography>
                <Chip
                  size="small"
                  label={STAGE_LABELS[inspection.stage] || inspection.stage}
                  sx={(theme) => {
                    const c = inspection.stage === 'FPI' ? 'warning' : 'primary';
                    return {
                      height: 22,
                      fontWeight: 700,
                      fontSize: 11.5,
                      borderRadius: 999,
                      bgcolor: alpha(theme.palette[c].main, 0.12),
                      color: `${c}.dark`,
                      border: `1px solid ${alpha(theme.palette[c].main, 0.3)}`,
                    };
                  }}
                />
                <StatusBadge status={statusLabel} />
              </Stack>
              <Stack
                direction="row"
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
                divider={<Box component="span" sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: 'text.disabled', mx: 1.25 }} />}
                sx={{ mt: 0.25, color: 'text.secondary', rowGap: 0.25 }}
              >
                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
                  <CategoryOutlinedIcon sx={{ fontSize: 15 }} />
                  <Typography variant="body2" fontWeight={700} color="text.primary" noWrap>
                    {inspection.item_code}
                  </Typography>
                  {inspection.item_name && (
                    <Typography variant="body2" noWrap sx={{ display: { xs: 'none', lg: 'block' } }}>
                      · {inspection.item_name}
                    </Typography>
                  )}
                </Stack>
                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
                  <BusinessOutlinedIcon sx={{ fontSize: 15 }} />
                  <Typography variant="body2" noWrap>
                    {inspection.customer_name}
                  </Typography>
                </Stack>
                {inspection.inspection_datetime && (
                  <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
                    <EventOutlinedIcon sx={{ fontSize: 15 }} />
                    <Typography variant="body2" noWrap>
                      {dayjs(inspection.inspection_datetime).format('DD MMM YYYY, hh:mm A')}
                    </Typography>
                  </Stack>
                )}
              </Stack>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignSelf: { xs: 'flex-start', md: 'center' } }}>
            {[
              { label: 'PDF', icon: <PictureAsPdfOutlinedIcon />, color: 'error', onClick: handleDownloadPdf, busy: downloadingPdf },
              { label: 'Excel', icon: <TableViewOutlinedIcon />, color: 'success', onClick: handleDownloadExcel, busy: downloadingExcel },
            ].map((b) => (
              <Button
                key={b.label}
                variant="outlined"
                size="small"
                startIcon={b.icon}
                onClick={b.onClick}
                disabled={b.busy}
                sx={(theme) => ({
                  whiteSpace: 'nowrap',
                  borderRadius: 999,
                  px: 1.75,
                  fontWeight: 600,
                  color: 'text.primary',
                  borderColor: theme.palette.divider,
                  bgcolor: 'background.paper',
                  boxShadow: `0 1px 4px ${alpha(theme.palette.common.black, 0.06)}`,
                  '& .MuiButton-startIcon': { color: `${b.color}.main` },
                  '&:hover': {
                    borderColor: alpha(theme.palette[b.color].main, 0.5),
                    bgcolor: alpha(theme.palette[b.color].main, 0.06),
                  },
                })}
              >
                {b.busy ? 'Preparing…' : b.label}
              </Button>
            ))}
          </Stack>
        </Stack>
      </Paper>

      <Box sx={{ flex: '1 0 auto' }}>
      {/* Line Item Details - collapsed to just the essentials by default (the rest is one click
          away, not gone) so this card doesn't dominate the screen before the inspector even gets
          to the parameters that actually need their attention. */}
      <Paper
        variant="outlined"
        sx={(theme) => ({
          mb: 3,
          borderRadius: 3,
          overflow: 'hidden',
          bgcolor: theme.palette.mode === 'dark' ? 'background.paper' : alpha(theme.palette.primary.main, 0.025),
          boxShadow: `0 4px 18px ${alpha(theme.palette.primary.main, 0.07)}`,
        })}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={2}
          sx={(theme) => ({
            px: { xs: 1.5, md: 2 },
            py: 1,
            borderBottom: `1px solid ${theme.palette.divider}`,
            background:
              theme.palette.mode === 'dark'
                ? alpha(theme.palette.common.white, 0.02)
                : `linear-gradient(180deg, ${theme.palette.background.paper} 0%, ${alpha(theme.palette.primary.main, 0.03)} 100%)`,
          })}
        >
          <AccentTitle title="Line Item Details" size="subtitle1" />
          <Button
            variant="outlined"
            size="small"
            onClick={() => setDetailsExpanded((v) => !v)}
            endIcon={detailsExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            sx={(theme) => ({
              borderRadius: 999,
              px: 2,
              flexShrink: 0,
              fontWeight: 600,
              borderColor: theme.palette.divider,
              bgcolor: 'background.paper',
              boxShadow: `0 1px 4px ${alpha(theme.palette.common.black, 0.06)}`,
            })}
          >
            {detailsExpanded ? 'Show Less' : 'View Full Details'}
          </Button>
        </Stack>

        <Box sx={{ p: 1.25 }}>
          <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} alignItems="stretch">
            <Paper
              variant="outlined"
              sx={(theme) => ({ flex: { lg: 2.2 }, borderRadius: 2.5, ...gridCellBorders(theme, { xs: 2, md: 4 }) })}
            >
              <DetailCell label="Order No" value={inspection.order_no} />
              <DetailCell label="Lot No" value={inspection.lot_no} />
              <DetailCell label="Item + Size" value={inspection.item_code} secondary={formatDimensions(inspection) || null} />
              <DetailCell label="Machine" value={inspection.machine_code} secondary={inspection.machine_name} />
            </Paper>
            {/* Produced figures - a soft green panel, two columns split by an inset divider. */}
            <Box
              sx={(theme) => ({
                flex: { lg: 1.25 },
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                alignItems: 'center',
                borderRadius: 3,
                border: `1px solid ${alpha(theme.palette.success.main, 0.28)}`,
                background:
                  theme.palette.mode === 'dark'
                    ? alpha(theme.palette.success.main, 0.12)
                    : `linear-gradient(135deg, ${alpha(theme.palette.success.light, 0.16)} 0%, ${alpha(theme.palette.success.main, 0.09)} 100%)`,
                boxShadow: `0 4px 14px ${alpha(theme.palette.success.main, 0.12)}, inset 0 1px 0 ${alpha(theme.palette.common.white, 0.6)}`,
                py: 1,
              })}
            >
              {[
                { label: 'Produced Sheets / Slits (Nos)', value: fmtNumber(inspection.quantity_produced, 0) },
                {
                  label: 'Produced Weight (KG)',
                  value: inspection.produced_weight != null ? `${fmtNumber(inspection.produced_weight)} kg` : '—',
                },
              ].map((f, i) => (
                <Box
                  key={f.label}
                  sx={(theme) => ({
                    minWidth: 0,
                    px: 2,
                    ...(i > 0 && { borderLeft: `1px solid ${alpha(theme.palette.success.dark, 0.22)}` }),
                  })}
                >
                  {/* Label may wrap to two lines (never cut off with "..."); both labels reserve two
                      lines so the two values stay level. */}
                  <Typography
                    sx={(theme) => ({
                      textTransform: 'uppercase',
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: 0.3,
                      lineHeight: 1.3,
                      minHeight: '2.6em',
                      display: 'flex',
                      alignItems: 'flex-end',
                      color: theme.palette.mode === 'dark' ? 'text.secondary' : alpha(theme.palette.grey[800], 0.85),
                    })}
                  >
                    {f.label}
                  </Typography>
                  <Typography
                    noWrap
                    sx={(theme) => ({
                      mt: 0.25,
                      fontSize: { xs: 19, md: 22 },
                      fontWeight: 800,
                      lineHeight: 1.2,
                      color: theme.palette.mode === 'dark' ? theme.palette.success.light : theme.palette.success.dark,
                    })}
                  >
                    {f.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Stack>
        </Box>

        <Collapse in={detailsExpanded}>
          <Box sx={(theme) => ({ px: { xs: 1.5, md: 2 }, pb: 1.25, pt: 0, borderTop: `1px solid ${theme.palette.divider}` })}>
            <Box sx={{ py: 1, px: 0.5 }}>
              <AccentTitle title="Other Information" size="subtitle1" />
            </Box>
            <Paper
              variant="outlined"
              sx={(theme) => ({ borderRadius: 2.5, ...gridCellBorders(theme, { xs: 2, sm: 3, md: 4, lg: 6 }) })}
            >
              {inspection.coil_no && <DetailCell label="Coil No" value={inspection.coil_no} />}
              {inspection.grade && <DetailCell label="Grade" value={inspection.grade} />}
              {inspection.coil_size && <DetailCell label="Coil Size" value={inspection.coil_size} />}
              {inspection.coil_wt != null && <DetailCell label="Coil Wt (kg)" value={fmtNumber(inspection.coil_wt)} />}
              <DetailCell label="Operator" value={inspection.operator_name || '—'} />
              <DetailCell label="Shift" value={inspection.shift_name} />
              <DetailCell label="Stage" value={STAGE_LABELS[inspection.stage] || inspection.stage} />
              <DetailCell label="Inspection Type" value={inspection.inspection_type} />
              <DetailCell label="Sample Size" value={inspection.sample_size} />
              <DetailCell label="Attempt" value={inspection.attempt_no} />
              <DetailCell label="Inspector" value={inspection.inspector_full_name} />
              <DetailCell
                label="Released to Inventory"
                value={inspection.released_to_inventory ? `Yes (${dayjs(inspection.released_at).format('DD-MMM-YYYY')})` : 'No'}
              />
            </Paper>
          </Box>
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
        <ActionBanner
          color="success"
          icon={<Inventory2Icon />}
          title={`Ready to release · ${QUALITY_STATUS_LABELS[inspection.status]}`}
          action={
            <Button
              variant="contained"
              color="success"
              startIcon={<Inventory2Icon />}
              onClick={() => release.mutate()}
              disabled={release.isPending}
              sx={{ px: 2.5, whiteSpace: 'nowrap' }}
            >
              {release.isPending ? 'Releasing...' : 'Release to Inventory'}
            </Button>
          }
        >
          Release the accepted quantity -{' '}
          <strong>{inspection.accepted_weight != null ? `${fmtNumber(inspection.accepted_weight)} kg` : 'weight not calculable'}</strong> (
          {fmtNumber(inspection.quantity_accepted ?? 0, 0)} sheets / slits) - to the Finished Goods Store when ready.
        </ActionBanner>
      )}
      {release.isError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {release.error.response?.data?.message || 'Could not release to inventory'}
        </Alert>
      )}
      {!!inspection.released_to_inventory && (
        <ActionBanner
          color="success"
          icon={<CheckCircleIcon />}
          title="Released to Finished Goods Store"
          action={
            releasedTransaction && (
              <Button
                variant="outlined"
                color="success"
                startIcon={<ReceiptLongIcon />}
                onClick={() => setViewTransactionId(releasedTransaction.id)}
                sx={{ whiteSpace: 'nowrap' }}
              >
                View Inventory Transaction
              </Button>
            )
          }
        >
          <strong>
            {releasedTransaction ? `${fmtNumber(releasedTransaction.quantity)} kg` : `${fmtNumber(inspection.quantity_accepted, 0)} sheets / slits`}
          </strong>
          {releasedTransaction ? ` (${fmtNumber(releasedTransaction.pieces ?? inspection.quantity_accepted, 0)} sheets / slits)` : ''} released
          {inspection.released_at ? ` on ${dayjs(inspection.released_at).format('DD MMM YYYY, hh:mm A')}` : ''}
          {releasedTransaction ? ` · ${releasedTransaction.transaction_no}` : ''}
        </ActionBanner>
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
        <SectionTitle
          icon={<PlaylistAddCheckIcon fontSize="small" />}
          title="Inspection Parameters"
          subtitle={paramRows.length ? `${paramRows.length} parameter${paramRows.length === 1 ? '' : 's'} checked` : undefined}
          action={
            paramRows.length > 0 && (
              <Stack direction="row" spacing={1}>
                <Chip
                  size="small"
                  label={`${paramRows.filter((r) => r.result === 'PASS').length} Pass`}
                  sx={(theme) => ({ fontWeight: 700, bgcolor: alpha(theme.palette.success.main, 0.12), color: 'success.dark' })}
                />
                <Chip
                  size="small"
                  label={`${paramRows.filter((r) => r.result === 'FAIL').length} Fail`}
                  sx={(theme) => ({
                    fontWeight: 700,
                    bgcolor: alpha(theme.palette.error.main, paramRows.some((r) => r.result === 'FAIL') ? 0.12 : 0.05),
                    color: paramRows.some((r) => r.result === 'FAIL') ? 'error.dark' : 'text.secondary',
                  })}
                />
              </Stack>
            )
          }
        />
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
        {/* Capped height: a long parameter list scrolls inside this box (header row sticky)
            instead of stretching the whole page. */}
        {paramRows.length > 0 && (
          <Box
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              overflow: 'auto',
              maxHeight: { xs: '60vh', md: 'calc(100vh - 340px)' },
            }}
          >
          <Table
            size="small"
            stickyHeader
            sx={{
              '& .MuiTableCell-stickyHeader': {
                boxShadow: (theme) => `0 2px 4px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.5 : 0.12)}`,
              },
              // Head cells already get a solid background + bold/uppercase styling from the
              // theme's MuiTableCell.head override (theme.js) - overriding it with a
              // semi-transparent action.hover here just washed that out.
              '& .MuiTableCell-root': { borderBottom: '1px solid', borderColor: 'divider', px: 2, py: 1.1 },
              '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)': { bgcolor: 'action.hover' },
              '& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-root': { borderBottom: 'none' },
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
                  <TableCell sx={{ minWidth: 180 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {row.parameterName}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ minWidth: 130 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      {CATEGORY_LABELS[row.parameterCategory]}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ fontVariantNumeric: 'tabular-nums' }}>{row.specification || '—'}</TableCell>
                  <TableCell sx={{ fontVariantNumeric: 'tabular-nums', color: 'text.secondary' }}>{row.tolerance || '—'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{row.unitOfMeasure || '—'}</TableCell>
                  <TableCell sx={{ minWidth: 140 }}>
                    {editable ? (
                      <TextField
                        size="small"
                        fullWidth
                        value={row.actualValue}
                        onChange={(e) => updateParamRow(idx, { actualValue: e.target.value })}
                      />
                    ) : (
                      <Typography
                        variant="body2"
                        fontWeight={700}
                        color={row.result === 'FAIL' ? 'error.main' : 'text.primary'}
                        sx={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {row.actualValue || '—'}
                      </Typography>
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
                      row.result && (
                        <Chip
                          size="small"
                          icon={row.result === 'PASS' ? <CheckCircleIcon /> : <CancelOutlinedIcon />}
                          label={row.result === 'PASS' ? 'Pass' : 'Fail'}
                          sx={(theme) => {
                            const c = row.result === 'PASS' ? 'success' : 'error';
                            return {
                              fontWeight: 700,
                              height: 24,
                              bgcolor: alpha(theme.palette[c].main, 0.12),
                              color: `${c}.dark`,
                              border: `1px solid ${alpha(theme.palette[c].main, 0.3)}`,
                              '& .MuiChip-icon': { color: 'inherit', fontSize: 15 },
                            };
                          }}
                        />
                      )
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
          </Box>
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
        <Paper
          variant="outlined"
          sx={(theme) => ({
            mb: 3,
            borderRadius: 3,
            overflow: 'hidden',
            bgcolor: theme.palette.mode === 'dark' ? 'background.paper' : alpha(theme.palette.primary.main, 0.025),
            boxShadow: `0 4px 18px ${alpha(theme.palette.primary.main, 0.07)}`,
          })}
        >
          <Box
            sx={(theme) => ({
              px: { xs: 1.5, md: 2 },
              py: 1,
              borderBottom: `1px solid ${theme.palette.divider}`,
              background:
                theme.palette.mode === 'dark'
                  ? alpha(theme.palette.common.white, 0.02)
                  : `linear-gradient(180deg, ${theme.palette.background.paper} 0%, ${alpha(theme.palette.primary.main, 0.03)} 100%)`,
            })}
          >
            <AccentTitle title="Quality Decision" size="subtitle1" />
          </Box>

          <Stack spacing={1.25} sx={{ p: 1.25 }}>
            <Paper variant="outlined" sx={(theme) => ({ borderRadius: 2.5, ...gridCellBorders(theme, { xs: 3 }) })}>
              <DetailCell
                label="Quantity Accepted"
                value={fmtNumber(inspection.quantity_accepted, 0)}
                valueSx={{ fontSize: 18, color: 'success.main' }}
              />
              <DetailCell
                label="Quantity Rework"
                value={fmtNumber(inspection.quantity_rework, 0)}
                valueSx={{ fontSize: 18, ...(Number(inspection.quantity_rework) > 0 && { color: 'warning.main' }) }}
              />
              <DetailCell
                label="Quantity Rejected"
                value={fmtNumber(inspection.quantity_rejected, 0)}
                valueSx={{ fontSize: 18, ...(Number(inspection.quantity_rejected) > 0 && { color: 'error.main' }) }}
              />
            </Paper>

            <Paper variant="outlined" sx={(theme) => ({ borderRadius: 2.5, ...gridCellBorders(theme, { xs: 1, sm: 2, md: 3, lg: 5 }) })}>
              <DetailCell label="Rejection Reason" value={inspection.rejection_reason || '—'} />
              <DetailCell label="Root Cause" value={inspection.root_cause || '—'} />
              <DetailCell label="Corrective Action" value={inspection.corrective_action || '—'} />
              <DetailCell label="Preventive Action" value={inspection.preventive_action || '—'} />
              <DetailCell label="Remarks" value={inspection.remarks || '—'} />
            </Paper>

            {inspection.capa && (
              <>
                <Box sx={{ pt: 0.5, px: 0.5 }}>
                  <AccentTitle title="CAPA" size="subtitle1" />
                </Box>
                <Paper variant="outlined" sx={(theme) => ({ borderRadius: 2.5, ...gridCellBorders(theme, { xs: 1, sm: 2, md: 3, lg: 5 }) })}>
                  <DetailCell label="Corrective Action" value={inspection.capa.corrective_action || '—'} />
                  <DetailCell label="Preventive Action" value={inspection.capa.preventive_action || '—'} />
                  <DetailCell label="Owner" value={inspection.capa.owner_name || '—'} />
                  <DetailCell
                    label="Due Date"
                    value={inspection.capa.due_date ? dayjs(inspection.capa.due_date).format('DD MMM YYYY') : '—'}
                  />
                  <DetailCell label="Status" value={inspection.capa.status || '—'} />
                </Paper>
              </>
            )}
          </Stack>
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
              kgPerPiece={
                Number(inspection.produced_weight) > 0 && Number(inspection.quantity_produced) > 0
                  ? Number(inspection.produced_weight) / Number(inspection.quantity_produced)
                  : null
              }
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
