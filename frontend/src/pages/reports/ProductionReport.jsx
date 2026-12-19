import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';
import { useTheme, alpha } from '@mui/material/styles';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import {
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from 'recharts';
import DataTable from '../../components/common/DataTable';
import { useProductionReport } from '../../hooks/useReports';
import { KpiStrip, ReportCard, PctBar, Insight, ChartTooltip, EmptyState, TrendTag, fmtKg, fmtNum, fmtPct, statusColor } from './reportUi';

const kgAxis = (v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}t` : v);

const PRODUCTION_COLUMNS = (first) => [
  first,
  { key: 'plannedKg', label: 'Planned (kg)', render: (r) => fmtNum(r.plannedKg) },
  { key: 'producedKg', label: 'Produced (kg)', render: (r) => <b>{fmtNum(r.producedKg)}</b> },
  {
    key: 'achievementPct',
    label: 'Achievement',
    render: (r) =>
      r.plannedKg > 0 ? (
        <PctBar value={r.achievementPct} />
      ) : (
        <Typography variant="caption" color="text.secondary">
          {r.producedKg > 0 ? 'Unplanned output' : '—'}
        </Typography>
      ),
  },
  {
    key: 'deviationKg',
    label: 'Deviation (kg)',
    render: (r) => (
      <Typography
        variant="body2"
        fontWeight={600}
        sx={{
          color: r.deviationKg < 0 ? 'error.main' : r.deviationKg > 0 ? 'success.main' : 'text.secondary',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {r.deviationKg > 0 ? '+' : ''}
        {fmtNum(r.deviationKg)}
      </Typography>
    ),
  },
  { key: 'efficiencyPct', label: 'Efficiency', render: (r) => fmtPct(r.efficiencyPct) },
  { key: 'producedSheets', label: 'Sheets / Slits', render: (r) => fmtNum(r.producedSheets) },
];

export default function ProductionReport({ params, onDrill }) {
  const theme = useTheme();
  const { data, isLoading, isFetching, isError, error } = useProductionReport(params);

  if (isError) return <Alert severity="error">{error.response?.data?.message || 'Could not load the production report'}</Alert>;
  if (isLoading || !data) return <LinearProgress sx={{ borderRadius: 1 }} />;

  const k = data.kpis;
  const trend = data.highlights.achievementTrend;
  const worst = data.highlights.lowestAchievement[0];
  const topShort = data.highlights.shortfalls[0];
  const chartData = data.trend.map((p) => ({ ...p, achievementPct: p.achievementPct }));
  const machineChart = data.byMachine
    .filter((m) => m.plannedKg > 0 || m.producedKg > 0)
    .sort((a, b) => (b.achievementPct ?? 0) - (a.achievementPct ?? 0));
  const palette = { planned: alpha(theme.palette.primary.main, 0.28), produced: theme.palette.primary.main };

  return (
    <Stack spacing={2.5} sx={{ opacity: isFetching ? 0.7 : 1, transition: 'opacity .2s' }}>
      <KpiStrip
        items={[
          { label: 'Planned Quantity', value: fmtKg(k.plannedKg), sub: `${k.plannedLines} lines planned` },
          { label: 'Produced Quantity', value: fmtKg(k.producedKg), sub: `${fmtNum(k.producedSheets)} sheets / slits` },
          {
            label: 'Target Achievement',
            value: fmtPct(k.achievementPct),
            color: statusColor(k.achievementPct),
            sub: trend ? <TrendTag trend={trend} label="Achievement" /> : 'produced ÷ planned',
          },
          {
            label: 'Shortfall',
            value: fmtKg(k.shortfallKg),
            color: k.shortfallKg > 0 ? 'error' : undefined,
            sub: `${k.completedLines} of ${k.plannedLines} lines completed`,
          },
          { label: 'Production Efficiency', value: fmtPct(k.efficiencyPct), sub: 'actual vs ideal rate' },
        ]}
      />

      {(trend || worst || topShort || k.unweighedSheets > 0) && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0,1fr))' }, gap: 1.5 }}>
          {trend && (
            <Insight
              icon={trend.direction === 'down' ? <TrendingDownIcon /> : <TrendingUpIcon />}
              color={trend.direction === 'down' ? 'error' : 'success'}
            >
              Achievement {trend.direction === 'flat' ? 'held steady' : trend.direction === 'up' ? 'improved' : 'fell'} from{' '}
              <b>{trend.first}%</b> to <b>{trend.second}%</b> across the period.
            </Insight>
          )}
          {worst && (
            <Insight
              icon={<PrecisionManufacturingOutlinedIcon />}
              color={statusColor(worst.achievementPct) === 'success' ? 'success' : 'warning'}
            >
              Lowest achievement: <b>{worst.machineCode}</b> at <b>{fmtPct(worst.achievementPct)}</b> ({fmtKg(worst.shortfallKg)} short).
            </Insight>
          )}
          {topShort && (
            <Insight icon={<WarningAmberIcon />} color="error">
              Largest shortfall: <b>{topShort.machineCode}</b>, {topShort.periodLabel} – <b>{fmtKg(topShort.shortfallKg)}</b> below plan.
            </Insight>
          )}
        </Box>
      )}

      {k.unweighedSheets > 0 && (
        <Alert severity="info" variant="outlined">
          {fmtNum(k.unweighedSheets)} sheets / slits could not be converted to kg (missing dimensions or Coil Info) and are counted in
          sheets only.
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.7fr 1fr' }, gap: 2.5 }}>
        <ReportCard title="Planned vs Produced" subtitle={`${data.trend.length} periods · bars in kg, line = achievement %`}>
          {chartData.length ? (
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={alpha(theme.palette.text.primary, 0.08)} vertical={false} />
                  <XAxis
                    dataKey="periodLabel"
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    interval={chartData.length <= 12 ? 0 : 'preserveStartEnd'}
                    minTickGap={12}
                  />
                  <YAxis
                    yAxisId="kg"
                    tickFormatter={kgAxis}
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                  />
                  <YAxis
                    yAxisId="pct"
                    orientation="right"
                    domain={[0, (max) => Math.max(110, Math.ceil(max / 10) * 10)]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <Tooltip
                    content={<ChartTooltip formatter={(v, key) => (key === 'achievementPct' ? fmtPct(v) : fmtKg(v))} />}
                    cursor={{ fill: alpha(theme.palette.primary.main, 0.06) }}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine yAxisId="pct" y={100} stroke={theme.palette.success.main} strokeDasharray="4 4" />
                  <Bar yAxisId="kg" dataKey="plannedKg" name="Planned (kg)" fill={palette.planned} radius={[3, 3, 0, 0]} maxBarSize={28} />
                  <Bar
                    yAxisId="kg"
                    dataKey="producedKg"
                    name="Produced (kg)"
                    fill={palette.produced}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={28}
                  />
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="achievementPct"
                    name="Achievement %"
                    stroke={theme.palette.warning.main}
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <EmptyState>No production in this period.</EmptyState>
          )}
        </ReportCard>

        <ReportCard title="Achievement by Machine" subtitle="Produced ÷ planned · click a bar for details">
          {machineChart.length ? (
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={machineChart} layout="vertical" margin={{ top: 4, right: 36, left: 4, bottom: 0 }}>
                  <CartesianGrid stroke={alpha(theme.palette.text.primary, 0.08)} horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, (max) => Math.max(100, Math.ceil(max / 10) * 10)]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="machineCode"
                    width={110}
                    tick={{ fontSize: 11, fill: theme.palette.text.primary }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={<ChartTooltip formatter={(v) => fmtPct(v)} />}
                    cursor={{ fill: alpha(theme.palette.primary.main, 0.06) }}
                  />
                  <ReferenceLine x={100} stroke={theme.palette.success.main} strokeDasharray="4 4" />
                  <Bar
                    dataKey="achievementPct"
                    name="Achievement"
                    radius={[0, 3, 3, 0]}
                    maxBarSize={18}
                    onClick={(d) => onDrill(d.machineId ?? d.payload?.machineId)}
                    style={{ cursor: 'pointer' }}
                  >
                    {machineChart.map((m) => {
                      const c = statusColor(m.achievementPct);
                      return <Cell key={m.machineId} fill={c === 'default' ? theme.palette.grey[400] : theme.palette[c].main} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <EmptyState>No machines with planned or produced quantity.</EmptyState>
          )}
        </ReportCard>
      </Box>

      <ReportCard title="Machine-wise Production" subtitle="Click a machine to drill down" bodySx={{ p: 0 }}>
        <DataTable
          autoHeight={false}
          columns={PRODUCTION_COLUMNS({
            key: 'machineCode',
            label: 'Machine',
            render: (r) => (
              <Box>
                <Typography variant="body2" fontWeight={700}>
                  {r.machineCode}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {r.machineName}
                </Typography>
              </Box>
            ),
          })}
          rows={data.byMachine.map((r) => ({ ...r, id: r.machineId }))}
          onRowClick={(r) => onDrill(r.machineId)}
          emptyMessage="No machines match the filters"
        />
      </ReportCard>

      <Stack spacing={2.5}>
        <ReportCard title="Shift-wise Production" bodySx={{ p: 0 }}>
          <DataTable
            autoHeight={false}
            columns={PRODUCTION_COLUMNS({ key: 'shiftName', label: 'Shift', render: (r) => <b>{r.shiftName}</b> })}
            rows={data.byShift.map((r) => ({ ...r, id: r.shiftId }))}
          />
        </ReportCard>
        <ReportCard
          title="Period × Machine Detail"
          subtitle="Deviation per machine for each period · click a row for details"
          bodySx={{ p: 0 }}
        >
          <DataTable
            autoHeight={false}
            maxHeight={360}
            columns={[
              {
                key: 'periodLabel',
                label: 'Date',
                render: (r) => (
                  <Typography variant="body2" noWrap>
                    {r.periodLabel}
                  </Typography>
                ),
              },
              ...PRODUCTION_COLUMNS({ key: 'machineCode', label: 'Machine', render: (r) => <b>{r.machineCode}</b> }).filter(
                (c) => c.key !== 'producedSheets'
              ),
            ]}
            rows={data.details
              .filter((d) => d.plannedKg > 0 || d.producedKg > 0)
              .map((r) => ({ ...r, id: `${r.periodKey}-${r.machineId}` }))}
            onRowClick={(r) => onDrill(r.machineId)}
            emptyMessage="No planned or produced quantity in this period"
          />
        </ReportCard>
      </Stack>
    </Stack>
  );
}
