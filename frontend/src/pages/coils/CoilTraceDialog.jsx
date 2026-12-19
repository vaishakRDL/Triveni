import { useState } from 'react';
import dayjs from 'dayjs';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';
import Collapse from '@mui/material/Collapse';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import TollOutlinedIcon from '@mui/icons-material/TollOutlined';
import DataTable from '../../components/common/DataTable';
import { useAuth } from '../../contexts/AuthContext';
import { PERMISSIONS } from '../../constants';
import { useCoilTrace, useAddCoilStock } from '../../hooks/useCoils';
import { KpiStrip, PctBar, fmtNum } from '../reports/reportUi';
import { CoilStatusChip } from './coilUi';

const kg = (v) => (v == null ? '—' : `${fmtNum(v, 2)}`);
const TXN = {
  OPENING: { label: 'Opening', color: 'primary' },
  ADDITIONAL: { label: 'Additional', color: 'info' },
  CONSUMPTION: { label: 'Consumption', color: 'warning' },
  REVERSAL: { label: 'Reversal', color: 'success' },
};
const LINE_STATUS = { NOT_STARTED: 'Not Started', RUNNING: 'Running', STOPPED: 'Stopped', COMPLETED: 'Completed' };

function AddStockForm({ coilId, onDone }) {
  const [weight, setWeight] = useState('');
  const [remarks, setRemarks] = useState('');
  const mutation = useAddCoilStock(coilId);
  const submit = () => mutation.mutate({ weight: Number(weight), remarks }, { onSuccess: () => onDone() });
  return (
    <Box sx={(t) => ({ p: 2, borderRadius: 2, border: `1px solid ${t.palette.divider}`, bgcolor: 'background.default' })}>
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
        Add additional stock
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
        <TextField
          size="small"
          type="number"
          label="Weight (kg)"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          sx={{ width: { sm: 160 } }}
          required
        />
        <TextField
          size="small"
          label="Reason"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="e.g. Balance coil returned to stock"
          fullWidth
          required
        />
        <Button
          variant="contained"
          onClick={submit}
          disabled={!(Number(weight) > 0) || !remarks.trim() || mutation.isPending}
          sx={{ whiteSpace: 'nowrap', height: 40 }}
        >
          {mutation.isPending ? 'Saving…' : 'Add stock'}
        </Button>
      </Stack>
      {mutation.isError && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {mutation.error.response?.data?.message || 'Could not add stock'}
        </Alert>
      )}
    </Box>
  );
}

/** Coil drill-down: FG traceability (which production lines / FG items used this coil) and the
 * coil's full stock ledger. */
export default function CoilTraceDialog({ coilId, onClose }) {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState('fg');
  const [adding, setAdding] = useState(false);
  const { data, isLoading, isError, error } = useCoilTrace(coilId);
  const c = data?.coil;

  return (
    <Dialog open={!!coilId} onClose={onClose} maxWidth="xl" fullWidth PaperProps={{ sx: { borderRadius: 3, maxHeight: '90vh' } }}>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '11px',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <TollOutlinedIcon />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="h6" fontWeight={800} noWrap>
                Coil {c?.coilNo || ''}
              </Typography>
              {c && <CoilStatusChip status={c.status} />}
            </Stack>
            {c && (
              <Typography variant="caption" color="text.secondary">
                Grade {c.grade || '—'} · Size {c.coilSize || '—'} · {c.division || '—'} · received{' '}
                {dayjs(c.receivedAt).format('DD MMM YYYY')}
              </Typography>
            )}
          </Box>
          {c && hasPermission(PERMISSIONS.COIL_MANAGE) && (
            <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setAdding((v) => !v)} sx={{ borderRadius: 999 }}>
              Add stock
            </Button>
          )}
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoading && <LinearProgress />}
        {isError && <Alert severity="error">{error.response?.data?.message || 'Could not load coil details'}</Alert>}
        {c && (
          <>
            <Collapse in={adding} unmountOnExit>
              <AddStockForm coilId={coilId} onDone={() => setAdding(false)} />
            </Collapse>
            <KpiStrip
              compact
              items={[
                { label: 'Opening (kg)', value: kg(c.openingWeight) },
                { label: 'Additional (kg)', value: kg(c.additionalWeight) },
                { label: 'Consumed (kg)', value: kg(c.consumedWeight) },
                { label: 'Remaining (kg)', value: kg(c.remainingWeight), color: c.remainingWeight <= 0 ? 'error' : 'success' },
                { label: 'Utilization', value: c.utilizationPct == null ? '—' : `${c.utilizationPct}%` },
                {
                  label: 'Shortage (kg)',
                  value: kg(c.shortageWeight),
                  color: c.shortageWeight > 0 ? 'error' : undefined,
                  sub: c.shortageWeight > 0 ? 'consumed beyond stock' : 'none',
                },
              ]}
            />
            <Tabs
              value={tab}
              onChange={(e, v) => setTab(v)}
              sx={{ minHeight: 40, '& .MuiTab-root': { minHeight: 40, textTransform: 'none', fontWeight: 600 } }}
            >
              <Tab value="fg" label={`FG traceability (${data.lines.length})`} />
              <Tab value="ledger" label={`Stock ledger (${data.transactions.length})`} />
            </Tabs>
            <Box sx={{ flex: 1, minHeight: 0 }}>
              {tab === 'fg' ? (
                <DataTable
                  autoHeight={false}
                  maxHeight="55vh"
                  columns={[
                    {
                      key: 'itemCode',
                      label: 'FG Item',
                      render: (r) => (
                        <Box>
                          <Typography variant="body2" fontWeight={700}>
                            {r.itemCode}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {r.itemName || '—'}
                          </Typography>
                        </Box>
                      ),
                    },
                    {
                      key: 'orderNo',
                      label: 'Production Order',
                      render: (r) => (
                        <Box>
                          <Typography variant="body2" fontWeight={600}>
                            {r.orderNo}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {r.mainOrderNo} · Lot {r.lotNo || '—'}
                          </Typography>
                        </Box>
                      ),
                    },
                    { key: 'customerName', label: 'Customer', render: (r) => r.customerName || '—' },
                    { key: 'machineCode', label: 'Machine', render: (r) => <b>{r.machineCode || '—'}</b> },
                    {
                      key: 'productionDate',
                      label: 'Production Date / Shift',
                      render: (r) => (
                        <Box>
                          <Typography variant="body2">{r.productionDate ? dayjs(r.productionDate).format('DD MMM YYYY') : '—'}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {r.shiftName || '—'} · {LINE_STATUS[r.status] || r.status}
                          </Typography>
                        </Box>
                      ),
                    },
                    { key: 'producedQty', label: 'Produced (Nos)', render: (r) => fmtNum(r.producedQty) },
                    { key: 'producedWeight', label: 'Produced Weight (kg)', render: (r) => kg(r.producedWeight) },
                    {
                      key: 'consumedWeight',
                      label: 'Consumed (kg)',
                      render: (r) => (
                        <Box>
                          <Typography variant="body2" fontWeight={700}>
                            {kg(r.consumedWeight)}
                          </Typography>
                          {r.shortageWeight > 0 && (
                            <Typography variant="caption" color="error.main">
                              +{kg(r.shortageWeight)} short
                            </Typography>
                          )}
                        </Box>
                      ),
                    },
                    { key: 'remainingAfter', label: 'Coil Remaining After (kg)', render: (r) => kg(r.remainingAfter) },
                    {
                      key: 'fgReceivedKg',
                      label: 'FG Stock',
                      render: (r) =>
                        r.fgReceivedKg != null ? (
                          <Chip size="small" color="success" variant="outlined" label={`${kg(r.fgReceivedKg)} kg in FG`} />
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            Not released
                          </Typography>
                        ),
                    },
                  ]}
                  rows={data.lines.map((r) => ({ ...r, id: r.lineId }))}
                  emptyMessage="No production line has used this coil yet"
                />
              ) : (
                <DataTable
                  autoHeight={false}
                  maxHeight="55vh"
                  columns={[
                    { key: 'at', label: 'Date', render: (r) => dayjs(r.at).format('DD MMM YYYY, hh:mm A') },
                    {
                      key: 'type',
                      label: 'Type',
                      render: (r) => (
                        <Chip size="small" variant="outlined" color={TXN[r.type]?.color} label={TXN[r.type]?.label || r.type} />
                      ),
                    },
                    { key: 'orderNo', label: 'Order / Item', render: (r) => (r.orderNo ? `${r.orderNo} · ${r.itemCode}` : '—') },
                    {
                      key: 'stockChange',
                      label: 'Stock Change (kg)',
                      render: (r) => (
                        <Typography
                          variant="body2"
                          fontWeight={700}
                          sx={{ color: r.stockChange < 0 ? 'error.main' : r.stockChange > 0 ? 'success.main' : 'text.secondary' }}
                        >
                          {r.stockChange > 0 ? '+' : ''}
                          {kg(r.stockChange)}
                        </Typography>
                      ),
                    },
                    { key: 'shortageChange', label: 'Shortage (kg)', render: (r) => (r.shortageChange ? kg(r.shortageChange) : '—') },
                    { key: 'balanceAfter', label: 'Balance (kg)', render: (r) => <b>{kg(r.balanceAfter)}</b> },
                    { key: 'remarks', label: 'Remarks', render: (r) => r.remarks || '—' },
                    { key: 'user', label: 'By', render: (r) => r.user || 'System' },
                  ]}
                  rows={data.transactions}
                  emptyMessage="No transactions yet"
                />
              )}
            </Box>
            {c.utilizationPct != null && (
              <Box sx={{ maxWidth: 260 }}>
                <Typography variant="caption" color="text.secondary">
                  Coil utilization
                </Typography>
                <PctBar value={c.utilizationPct} width={240} />
              </Box>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
