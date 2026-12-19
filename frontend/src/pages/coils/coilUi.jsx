import Chip from '@mui/material/Chip';

const STATUS_COLOR = { Unused: 'default', 'In Use': 'primary', Exhausted: 'warning', 'Over-consumed': 'error' };

/** Current stock status of a coil: Unused, In Use, Exhausted or Over-consumed. */
export function CoilStatusChip({ status }) {
  return (
    <Chip size="small" variant="outlined" color={STATUS_COLOR[status] || 'default'} label={status} sx={{ fontWeight: 700, height: 22 }} />
  );
}
