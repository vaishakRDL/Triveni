import { forwardRef, useId } from 'react';
import Box from '@mui/material/Box';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';

/** Text input with its label always visible inside the box, above the value. `end` is rendered at
 * the right edge (buttons, a unit). The ref goes to the box, so it can anchor an Autocomplete. */
const BoxedField = forwardRef(function BoxedField({ label, id, end, sx, ...inputProps }, ref) {
  const ownId = useId();
  const inputId = id || ownId;
  return (
    <Box
      ref={ref}
      sx={[
        {
          position: 'relative',
          display: 'flex',
          alignItems: 'stretch',
          minWidth: 0,
          minHeight: 64,
          border: 1,
          borderColor: (t) => alpha(t.palette.text.secondary, 0.4),
          borderRadius: '12px',
          overflow: 'hidden',
          transition: 'border-color .15s, box-shadow .15s',
          '&:hover': { borderColor: 'text.secondary' },
          '&:focus-within': { borderColor: 'primary.main', boxShadow: (t) => `0 0 0 1px ${t.palette.primary.main}` },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Typography component="label" htmlFor={inputId} sx={{ px: 2, pt: 1, fontSize: 13, fontWeight: 600, lineHeight: 1.4, cursor: 'text' }}>
          {label}
        </Typography>
        <InputBase
          id={inputId}
          fullWidth
          {...inputProps}
          sx={{ px: 2, pb: 0.75, '& input': { p: 0, height: 26 }, '& input::placeholder': { color: 'text.secondary', opacity: 0.85 } }}
        />
      </Box>
      {end}
    </Box>
  );
});

export default BoxedField;
