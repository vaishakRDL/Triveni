import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Tooltip from '@mui/material/Tooltip';
import LinearProgress from '@mui/material/LinearProgress';
import { alpha } from '@mui/material/styles';

// Shared building blocks for the Reports module - one consistent, low-colour visual language:
// neutral surfaces, navy/blue for data, and green / amber / red reserved for status thresholds.

export const fmtNum = (v, digits = 0) =>
  v == null || Number.isNaN(Number(v))
    ? '—'
    : Number(v).toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
export const fmtKg = (v) => (v == null ? '—' : `${fmtNum(v)} kg`);
export const fmtPct = (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`);
export const fmtDuration = (min) => {
  if (min == null) return '—';
  const m = Math.round(Number(min));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
};
export const toHours = (min) => (min == null ? null : Math.round((Number(min) / 60) * 10) / 10);

/** Achievement / utilization thresholds - the only place status colours are decided. */
export function statusColor(value, { good = 95, warn = 80 } = {}) {
  if (value == null) return 'default';
  if (value >= good) return 'success';
  if (value >= warn) return 'warning';
  return 'error';
}

/** A single white panel holding the headline KPIs, separated by hairlines (no coloured tiles). */
export function KpiStrip({ items, compact = false }) {
  return (
    <Paper
      variant="outlined"
      sx={(theme) => ({
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0,1fr))',
          md: `repeat(${Math.min(items.length, 3)}, minmax(0,1fr))`,
          lg: `repeat(${items.length}, minmax(0,1fr))`,
        },
        borderRadius: 3,
        overflow: 'hidden',
        '& > div': {
          px: compact ? 1.75 : 2.25,
          py: compact ? 1.25 : 1.75,
          borderLeft: `1px solid ${theme.palette.divider}`,
          borderTop: `1px solid ${theme.palette.divider}`,
          marginLeft: '-1px',
          marginTop: '-1px',
        },
      })}
    >
      {items.map((k) => (
        <Box key={k.label}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600, display: 'block' }}
            noWrap
          >
            {k.label}
          </Typography>
          <Typography
            sx={{
              fontSize: compact ? 18 : 24,
              fontWeight: 800,
              lineHeight: 1.25,
              mt: 0.25,
              fontVariantNumeric: 'tabular-nums',
              color: k.color ? `${k.color}.main` : 'text.primary',
            }}
            noWrap
          >
            {k.value}
          </Typography>
          {k.sub && (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {k.sub}
            </Typography>
          )}
        </Box>
      ))}
    </Paper>
  );
}

/** Card wrapper for a chart or table: title, optional subtitle and right-hand action. */
export function ReportCard({ title, subtitle, action, children, sx, bodySx }) {
  return (
    <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', display: 'flex', flexDirection: 'column', ...sx }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={2}
        sx={(theme) => ({ px: 2, py: 1.25, borderBottom: `1px solid ${theme.palette.divider}` })}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" fontWeight={700} noWrap>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {action}
      </Stack>
      <Box sx={{ p: 2, flex: 1, minHeight: 0, ...bodySx }}>{children}</Box>
    </Paper>
  );
}

/** Percentage with a thin threshold-coloured bar underneath - used in tables. */
export function PctBar({ value, thresholds, width = 110 }) {
  const color = statusColor(value, thresholds);
  return (
    <Box sx={{ width, minWidth: width }}>
      <Typography
        variant="body2"
        fontWeight={700}
        sx={{ fontVariantNumeric: 'tabular-nums', color: color === 'default' ? 'text.secondary' : `${color}.main` }}
      >
        {fmtPct(value)}
      </Typography>
      {value != null && (
        <LinearProgress
          variant="determinate"
          value={Math.max(0, Math.min(100, value))}
          color={color === 'default' ? 'inherit' : color}
          sx={(theme) => ({ height: 4, borderRadius: 2, mt: 0.5, bgcolor: alpha(theme.palette.text.primary, 0.08) })}
        />
      )}
    </Box>
  );
}

/** Small "insight" line used for highlights (an icon + one sentence). */
export function Insight({ icon, color = 'primary', children }) {
  return (
    <Stack
      direction="row"
      spacing={1.25}
      alignItems="center"
      sx={(theme) => ({
        px: 1.5,
        py: 1,
        borderRadius: 2,
        border: `1px solid ${alpha(theme.palette[color].main, 0.25)}`,
        bgcolor: alpha(theme.palette[color].main, theme.palette.mode === 'dark' ? 0.12 : 0.05),
        minWidth: 0,
      })}
    >
      <Box sx={{ color: `${color}.main`, display: 'flex', '& svg': { fontSize: 18 } }}>{icon}</Box>
      <Typography variant="body2" sx={{ minWidth: 0 }}>
        {children}
      </Typography>
    </Stack>
  );
}

/** Consistent Recharts tooltip. `rows` = [{ label, value, color }]. */
export function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;
  return (
    <Paper elevation={3} sx={{ px: 1.5, py: 1, borderRadius: 2 }}>
      <Typography variant="caption" fontWeight={700} sx={{ display: 'block', mb: 0.5 }}>
        {label}
      </Typography>
      {payload.map((p) => (
        <Stack key={p.dataKey} direction="row" spacing={1} alignItems="center">
          <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: p.color || p.fill }} />
          <Typography variant="caption" color="text.secondary">
            {p.name}
          </Typography>
          <Typography variant="caption" fontWeight={700} sx={{ ml: 'auto !important', pl: 2 }}>
            {formatter ? formatter(p.value, p.dataKey) : p.value}
          </Typography>
        </Stack>
      ))}
    </Paper>
  );
}

export function EmptyState({ children }) {
  return (
    <Box sx={{ py: 5, textAlign: 'center' }}>
      <Typography variant="body2" color="text.secondary">
        {children}
      </Typography>
    </Box>
  );
}

export function TrendTag({ trend, unit = 'pts', label }) {
  if (!trend) return null;
  const color = trend.direction === 'up' ? 'success.main' : trend.direction === 'down' ? 'error.main' : 'text.secondary';
  const arrow = trend.direction === 'up' ? '▲' : trend.direction === 'down' ? '▼' : '■';
  return (
    <Tooltip title={`${label}: first half avg ${trend.first}, second half avg ${trend.second}`}>
      <Typography component="span" variant="caption" fontWeight={700} sx={{ color }}>
        {arrow} {Math.abs(trend.change)} {unit}
      </Typography>
    </Tooltip>
  );
}
