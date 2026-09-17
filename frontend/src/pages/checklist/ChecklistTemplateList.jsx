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
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import AssignMachinesDialog from '../../components/checklist/AssignMachinesDialog';
import { getChecklistTemplate } from '../../api/checklistTemplate.api';
import { useChecklistTemplates, useDeleteChecklistTemplate, useUpdateChecklistTemplate } from '../../hooks/useChecklistTemplates';

const FREQUENCY_COLORS = { DAILY: 'info', WEEKLY: 'secondary', MONTHLY: 'warning' };

const TEMPLATE_COLUMNS = (onAssign, onDeactivate, onActivate, navigate) => [
  { key: 'title', label: 'Title' },
  { key: 'department', label: 'Department', render: (row) => row.department || '—' },
  {
    key: 'frequency',
    label: 'Frequency',
    render: (row) => <Chip size="small" label={row.frequency} color={FREQUENCY_COLORS[row.frequency]} />,
  },
  { key: 'question_count', label: 'Questions' },
  { key: 'machine_count', label: 'Machines Assigned' },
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
        <Tooltip title="Assign Machines">
          <IconButton size="small" onClick={() => onAssign(row.id)}>
            <GroupAddIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Edit">
          <IconButton size="small" onClick={() => navigate(`/checklist-templates/${row.id}/edit`)}>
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
          <Tooltip title="Activate">
            <IconButton size="small" color="success" onClick={() => onActivate(row)}>
              <CheckCircleOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
    ),
  },
];

export default function ChecklistTemplateList() {
  const navigate = useNavigate();
  const [assigningId, setAssigningId] = useState(null);
  const [deletingTemplate, setDeletingTemplate] = useState(null);

  const { data: templates, isLoading } = useChecklistTemplates({ activeOnly: false });
  const deleteTemplate = useDeleteChecklistTemplate();
  const updateTemplate = useUpdateChecklistTemplate();

  const confirmDelete = async () => {
    await deleteTemplate.mutateAsync(deletingTemplate.id);
    setDeletingTemplate(null);
  };

  // PUT /checklist-templates/:id replaces the whole template (title/department/frequency +
  // its full question set - see checklistTemplate.validator.js), so reactivating means fetching
  // the current template first and resending it unchanged with isActive back to true, same as
  // every other list-row Activate action in Configuration, just with an extra round trip for the
  // question list this one carries.
  const activate = async (row) => {
    const full = await getChecklistTemplate(row.id);
    await updateTemplate.mutateAsync({
      id: row.id,
      payload: {
        title: full.title,
        department: full.department,
        frequency: full.frequency,
        isActive: true,
        questions: full.questions.map((q) => ({
          id: q.id,
          questionText: q.question_text,
          responseType: q.response_type,
          dropdownOptions: q.dropdown_options,
          isMandatory: q.is_mandatory,
        })),
      },
    });
  };

  return (
    <Box>
      <PageHeader
        title="Checklist Templates"
        subtitle="Inspection/maintenance checklists, assignable to one or more machines"
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/checklist-templates/new')}>
            New Template
          </Button>
        }
      />

      <DataTable
        columns={TEMPLATE_COLUMNS(setAssigningId, setDeletingTemplate, activate, navigate)}
        rows={templates}
        loading={isLoading}
        emptyMessage="No checklist templates yet"
        onRowClick={(row) => navigate(`/checklist-templates/${row.id}/edit`)}
      />

      {assigningId && <AssignMachinesDialog templateId={assigningId} onClose={() => setAssigningId(null)} />}

      <ConfirmDialog
        open={!!deletingTemplate}
        title="Deactivate Checklist Template"
        message={`Deactivate "${deletingTemplate?.title}"? It will no longer appear on any assigned machine, but existing submission history is kept, and it can be reactivated later.`}
        confirmLabel="Deactivate"
        danger
        loading={deleteTemplate.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeletingTemplate(null)}
      />
    </Box>
  );
}
