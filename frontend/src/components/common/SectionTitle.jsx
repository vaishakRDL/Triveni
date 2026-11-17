import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

/**
 * Consistent "icon chip + title + subtitle" header, used to open a card so a page with several
 * sections reads as one designed sequence rather than a stack of unrelated panels. Promoted out
 * of ProductionPlanUpload.jsx (same visual idiom, same props) so other screens can reuse it
 * instead of redefining it locally - same reasoning as KpiCard's own promotion.
 */
export default function SectionTitle({ icon, title, subtitle, action, color = 'primary' }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2.5 }}>
      <Stack direction="row" spacing={1.5} alignItems="flex-start">
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: `${color}.main`,
            color: `${color}.contrastText`,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>
      </Stack>
      {action}
    </Stack>
  );
}
