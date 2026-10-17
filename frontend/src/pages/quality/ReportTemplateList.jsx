import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { previewReportTemplate } from '../../api/qualityReportTemplate.api';
import { useReportTemplates, useDeleteReportTemplate } from '../../hooks/useQualityReportTemplates';

const TEMPLATE_COLUMNS = (onDelete, onPreview, navigate) => [
  { key: 'template_name', label: 'Template Name' },
  {
    key: 'machine_name',
    label: 'Machine',
    render: (row) => (row.machine_id ? `${row.machine_code} - ${row.machine_name}` : <em>Default (all machines)</em>),
  },
  { key: 'report_type', label: 'Report Type' },
  { key: 'is_active', label: 'Status', render: (row) => <StatusBadge status={row.is_active ? 'Active' : 'Inactive'} /> },
  {
    key: 'actions',
    label: '',
    render: (row) => (
      <Stack direction="row" spacing={0.5} onClick={(e) => e.stopPropagation()}>
        <Tooltip title="Preview PDF">
          <IconButton size="small" onClick={() => onPreview(row)}>
            <VisibilityIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Edit">
          <IconButton size="small" onClick={() => navigate(`/quality/report-templates/${row.id}/edit`)}>
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={row.machine_id ? 'Delete' : 'The default template cannot be deleted'}>
          <span>
            <IconButton size="small" color="error" disabled={!row.machine_id} onClick={() => onDelete(row)}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    ),
  },
];

/** Which Quality Report layout a machine gets when an inspection PDF for it is downloaded - see
 * qualityReportTemplate.repository.js#resolveTemplate. Lives as a Masters tab, same as Inspection
 * Plans, Customers, Items and Machines itself. */
export default function ReportTemplateList() {
  const navigate = useNavigate();
  const [deletingTemplate, setDeletingTemplate] = useState(null);

  const { data: templates, isLoading } = useReportTemplates();
  const deleteTemplate = useDeleteReportTemplate();

  const confirmDelete = async () => {
    await deleteTemplate.mutateAsync(deletingTemplate.id);
    setDeletingTemplate(null);
  };

  return (
    <Box>
      <PageHeader
        title="Quality Report Templates"
        subtitle="Controls the layout of a machine's downloaded Quality Inspection Report PDF - each machine can have its own"
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/quality/report-templates/new')}>
            New Template
          </Button>
        }
      />

      <DataTable
        columns={TEMPLATE_COLUMNS(setDeletingTemplate, (row) => previewReportTemplate(row.machine_id, row.layout_json), navigate)}
        rows={templates}
        loading={isLoading}
        emptyMessage="No report templates yet"
        onRowClick={(row) => navigate(`/quality/report-templates/${row.id}/edit`)}
      />

      <ConfirmDialog
        open={!!deletingTemplate}
        title="Delete Report Template"
        message={`Delete "${deletingTemplate?.template_name}"? Inspections for this machine will fall back to the default report layout.`}
        confirmLabel="Delete"
        danger
        loading={deleteTemplate.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeletingTemplate(null)}
      />
    </Box>
  );
}
