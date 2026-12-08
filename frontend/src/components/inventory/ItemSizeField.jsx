import { useMemo, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import Stack from '@mui/material/Stack';
import { useItems } from '../../hooks/useMasters';
import { formatDimensions } from '../../utils/dimensions';

const toField = (v) => (v == null ? '' : String(Number(v)));

/** Item + Thick / Width / Length picker shared by every stock action dialog (Dispatch / Transfer /
 * Adjustment / Hold) - an autocomplete over the Items master (searches as you type) plus three
 * numeric dimension fields (mm). Picking a suggestion fills all of them at once; typing a code that
 * isn't in the master still works (the value is just item_code + dimensions, not a foreign key).
 * A blank Length means coil / slit. onChange receives { itemCode, thick, width, length }. */
export default function ItemSizeField({ itemCode, thick = '', width = '', length = '', onChange }) {
  const [search, setSearch] = useState('');
  const { data } = useItems({ search, pageSize: 20 });
  const options = useMemo(() => data?.data || [], [data]);
  const current = { itemCode, thick, width, length };
  const set = (patch) => onChange({ ...current, ...patch });

  return (
    <Stack spacing={2}>
      <Autocomplete
        freeSolo
        options={options}
        getOptionLabel={(opt) => {
          if (typeof opt === 'string') return opt;
          const dims = formatDimensions(opt);
          return `${opt.item_code}${dims ? ` (${dims})` : ''}`;
        }}
        inputValue={itemCode}
        onInputChange={(e, value, reason) => {
          // MUI also fires onInputChange right after a selection, with the *displayed* label
          // text ("CR (1.20 x 1250 x C)") rather than the raw item_code - that reason is 'reset',
          // not 'input'. Only treat 'input' (the user actually typing) as a real itemCode edit, or
          // a selection's onChange below gets immediately clobbered by the display label.
          if (reason !== 'input') return;
          set({ itemCode: value });
          setSearch(value);
        }}
        onChange={(e, value) => {
          if (value && typeof value !== 'string') {
            onChange({ itemCode: value.item_code, thick: toField(value.thick), width: toField(value.width), length: toField(value.length) });
          }
        }}
        onOpen={() => setSearch(itemCode)}
        renderInput={(params) => <TextField {...params} label="Item Code" required />}
      />
      <Stack direction="row" spacing={2}>
        <TextField label="Thick (mm)" type="number" value={thick} onChange={(e) => set({ thick: e.target.value })} sx={{ flex: 1 }} />
        <TextField label="Width (mm)" type="number" value={width} onChange={(e) => set({ width: e.target.value })} sx={{ flex: 1 }} />
        <TextField
          label="Length (mm)"
          type="number"
          value={length}
          placeholder="Coil"
          onChange={(e) => set({ length: e.target.value })}
          sx={{ flex: 1 }}
        />
      </Stack>
    </Stack>
  );
}
