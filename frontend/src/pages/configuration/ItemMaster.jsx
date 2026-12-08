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
import { useItems, useCreateItem, useUpdateItem, useDeleteItem } from '../../hooks/useMasters';
import { dimensionColumns, dimensionPayload } from '../../utils/dimensions';

const emptyForm = { itemCode: '', thick: '', width: '', length: '', itemName: '', uom: 'PCS' };
const toField = (v) => (v == null ? '' : String(Number(v)));

const ITEM_COLUMNS = (onEdit, onDeactivate, onActivate) => [
  { key: 'item_code', label: 'Item Code', render: (row) => <Typography variant="body2" fontWeight={600}>{row.item_code}</Typography> },
  { key: 'item_name', label: 'Item Name' },
  ...dimensionColumns(),
  { key: 'uom', label: 'UOM' },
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

function ItemFormDialog({ open, onClose, item }) {
  const isEdit = !!item;
  const createItem = useCreateItem();
  const updateItem = useUpdateItem();

  const [form, setForm] = useState(emptyForm);
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setForm(
      isEdit
        ? {
            itemCode: item.item_code,
            thick: toField(item.thick),
            width: toField(item.width),
            length: toField(item.length),
            itemName: item.item_name,
            uom: item.uom || 'PCS',
          }
        : emptyForm
    );
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const mutation = isEdit ? updateItem : createItem;
  const canSubmit = isEdit ? form.itemName.trim().length > 0 : form.itemCode.trim().length > 0 && form.itemName.trim().length > 0;

  const submit = async () => {
    const payload = {
      itemName: form.itemName.trim(),
      uom: form.uom.trim() || 'PCS',
    };
    if (isEdit) {
      await updateItem.mutateAsync({ id: item.id, payload: { ...payload, isActive: item.is_active } });
    } else {
      await createItem.mutateAsync({ ...payload, itemCode: form.itemCode.trim(), ...dimensionPayload(form) });
    }
    onClose();
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Item' : 'New Item'}
      onSubmit={submit}
      submitLabel={isEdit ? 'Save Changes' : 'Create Item'}
      canSubmit={canSubmit}
      loading={mutation.isPending}
      error={mutation.isError && (mutation.error.response?.data?.message || 'Could not save item')}
    >
      <TextField
        label="Item Code"
        required
        autoFocus={!isEdit}
        disabled={isEdit}
        helperText={isEdit ? 'Item code cannot be changed once created' : undefined}
        value={form.itemCode}
        onChange={(e) => setForm((f) => ({ ...f, itemCode: e.target.value }))}
      />
      <Stack direction="row" spacing={2}>
        {[
          ['thick', 'Thick (mm)'],
          ['width', 'Width (mm)'],
          ['length', 'Length (mm)'],
        ].map(([key, label]) => (
          <TextField
            key={key}
            label={label}
            type="number"
            disabled={isEdit}
            placeholder={key === 'length' ? 'Coil' : undefined}
            value={form[key]}
            onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
            sx={{ flex: 1 }}
          />
        ))}
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ mt: -1 }}>
        {isEdit ? 'Dimensions cannot be changed once created' : 'Optional - leave blank if this item has no size variant; blank Length = coil'}
      </Typography>
      <TextField
        label="Item Name"
        required
        autoFocus={isEdit}
        value={form.itemName}
        onChange={(e) => setForm((f) => ({ ...f, itemName: e.target.value }))}
      />
      <TextField label="UOM" value={form.uom} onChange={(e) => setForm((f) => ({ ...f, uom: e.target.value }))} />
    </FormDialog>
  );
}

export default function ItemMaster() {
  const [filters, setFilters] = useState({ page: 1, pageSize: 25, search: '' });
  const update = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deactivating, setDeactivating] = useState(null);

  const { data, isLoading } = useItems({ ...filters, search: filters.search || undefined, activeOnly: false });
  const deleteItem = useDeleteItem();
  const activateItem = useUpdateItem();

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (row) => {
    setEditing(row);
    setFormOpen(true);
  };

  const confirmDeactivate = async () => {
    await deleteItem.mutateAsync(deactivating.id);
    setDeactivating(null);
  };

  // DELETE only ever soft-deactivates (see item.repository.js#deactivate) - reactivating just
  // re-sends the same item through the ordinary update endpoint with isActive back to 1.
  const activate = (row) =>
    activateItem.mutate({
      id: row.id,
      payload: {
        itemName: row.item_name,
        uom: row.uom,
        itemGroup: row.item_group,
        defaultProductionRate: row.default_production_rate,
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
          New Item
        </Button>
      </FilterBar>

      <DataTable
        columns={ITEM_COLUMNS(openEdit, setDeactivating, activate)}
        rows={data?.data}
        meta={data?.meta}
        loading={isLoading}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize, page: 1 })}
        emptyMessage="No items yet"
        fillHeight
      />

      <ItemFormDialog open={formOpen} onClose={() => setFormOpen(false)} item={editing} />

      <ConfirmDialog
        open={!!deactivating}
        title="Deactivate Item"
        message={`Deactivate "${deactivating?.item_code}"? It will no longer appear in active item pickers, but existing history keeps it, and it can be reactivated later.`}
        confirmLabel="Deactivate"
        danger
        loading={deleteItem.isPending}
        onConfirm={confirmDeactivate}
        onClose={() => setDeactivating(null)}
      />
    </Box>
  );
}
