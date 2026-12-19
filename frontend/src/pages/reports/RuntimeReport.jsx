import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';
import Chip from '@mui/material/Chip';
import { useTheme, alpha } from '@mui/material/styles';
import {
  ComposedChart,
  BarChart,
  LineChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import DataTable from '../../components/common/DataTable';
import { useRuntimeReport } from '../../hooks/useReports';
import { KpiStrip, ReportCard, PctBar, ChartTooltip, EmptyState, fmtDuration, fmtNum, fmtPct, toHours, statusColor } from './reportUi';

const UTIL_THRESHOLDS = { good: 75, warn: 50 };

const RUNTIME_COLUMNS = (first) => [
  first,
  { key: 'availableMinutes', label: 'Available', render: (r) => fmtDuration(r.availableMinutes) },
  { key: 'runningMinutes', label: 'Run Time', render: (r) => <b>{fmtDuration(r.runningMinutes)}</b> },
  { key: 'idleMinutes', label: 'Idle', render: (r) => fmtDuration(r.idleMinutes) },
  {
    key: 'downtimeMinutes',
    label: 'Downtime',
    render: (r) => (
      <Typography
        variant="body2"
        fontWeight={r.downtimeMinutes ? 700 : 400}
        sx={{ color: r.downtimeMinutes ? 'error.main' : 'text.secondary' }}
      >
        {fmtDuration(r.downtimeMinutes)}
      </Typography>
    ),
  },
  { key: 'setupMinutes', label: 'Setup', render: (r) => fmtDuration(r.setupMinutes) },
  { key: 'utilizationPct', label: 'Utilization', render: (r) => <PctBar value={r.utilizationPct} thresholds={UTIL_THRESHOLDS} /> },
  { key: 'downtimeEvents', label: 'Events', render: (r) => fmtNum(r.downtimeEvents) },
  {
    key: 'longestDowntimeMinutes',
    label: 'Longest',
    render: (r) => (r.longestDowntimeMinutes ? fmtDuration(r.longestDowntimeMinutes) : '—'),
  },
];

function RankList({ rows, valueOf, sub, empty, onPick }) {
  if (!rows.length) return <EmptyState>{empty}</EmptyState>;
  const max = Math.max(...rows.map(valueOf), 1);
  return (
    <Stack spacing={1.25}>
      {rows.map((r, i) => (
        <Box
          key={r.machineId}
          onClick={() => onPick(r.machineId)}
          sx={{ cursor: 'pointer', '&:hover .rk-name': { color: 'primary.main' } }}
        >
          <Stack direction="row" alignItems="baseline" spacing={1}>
            <Typography variant="caption" color="text.secondary" sx={{ width: 16 }}>
              {i + 1}
            </Typography>
            <Typography className="rk-name" variant="body2" fontWeight={700} sx={{ flex: 1, minWidth: 0 }} noWrap>
              {r.machineCode}
            </Typography>
            <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {sub(r)}
            </Typography>
          </Stack>
          <Box
            sx={(theme) => ({
              ml: '24px',
              mt: 0.5,
              height: 5,
              borderRadius: 3,
              bgcolor: alpha(theme.palette.text.primary, 0.07),
              overflow: 'hidden',
            })}
          >
            <Box sx={{ width: `${(valueOf(r) / max) * 100}%`, height: '100%', bgcolor: 'error.main', opacity: 0.85 - i * 0.12 }} />
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

export default function RuntimeReport({ params, onDrill }) {
  const theme = useTheme();
  const { data, isLoading, isFetching, isError, error } = useRuntimeReport(params);

  if (isError) return <Alert severity="error">{error.response?.data?.message || 'Could not load the run time report'}</Alert>;
  if (isLoading || !data) return <LinearProgress sx={{ borderRadius: 1 }} />;

  const k = data.kpis;
  const colors = {
    running: theme.palette.success.main,
    idle: alpha(theme.palette.text.primary, 0.22),
    setup: theme.palette.info.main,
    downtime: theme.palette.error.main,
  };
  const trend = data.trend.map((p) => ({
    periodLabel: p.periodLabel,
    running: toHours(p.runningMinutes),
    idle: toHours(p.idleMinutes),
    setup: toHours(p.setupMinutes),
    downtime: toHours(p.downtimeMinutes),
    utilizationPct: p.utilizationPct,
  }));
  const reasons = data.reasons.map((r) => ({ ...r, hours: toHours(r.minutes) }));
  const lineColors = [
    theme.palette.error.main,
    theme.palette.warning.main,
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.info.main,
  ];

  return (
    <Stack spacing={2.5} sx={{ opacity: isFetching ? 0.7 : 1, transition: 'opacity .2s' }}>
      <KpiStrip
        items={[
          { label: 'Total Available Time', value: fmtDuration(k.availableMinutes), sub: 'shift time of selected machines' },
          { label: 'Actual Run Time', value: fmtDuration(k.runningMinutes), sub: `${fmtDuration(k.idleMinutes)} idle` },
          {
            label: 'Downtime',
            value: fmtDuration(k.downtimeMinutes),
            color: k.downtimeMinutes ? 'error' : undefined,
            sub: `${fmtNum(k.downtimeEvents)} events · MTTR ${fmtDuration(k.mttrMinutes)}`,
          },
          { label: 'Setup / Changeover', value: fmtDuration(k.setupMinutes), sub: 'planned changeover time' },
          {
            label: 'Machine Utilization',
            value: fmtPct(k.utilizationPct),
            color: statusColor(k.utilizationPct, UTIL_THRESHOLDS),
            sub: `Availability ${fmtPct(k.availabilityPct)}`,
          },
        ]}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.7fr 1fr' }, gap: 2.5 }}>
        <ReportCard title="Time Breakdown" subtitle="Hours per period · line = utilization %">
          {trend.length ? (
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={alpha(theme.palette.text.primary, 0.08)} vertical={false} />
                  <XAxis
                    dataKey="periodLabel"
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    interval={trend.length <= 12 ? 0 : 'preserveStartEnd'}
                    minTickGap={12}
                  />
                  <YAxis
                    yAxisId="h"
                    tickFormatter={(v) => `${v}h`}
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                  />
                  <YAxis
                    yAxisId="pct"
                    orientation="right"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <Tooltip
                    content={<ChartTooltip formatter={(v, key) => (key === 'utilizationPct' ? fmtPct(v) : `${v} h`)} />}
                    cursor={{ fill: alpha(theme.palette.primary.main, 0.06) }}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="h" stackId="t" dataKey="running" name="Run time" fill={colors.running} maxBarSize={30} />
                  <Bar yAxisId="h" stackId="t" dataKey="setup" name="Setup" fill={colors.setup} maxBarSize={30} />
                  <Bar yAxisId="h" stackId="t" dataKey="downtime" name="Downtime" fill={colors.downtime} maxBarSize={30} />
                  <Bar yAxisId="h" stackId="t" dataKey="idle" name="Idle" fill={colors.idle} radius={[3, 3, 0, 0]} maxBarSize={30} />
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="utilizationPct"
                    name="Utilization %"
                    stroke={theme.palette.primary.main}
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <EmptyState>No shift time in this period.</EmptyState>
          )}
        </ReportCard>

        <ReportCard title="Downtime by Reason" subtitle="Total hours · setup shown separately">
          {reasons.length ? (
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reasons} layout="vertical" margin={{ top: 4, right: 30, left: 4, bottom: 0 }}>
                  <CartesianGrid stroke={alpha(theme.palette.text.primary, 0.08)} horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `${v}h`}
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="reason"
                    width={130}
                    tick={{ fontSize: 11, fill: theme.palette.text.primary }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <ChartTooltip
                          active
                          label={payload[0].payload.reason}
                          payload={[
                            {
                              dataKey: 'h',
                              name: `${payload[0].payload.events} events · ${fmtPct(payload[0].payload.sharePct)} of stoppages`,
                              value: fmtDuration(payload[0].payload.minutes),
                              color: payload[0].color,
                            },
                          ]}
                        />
                      ) : null
                    }
                    cursor={{ fill: alpha(theme.palette.primary.main, 0.06) }}
                  />
                  <Bar dataKey="hours" radius={[0, 3, 3, 0]} maxBarSize={18}>
                    {reasons.map((r) => (
                      <Cell key={r.reason} fill={r.isSetup ? colors.setup : colors.downtime} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <EmptyState>No downtime recorded in this period.</EmptyState>
          )}
        </ReportCard>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', xl: '1fr 1fr 1.6fr' }, gap: 2.5 }}>
        <ReportCard title="Most Frequent Downtime" subtitle="Machines by number of events">
          <RankList
            rows={data.topByFrequency}
            valueOf={(r) => r.downtimeEvents}
            sub={(r) => `${r.downtimeEvents} events`}
            empty="No downtime events."
            onPick={onDrill}
          />
        </ReportCard>
        <ReportCard title="Highest Downtime Duration" subtitle="Machines by total downtime">
          <RankList
            rows={data.topByDuration}
            valueOf={(r) => r.downtimeMinutes}
            sub={(r) => fmtDuration(r.downtimeMinutes)}
            empty="No downtime recorded."
            onPick={onDrill}
          />
        </ReportCard>
        <ReportCard title="Utilization Trend – Machines with Most Downtime" subtitle="Repeated dips point to recurring issues">
          {data.machineTrend.machines.length ? (
            <Box sx={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.machineTrend.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={alpha(theme.palette.text.primary, 0.08)} vertical={false} />
                  <XAxis
                    dataKey="periodLabel"
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={12}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <Tooltip content={<ChartTooltip formatter={(v) => fmtPct(v)} />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  {data.machineTrend.machines.map((code, i) => (
                    <Line
                      key={code}
                      type="monotone"
                      dataKey={code}
                      name={code}
                      stroke={lineColors[i % lineColors.length]}
                      strokeWidth={2}
                      dot={false}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <EmptyState>No machines with downtime in this period.</EmptyState>
          )}
        </ReportCard>
      </Box>

      <ReportCard title="Machine-wise Run Time & Downtime" subtitle="Click a machine to drill down" bodySx={{ p: 0 }}>
        <DataTable
          autoHeight={false}
          columns={RUNTIME_COLUMNS({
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

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '1fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
        <ReportCard title="Shift-wise Run Time & Downtime" bodySx={{ p: 0 }}>
          <DataTable
            autoHeight={false}
            columns={RUNTIME_COLUMNS({
              key: 'shiftName',
              label: 'Shift',
              render: (r) => (
                <Typography variant="body2" fontWeight={700} noWrap>
                  {r.shiftName}
                </Typography>
              ),
            }).filter((c) => !['longestDowntimeMinutes', 'idleMinutes'].includes(c.key))}
            rows={data.byShift.map((r) => ({ ...r, id: r.shiftId }))}
          />
        </ReportCard>
        <ReportCard title="Downtime Reasons" subtitle="Duration, events and machines affected" bodySx={{ p: 0 }}>
          <DataTable
            autoHeight={false}
            columns={[
              {
                key: 'reason',
                label: 'Reason',
                render: (r) => (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: r.isSetup ? colors.setup : colors.downtime }} />
                    <Typography variant="body2" fontWeight={600}>
                      {r.reason}
                    </Typography>
                  </Stack>
                ),
              },
              { key: 'minutes', label: 'Duration', render: (r) => fmtDuration(r.minutes) },
              { key: 'events', label: 'Events', render: (r) => fmtNum(r.events) },
              { key: 'sharePct', label: 'Share', render: (r) => fmtPct(r.sharePct) },
              {
                key: 'machines',
                label: 'Machines',
                render: (r) => (
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                    {r.machines.map((m) => (
                      <Chip key={m} size="small" label={m} variant="outlined" sx={{ height: 20, fontSize: 11 }} />
                    ))}
                  </Stack>
                ),
              },
            ]}
            rows={data.reasons.map((r) => ({ ...r, id: r.reason }))}
            emptyMessage="No downtime recorded in this period"
          />
        </ReportCard>
      </Box>

      <ReportCard title="Period × Machine Detail" subtitle="Click a row for details" bodySx={{ p: 0 }}>
        <DataTable
          autoHeight={false}
          maxHeight={380}
          columns={[
            {
              key: 'periodLabel',
              label: 'Period',
              render: (r) => (
                <Typography variant="body2" noWrap>
                  {r.periodLabel}
                </Typography>
              ),
            },
            ...RUNTIME_COLUMNS({ key: 'machineCode', label: 'Machine', render: (r) => <b>{r.machineCode}</b> }),
          ]}
          rows={data.details.map((r) => ({ ...r, id: `${r.periodKey}-${r.machineId}` }))}
          onRowClick={(r) => onDrill(r.machineId)}
        />
      </ReportCard>
    </Stack>
  );
}
