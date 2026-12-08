import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import FormDialog from '../../components/common/FormDialog';
import DataTable from '../../components/common/DataTable';
import { useCustomers } from '../../hooks/useCustomers';
import { useItems } from '../../hooks/useMasters';
import { useMappedItems, useReplaceMappedItems } from '../../hooks/useCustomerItemMapping';
import { formatDimensions } from '../../utils/dimensions';

const ITEM_LABEL = (item) => `${item.item_code}${formatDimensions(item) ? ` (${formatDimensions(item)})` : ''} - ${item.item_name}`;

/** Multi-select over the Items master, search-as-you-type same as ItemSizeField - the catalog can
 * be large, so this never loads the whole thing at once. Pre-checked with whatever's currently
 * mapped; Save replaces the customer's whole mapped-item set in one call (same "replace the whole
 * set" semantics as Role Permissions / Assign Machines elsewhere in this app). */
function ManageItemsDialog({ customerId, currentItems, onClose }) {
  const [search, setSearch] = useState('');
  const { data } = useItems({ search, pageSize: 20 });
  const options = useMemo(() => data?.data || [], [data]);
  const replaceMutation = useReplaceMappedItems(customerId);

  const [selected, setSelected] = useState(() =>
    currentItems.map((r) => ({ id: r.item_id, item_code: r.item_code, item_name: r.item_name, thick: r.thick, width: r.width, length: r.length, uom: r.uom }))
  );

  // The Autocomplete's own option list only ever holds the current search page - merge in
  // whatever's already selected so previously-picked items still render correctly as chips even
  // after the search text moves on to something else.
  const mergedOptions = useMemo(() => {
    const byId = new Map(options.map((o) => [o.id, o]));
    selected.forEach((s) => {
      if (!byId.has(s.id)) byId.set(s.id, s);
    });
    return [...byId.values()];
  }, [options, selected]);

  const save = async () => {
    await replaceMutation.mutateAsync(selected.map((s) => s.id));
    onClose();
  };

  return (
    <FormDialog
      open
      onClose={onClose}
      title="Manage Mapped Items"
      maxWidth="sm"
      onSubmit={save}
      submitLabel="Save"
      loading={replaceMutation.isPending}
      error={replaceMutation.isError && (replaceMutation.error.response?.data?.message || 'Could not save mapping')}
    >
      <Autocomplete
        multiple
        options={mergedOptions}
        value={selected}
        isOptionEqualToValue={(opt, val) => opt.id === val.id}
        getOptionLabel={ITEM_LABEL}
        filterOptions={(x) => x}
        onInputChange={(e, value) => setSearch(value)}
        onChange={(e, value) => setSelected(value)}
        renderTags={(value, getTagProps) =>
          value.map((opt, index) => <Chip label={ITEM_LABEL(opt)} size="small" {...getTagProps({ index })} key={opt.id} />)
        }
        renderInput={(params) => <TextField {...params} label="Items" placeholder="Search by item code or name" />}
      />
    </FormDialog>
  );
}

export default function CustomerItemMapping() {
  const [customerSearch, setCustomerSearch] = useState('');
  const [customer, setCustomer] = useState(null);
  const { data: customerData } = useCustomers({ search: customerSearch, pageSize: 20, activeOnly: true });
  const customerOptions = customerData?.data || [];

  const { data: mappedItems, isLoading } = useMappedItems(customer?.id);
  const replaceMutation = useReplaceMappedItems(customer?.id);
  const [manageOpen, setManageOpen] = useState(false);

  const removeItem = (itemId) => {
    const remaining = mappedItems.filter((r) => r.item_id !== itemId).map((r) => r.item_id);
    replaceMutation.mutate(remaining);
  };

  const columns = [
    {
      key: 'item_code',
      label: 'Item',
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>
            {row.item_code}
          </Typography>
          {formatDimensions(row) && (
            <Typography variant="caption" color="text.secondary">
              Size: {formatDimensions(row)}
            </Typography>
          )}
        </Box>
      ),
    },
    { key: 'item_name', label: 'Item Name' },
    { key: 'uom', label: 'UOM' },
    {
      key: 'actions',
      label: '',
      render: (row) => (
        <Tooltip title="Remove">
          <IconButton size="small" color="error" onClick={() => removeItem(row.item_id)} disabled={replaceMutation.isPending}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Pick a customer to see and manage the items mapped to them - reference only, nothing else in the app is restricted by this
        mapping yet.
      </Typography>

      <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
        <Autocomplete
          options={customerOptions}
          value={customer}
          isOptionEqualToValue={(opt, val) => opt.id === val.id}
          // Name only (customer code hidden); falls back to the code only for a customer with a blank name.
          getOptionLabel={(opt) => opt.customer_name?.trim() || opt.customer_code}
          // Keyed by id - several customers share a name across divisions (SSD-/TRD- codes) and MUI
          // keys options by label by default, which would collide.
          renderOption={(props, opt) => (
            <li {...props} key={opt.id}>
              {opt.customer_name?.trim() || opt.customer_code}
            </li>
          )}
          filterOptions={(x) => x}
          onInputChange={(e, value) => setCustomerSearch(value)}
          onChange={(e, value) => setCustomer(value)}
          renderInput={(params) => <TextField {...params} label="Customer" placeholder="Search by code or name" sx={{ maxWidth: 420 }} />}
        />
      </Paper>

      {!customer ? (
        <Alert severity="info">Select a customer above to view and manage their mapped items.</Alert>
      ) : (
        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1.5} sx={{ mb: 2 }}>
            <Typography variant="subtitle1">
              Items mapped to {customer.customer_name} ({customer.customer_code})
            </Typography>
            <Button variant="contained" startIcon={<EditIcon />} onClick={() => setManageOpen(true)}>
              Manage Items
            </Button>
          </Stack>

          {isLoading ? (
            <Stack alignItems="center" sx={{ py: 4 }}>
              <CircularProgress size={28} />
            </Stack>
          ) : (
            <DataTable columns={columns} rows={mappedItems} emptyMessage="No items mapped to this customer yet" />
          )}
        </Paper>
      )}

      {manageOpen && customer && (
        <ManageItemsDialog customerId={customer.id} currentItems={mappedItems || []} onClose={() => setManageOpen(false)} />
      )}
    </Box>
  );
}
