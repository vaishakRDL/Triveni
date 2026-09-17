import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
  useWarehouses,
  useAllWarehouseLocations,
  useCreateWarehouse,
  useUpdateWarehouse,
  useSetWarehouseActive,
  useCreateWarehouseLocation,
  useUpdateWarehouseLocation,
  useSetWarehouseLocationActive,
} from '../../hooks/useInventory';

function WarehouseFormDialog({ open, onClose, warehouse }) {
  const createWarehouse = useCreateWarehouse();
  const updateWarehouse = useUpdateWarehouse();
  const isEdit = !!warehouse;
  const [form, setForm] = useState({ warehouseCode: '', warehouseName: '' });

  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setForm(
      isEdit
        ? { warehouseCode: warehouse.warehouse_code, warehouseName: warehouse.warehouse_name }
        : { warehouseCode: '', warehouseName: '' }
    );
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const mutation = isEdit ? updateWarehouse : createWarehouse;
  const submit = async () => {
    if (isEdit) {
      await updateWarehouse.mutateAsync({ id: warehouse.id, ...form });
    } else {
      await createWarehouse.mutateAsync(form);
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Warehouse' : 'New Warehouse'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Warehouse Code"
            required
            disabled={isEdit}
            helperText={isEdit ? 'Warehouse code cannot be changed once created' : undefined}
            value={form.warehouseCode}
            onChange={(e) => setForm((f) => ({ ...f, warehouseCode: e.target.value }))}
          />
          <TextField
            label="Warehouse Name"
            required
            value={form.warehouseName}
            onChange={(e) => setForm((f) => ({ ...f, warehouseName: e.target.value }))}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!form.warehouseCode || !form.warehouseName || mutation.isPending}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function LocationFormDialog({ open, onClose, warehouses, location }) {
  const createLocation = useCreateWarehouseLocation();
  const updateLocation = useUpdateWarehouseLocation();
  const isEdit = !!location;
  const [form, setForm] = useState({ warehouseId: '', locationCode: '', locationName: '' });

  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setForm(
      isEdit
        ? { warehouseId: location.warehouse_id, locationCode: location.location_code, locationName: location.location_name || '' }
        : { warehouseId: warehouses?.[0]?.id || '', locationCode: '', locationName: '' }
    );
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const mutation = isEdit ? updateLocation : createLocation;
  const submit = async () => {
    if (isEdit) {
      await updateLocation.mutateAsync({ locationId: location.id, locationCode: form.locationCode, locationName: form.locationName || null });
    } else {
      await createLocation.mutateAsync({ warehouseId: form.warehouseId, locationCode: form.locationCode, locationName: form.locationName || null });
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Location' : 'New Location'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            label="Warehouse"
            required
            disabled={isEdit}
            helperText={isEdit ? 'A location cannot be moved to a different warehouse' : undefined}
            value={form.warehouseId}
            onChange={(e) => setForm((f) => ({ ...f, warehouseId: e.target.value }))}
          >
            {warehouses?.map((w) => (
              <MenuItem key={w.id} value={w.id}>
                {w.warehouse_name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Location Code"
            required
            placeholder="e.g. RACK-A-01"
            value={form.locationCode}
            onChange={(e) => setForm((f) => ({ ...f, locationCode: e.target.value }))}
          />
          <TextField
            label="Location Name"
            placeholder="e.g. Rack A, Bin 01"
            value={form.locationName}
            onChange={(e) => setForm((f) => ({ ...f, locationName: e.target.value }))}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!form.warehouseId || !form.locationCode || mutation.isPending}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Warehouse + Location master - lives under Configuration alongside the other master-data tabs.
 * Phase 1 seeds one warehouse/location; this is where more get added as the business actually
 * needs them, rather than a UI built ahead of that need. Both tables share the same
 * Edit/Deactivate/Activate action pattern every other Configuration tab uses. */
export default function WarehouseMaster() {
  const [warehouseFormOpen, setWarehouseFormOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState(null);
  const [deactivatingWarehouse, setDeactivatingWarehouse] = useState(null);

  const [locationFormOpen, setLocationFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [deactivatingLocation, setDeactivatingLocation] = useState(null);

  const { data: warehouses, isLoading: warehousesLoading } = useWarehouses({ activeOnly: false });
  const { data: locations, isLoading: locationsLoading } = useAllWarehouseLocations({ activeOnly: false });
  const setWarehouseActive = useSetWarehouseActive();
  const setLocationActive = useSetWarehouseLocationActive();

  const openCreateWarehouse = () => {
    setEditingWarehouse(null);
    setWarehouseFormOpen(true);
  };
  const openEditWarehouse = (row) => {
    setEditingWarehouse(row);
    setWarehouseFormOpen(true);
  };
  const activateWarehouse = (row) => setWarehouseActive.mutate({ id: row.id, isActive: true });
  const confirmDeactivateWarehouse = async () => {
    await setWarehouseActive.mutateAsync({ id: deactivatingWarehouse.id, isActive: false });
    setDeactivatingWarehouse(null);
  };

  const openCreateLocation = () => {
    setEditingLocation(null);
    setLocationFormOpen(true);
  };
  const openEditLocation = (row) => {
    setEditingLocation(row);
    setLocationFormOpen(true);
  };
  const activateLocation = (row) => setLocationActive.mutate({ locationId: row.id, isActive: true });
  const confirmDeactivateLocation = async () => {
    await setLocationActive.mutateAsync({ locationId: deactivatingLocation.id, isActive: false });
    setDeactivatingLocation(null);
  };

  const warehouseColumns = [
    { key: 'warehouse_code', label: 'Warehouse Code' },
    { key: 'warehouse_name', label: 'Warehouse Name' },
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
            <IconButton size="small" onClick={() => openEditWarehouse(row)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {row.is_active ? (
            <Tooltip title="Deactivate">
              <IconButton size="small" color="error" onClick={() => setDeactivatingWarehouse(row)}>
                <BlockIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip title="Activate">
              <IconButton size="small" color="success" onClick={() => activateWarehouse(row)}>
                <CheckCircleOutlineIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  const locationColumns = [
    { key: 'warehouse_name', label: 'Warehouse', render: (row) => `${row.warehouse_name} (${row.warehouse_code})` },
    { key: 'location_code', label: 'Location Code' },
    { key: 'location_name', label: 'Location Name', render: (row) => row.location_name || '—' },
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
            <IconButton size="small" onClick={() => openEditLocation(row)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {row.is_active ? (
            <Tooltip title="Deactivate">
              <IconButton size="small" color="error" onClick={() => setDeactivatingLocation(row)}>
                <BlockIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip title="Activate">
              <IconButton size="small" color="success" onClick={() => activateLocation(row)}>
                <CheckCircleOutlineIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Warehouses & Locations"
        subtitle="Where Finished Goods stock physically lives - referenced by every stock movement"
        actions={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={openCreateWarehouse}>
              New Warehouse
            </Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateLocation}>
              New Location
            </Button>
          </Stack>
        }
      />

      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
        Warehouses
      </Typography>
      <DataTable columns={warehouseColumns} rows={warehouses} loading={warehousesLoading} emptyMessage="No warehouses configured yet" />

      <Typography variant="subtitle1" fontWeight={700} sx={{ mt: 4, mb: 1.5 }}>
        Locations
      </Typography>
      <DataTable columns={locationColumns} rows={locations} loading={locationsLoading} emptyMessage="No locations configured yet" />

      <WarehouseFormDialog open={warehouseFormOpen} onClose={() => setWarehouseFormOpen(false)} warehouse={editingWarehouse} />
      <LocationFormDialog open={locationFormOpen} onClose={() => setLocationFormOpen(false)} warehouses={warehouses} location={editingLocation} />

      <ConfirmDialog
        open={!!deactivatingWarehouse}
        title="Deactivate Warehouse"
        message={`Deactivate "${deactivatingWarehouse?.warehouse_name}"? Its locations stay as they are and can still be deactivated individually, but this warehouse will no longer be selectable for new locations.`}
        confirmLabel="Deactivate"
        danger
        loading={setWarehouseActive.isPending}
        onConfirm={confirmDeactivateWarehouse}
        onClose={() => setDeactivatingWarehouse(null)}
      />

      <ConfirmDialog
        open={!!deactivatingLocation}
        title="Deactivate Location"
        message={`Deactivate "${deactivatingLocation?.location_code}"? It will no longer be selectable for new stock movements.`}
        confirmLabel="Deactivate"
        danger
        loading={setLocationActive.isPending}
        onConfirm={confirmDeactivateLocation}
        onClose={() => setDeactivatingLocation(null)}
      />
    </Box>
  );
}
