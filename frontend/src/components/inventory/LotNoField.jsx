import { useMemo } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { useBatchStock } from '../../hooks/useInventory';
import { formatDimensions } from '../../utils/dimensions';

const toField = (v) => (v == null ? '' : String(Number(v)));
const batchKey = (b) => `${b.thick}|${b.width}|${b.length}::${b.lot_no}`;

/** Batch/Lot No picker shared by every stock action dialog. Free typing still works (e.g. a brand
 * new lot on a Stock Adjustment IN), but as soon as an item is chosen this also lists the batches
 * that actually exist in stock for it - so dispatching/transferring/holding against a batch means
 * picking a real one instead of guessing the exact lot string. A blank or mistyped lot silently
 * targets a different, unrelated (usually empty) balance row and looks like "no stock available"
 * even though the item clearly has stock. Each typed dimension narrows the list (blank = any);
 * picking a batch also fills in its Thick / Width / Length - onChange(lotNo, dims?). */
export default function LotNoField({ itemCode, thick, width, length, lotNo, onChange, label = 'Batch / Lot No' }) {
  const blankToUndef = (v) => (v === '' || v == null ? undefined : v);
  const { data: batches } = useBatchStock(
    itemCode ? { itemCode, thick: blankToUndef(thick), width: blankToUndef(width), length: blankToUndef(length) } : undefined
  );

  const options = useMemo(() => {
    const seen = new Set();
    return (batches || []).filter((b) => {
      const key = batchKey(b);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [batches]);

  return (
    <Autocomplete
      freeSolo
      options={options}
      getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.lot_no || '(no batch)')}
      inputValue={lotNo}
      onInputChange={(e, value, reason) => {
        // Same MUI quirk as ItemSizeField: a selection also fires onInputChange right after, with
        // the *displayed* label - only 'input' (the user actually typing) is a real lotNo edit.
        if (reason !== 'input') return;
        onChange(value);
      }}
      onChange={(e, value) => {
        if (typeof value === 'string') onChange(value);
        else if (value) onChange(value.lot_no || '', { thick: toField(value.thick), width: toField(value.width), length: toField(value.length) });
      }}
      renderOption={(props, opt) => (
        <li {...props} key={batchKey(opt)}>
          {opt.lot_no || '(no batch)'}
          {formatDimensions(opt) ? ` · ${formatDimensions(opt)}` : ''} — {opt.available_qty} available
        </li>
      )}
      renderInput={(params) => <TextField {...params} label={label} />}
      sx={{ flex: 1 }}
    />
  );
}
