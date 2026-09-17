import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { getInspectionPlan } from '../../api/qualityInspectionPlan.api';
import { useInspectionPlans, useDeleteInspectionPlan, useUpdateInspectionPlan } from '../../hooks/useQualityInspectionPlans';

const TYPE_COLORS = { INCOMING: 'secondary', IN_PROCESS: 'info', FINAL: 'success' };
const TYPE_LABELS = { INCOMING: 'Incoming', IN_PROCESS: 'In-Process', FINAL: 'Final' };

const PLAN_COLUMNS = (onDeactivate, onActivate, navigate) => [
  { key: 'plan_name', label: 'Plan Name' },
  { key: 'customer_name', label: 'Customer', render: (row) => row.customer_name || <em>Any customer</em> },
  { key: 'item_code', label: 'Item Code', render: (row) => row.item_code || <em>Generic (any item)</em> },
  {
    key: 'inspection_type',
    label: 'Inspection Type',
    render: (row) => <Chip size="small" label={TYPE_LABELS[row.inspection_type]} color={TYPE_COLORS[row.inspection_type]} />,
  },
  { key: 'sample_size', label: 'Sample Size' },
  { key: 'parameter_count', label: 'Parameters' },
  {
    key: 'is_active',
    label: 'Status',
    render: (row) => <StatusBadge status={row.is_active ? 'Active' : 'Inactive'} />,
  },
  {
    key: 'actions',
    label: '',
    render: (row) => (
      <Stack direction="row" spacing={0.5} onClick={(e) => e.stopPropagation()}>
        <Tooltip title="Edit">
          <IconButton size="small" onClick={() => navigate(`/quality/inspection-plans/${row.id}/edit`)}>
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        {row.is_active ? (
          <Tooltip title="Deactivate">
            <IconButton size="small" color="error" onClick={() => onDeactivate(row)}>
              <BlockIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip title={row.customer_id && row.item_code ? 'Activate' : 'Edit this plan to add a customer/item before it can be reactivated'}>
            <span>
              <IconButton size="small" color="success" disabled={!row.customer_id || !row.item_code} onClick={() => onActivate(row)}>
                <CheckCircleOutlineIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Stack>
    ),
  },
];

/** Configurable inspection parameters per item (or a generic default plan) - lives as a
 * Configuration tab, mirroring how Checklist Templates and Downtime Reasons are both managed
 * there rather than as their own top-level nav entries. */
export default function InspectionPlanList() {
  const navigate = useNavigate();
  const [deletingPlan, setDeletingPlan] = useState(null);

  const { data: plans, isLoading } = useInspectionPlans({ activeOnly: false });
  const deletePlan = useDeleteInspectionPlan();
  const updatePlan = useUpdateInspectionPlan();

  const confirmDelete = async () => {
    await deletePlan.mutateAsync(deletingPlan.id);
    setDeletingPlan(null);
  };

  // PUT /quality-inspection-plans/:id replaces the whole plan (header fields + its full parameter
  // set, and requires a customer + item - see qualityInspectionPlan.validator.js), so reactivating
  // means fetching the current plan first and resending it unchanged with isActive back to true.
  // Legacy plans predating customer_id (see InspectionPlanBuilder.jsx) can't go through this
  // shortcut - the Activate button is disabled for those and points at Edit instead, same
  // constraint that page already enforces.
  const activate = async (row) => {
    const full = await getInspectionPlan(row.id);
    await updatePlan.mutateAsync({
      id: row.id,
      payload: {
        planName: full.plan_name,
        customerId: full.customer_id,
        itemCode: full.item_code,
        inspectionType: full.inspection_type,
        sampleSize: full.sample_size,
        isActive: true,
        parameters: full.parameters.map((p) => ({
          id: p.id,
          parameterName: p.parameter_name,
          parameterCategory: p.parameter_category,
          specification: p.specification,
          tolerance: p.tolerance,
          unitOfMeasure: p.unit_of_measure,
          isMandatory: p.is_mandatory,
        })),
      },
    });
  };

  return (
    <Box>
      <PageHeader
        title="Inspection Plans"
        subtitle="Configurable inspection parameters per customer + item, matched automatically when an inspection starts"
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/quality/inspection-plans/new')}>
            New Plan
          </Button>
        }
      />

      <DataTable
        columns={PLAN_COLUMNS(setDeletingPlan, activate, navigate)}
        rows={plans}
        loading={isLoading}
        emptyMessage="No inspection plans yet"
        onRowClick={(row) => navigate(`/quality/inspection-plans/${row.id}/edit`)}
      />

      <ConfirmDialog
        open={!!deletingPlan}
        title="Deactivate Inspection Plan"
        message={`Deactivate "${deletingPlan?.plan_name}"? It will no longer be matched for new inspections, but past inspections that used it are unaffected.`}
        confirmLabel="Deactivate"
        danger
        loading={deletePlan.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeletingPlan(null)}
      />
    </Box>
  );
}
