import { useEffect, useState } from 'react';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { DEFECT_CATEGORY_LABELS } from '../../constants';
import { useRaiseObservation } from '../../hooks/useQualityObservations';
import { useDefectCatalog } from '../../hooks/useQualityDefectCatalog';
import { useMachines } from '../../hooks/useMachines';

const SEVERITY_OPTIONS = ['CRITICAL', 'MAJOR', 'MINOR'];

function emptyForm(lockedMachine) {
  return {
    machineId: lockedMachine?.id || '',
    itemCode: '',
    customerName: '',
    defectCatalogId: '',
    severity: 'MINOR',
    observationDetails: '',
    quantityAffected: '',
    correctiveAction: '',
  };
}

/**
 * Shared "Raise Observation" form, used both standalone (Observation tab, any
 * machine) and pre-scoped to one lot (the unified Inspection tab's "Observation" row action -
 * machinePlanningId/lockedMachine come from that row, so the Machine field is fixed and the
 * backend auto-snapshots the lot's item/customer/lot_no - see
 * qualityObservation.service.js#raiseObservation).
 */
export default function RaiseObservationDialog({ open, onClose, machinePlanningId, lockedMachine, onRaised }) {
  const [form, setForm] = useState(() => emptyForm(lockedMachine));
  const raiseObservation = useRaiseObservation();
  const { data: machineData } = useMachines({ pageSize: 200 });
  const { data: defectCatalog } = useDefectCatalog({ activeOnly: true });
  const machines = machineData?.data || [];

  useEffect(() => {
    if (open) {
      setForm(emptyForm(lockedMachine));
      raiseObservation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lockedMachine?.id]);

  const submit = async () => {
    const observation = await raiseObservation.mutateAsync({
      machinePlanningId: machinePlanningId ?? undefined,
      machineId: Number(form.machineId),
      itemCode: form.itemCode || undefined,
      customerName: form.customerName || undefined,
      defectCatalogId: form.defectCatalogId ? Number(form.defectCatalogId) : undefined,
      severity: form.severity,
      observationDetails: form.observationDetails,
      quantityAffected: form.quantityAffected ? Number(form.quantityAffected) : undefined,
      correctiveAction: form.correctiveAction || undefined,
    });
    onRaised?.(observation);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Raise Quality Observation</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {raiseObservation.isError && (
            <Alert severity="error">{raiseObservation.error.response?.data?.message || 'Could not raise observation'}</Alert>
          )}
          <TextField
            select
            label="Machine"
            required
            disabled={!!lockedMachine}
            value={form.machineId}
            onChange={(e) => setForm((f) => ({ ...f, machineId: e.target.value }))}
            helperText={lockedMachine ? `Fixed to this lot's machine - ${lockedMachine.machine_code}` : undefined}
          >
            {(lockedMachine ? [lockedMachine] : machines).map((m) => (
              <MenuItem key={m.id} value={m.id}>
                {m.machine_code} - {m.machine_name}
              </MenuItem>
            ))}
          </TextField>
          {!lockedMachine && (
            <Stack direction="row" spacing={2}>
              <TextField
                label="Item Code"
                fullWidth
                value={form.itemCode}
                onChange={(e) => setForm((f) => ({ ...f, itemCode: e.target.value }))}
              />
              <TextField
                label="Customer"
                fullWidth
                value={form.customerName}
                onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
              />
            </Stack>
          )}
          <Stack direction="row" spacing={2}>
            <TextField
              select
              label="Defect (optional)"
              fullWidth
              value={form.defectCatalogId}
              onChange={(e) => setForm((f) => ({ ...f, defectCatalogId: e.target.value }))}
            >
              <MenuItem value="">None</MenuItem>
              {defectCatalog?.map((d) => (
                <MenuItem key={d.id} value={d.id}>
                  {d.defect_name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Severity"
              required
              fullWidth
              value={form.severity}
              onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
            >
              {SEVERITY_OPTIONS.map((s) => (
                <MenuItem key={s} value={s}>
                  {DEFECT_CATEGORY_LABELS[s]}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <TextField
            label="Observation Details"
            required
            multiline
            minRows={3}
            value={form.observationDetails}
            onChange={(e) => setForm((f) => ({ ...f, observationDetails: e.target.value }))}
          />
          <TextField
            label="Quantity Affected"
            type="number"
            value={form.quantityAffected}
            onChange={(e) => setForm((f) => ({ ...f, quantityAffected: e.target.value }))}
          />
          <TextField
            label="Corrective Action (optional)"
            multiline
            minRows={2}
            value={form.correctiveAction}
            onChange={(e) => setForm((f) => ({ ...f, correctiveAction: e.target.value }))}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={!form.machineId || !form.observationDetails.trim() || raiseObservation.isPending}
        >
          {raiseObservation.isPending ? 'Raising...' : 'Raise Observation'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
