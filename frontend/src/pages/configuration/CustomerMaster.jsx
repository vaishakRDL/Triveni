import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import FilterBar from '../../components/common/FilterBar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import FormDialog from '../../components/common/FormDialog';
import { useCustomers, useCreateCustomer, useUpdateCustomer, useDeleteCustomer } from '../../hooks/useCustomers';

const emptyForm = { customerCode: '', customerName: '', contactPerson: '', phone: '', email: '', address: '' };

const CUSTOMER_COLUMNS = (onEdit, onDeactivate, onActivate) => [
  { key: 'customer_code', label: 'Customer Code', render: (row) => <Typography variant="body2" fontWeight={600}>{row.customer_code}</Typography> },
  { key: 'customer_name', label: 'Customer Name', render: (row) => row.customer_name?.trim() || '—' },
  { key: 'contact_person', label: 'Contact', render: (row) => row.contact_person || '—' },
  { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
  { key: 'email', label: 'Email', render: (row) => row.email || '—' },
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
          <IconButton size="small" onClick={() => onEdit(row)}>
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        {row.is_active ? (
          <Tooltip title="Deactivate">
            <IconButton size="small" color="error" onClick={() => onDeactivate(row)}>
              <DeleteIcon fontSize="small" />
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

function CustomerFormDialog({ open, onClose, customer }) {
  const isEdit = !!customer;
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();

  const [form, setForm] = useState(emptyForm);
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setForm(
      isEdit
        ? {
            customerCode: customer.customer_code,
            customerName: customer.customer_name,
            contactPerson: customer.contact_person || '',
            phone: customer.phone || '',
            email: customer.email || '',
            address: customer.address || '',
          }
        : emptyForm
    );
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const mutation = isEdit ? updateCustomer : createCustomer;
  const canSubmit = isEdit
    ? form.customerName.trim().length > 0
    : /^[A-Z0-9][A-Z0-9_-]{0,49}$/.test(form.customerCode) && form.customerName.trim().length > 0;

  const submit = async () => {
    const payload = {
      customerName: form.customerName.trim(),
      contactPerson: form.contactPerson.trim() || undefined,
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      address: form.address.trim() || undefined,
    };
    if (isEdit) {
      await updateCustomer.mutateAsync({ id: customer.id, payload: { ...payload, isActive: customer.is_active } });
    } else {
      await createCustomer.mutateAsync({ ...payload, customerCode: form.customerCode.trim() });
    }
    onClose();
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Customer' : 'New Customer'}
      onSubmit={submit}
      submitLabel={isEdit ? 'Save Changes' : 'Create Customer'}
      canSubmit={canSubmit}
      loading={mutation.isPending}
      error={mutation.isError && (mutation.error.response?.data?.message || 'Could not save customer')}
    >
      <TextField
        label="Customer Code"
        required
        autoFocus={!isEdit}
        disabled={isEdit}
        placeholder="e.g. CUST001"
        helperText={isEdit ? 'Customer code cannot be changed once created' : 'Uppercase letters, numbers, underscores or hyphens'}
        value={form.customerCode}
        onChange={(e) => setForm((f) => ({ ...f, customerCode: e.target.value.toUpperCase() }))}
      />
      <TextField
        label="Customer Name"
        required
        autoFocus={isEdit}
        value={form.customerName}
        onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
      />
      <TextField label="Contact Person" value={form.contactPerson} onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))} />
      <TextField label="Phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
      <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
      <TextField label="Address" multiline rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
    </FormDialog>
  );
}

export default function CustomerMaster() {
  const [filters, setFilters] = useState({ page: 1, pageSize: 25, search: '' });
  const update = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deactivating, setDeactivating] = useState(null);

  const { data, isLoading } = useCustomers({ ...filters, search: filters.search || undefined, activeOnly: false });
  const deleteCustomer = useDeleteCustomer();
  const activateCustomer = useUpdateCustomer();

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (row) => {
    setEditing(row);
    setFormOpen(true);
  };

  const confirmDeactivate = async () => {
    await deleteCustomer.mutateAsync(deactivating.id);
    setDeactivating(null);
  };

  // DELETE only ever soft-deactivates (see customer.repository.js#deactivate) - reactivating just
  // re-sends the same customer through the ordinary update endpoint with isActive back to 1.
  const activate = (row) =>
    activateCustomer.mutate({
      id: row.id,
      payload: {
        customerName: row.customer_name,
        contactPerson: row.contact_person,
        phone: row.phone,
        email: row.email,
        address: row.address,
        isActive: 1,
      },
    });

  return (
    // Fills the Masters tab area (MasterPage.jsx) - search stays put, only the grid's rows scroll.
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <FilterBar>
        <TextField
          label="Search"
          placeholder="Code or name"
          size="small"
          value={filters.search}
          onChange={(e) => update({ search: e.target.value })}
          sx={{ minWidth: 240 }}
        />
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate} sx={{ ml: { sm: 'auto' } }}>
          New Customer
        </Button>
      </FilterBar>

      <DataTable
        columns={CUSTOMER_COLUMNS(openEdit, setDeactivating, activate)}
        rows={data?.data}
        meta={data?.meta}
        loading={isLoading}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize, page: 1 })}
        emptyMessage="No customers yet"
        fillHeight
      />

      <CustomerFormDialog open={formOpen} onClose={() => setFormOpen(false)} customer={editing} />

      <ConfirmDialog
        open={!!deactivating}
        title="Deactivate Customer"
        message={`Deactivate "${deactivating?.customer_name}"? It will no longer appear in active customer pickers, but existing history keeps it, and it can be reactivated later.`}
        confirmLabel="Deactivate"
        danger
        loading={deleteCustomer.isPending}
        onConfirm={confirmDeactivate}
        onClose={() => setDeactivating(null)}
      />
    </Box>
  );
}
