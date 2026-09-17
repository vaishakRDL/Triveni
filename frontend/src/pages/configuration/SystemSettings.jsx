import { useState } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RouterIcon from '@mui/icons-material/Router';
import DataObjectIcon from '@mui/icons-material/DataObject';
import LockPersonIcon from '@mui/icons-material/LockPerson';
import { alpha } from '@mui/material/styles';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PasswordGate from '../../components/common/PasswordGate';
import { useAuth } from '../../contexts/AuthContext';
import { ROLES } from '../../constants';
import { useDataSourceStatus, useSetDataSource } from '../../hooks/useSystemSettings';

const SOURCE_META = {
  MQTT: { icon: <RouterIcon />, title: 'MQTT', tagline: 'Subscribes to the broker and receives readings as they’re published' },
  JSON: { icon: <DataObjectIcon />, title: 'JSON Data', tagline: 'Polls the raw_data table for unprocessed records' },
};

function Stat({ label, value }) {
  return (
    <Stack direction="row" justifyContent="space-between" sx={{ py: 0.5 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="caption" fontWeight={600} sx={{ textAlign: 'right', wordBreak: 'break-all', pl: 1 }}>
        {value}
      </Typography>
    </Stack>
  );
}

/** One selectable "choice card" for a data source - active (currently selected in the persisted
 * setting) gets a tinted, colored-border treatment and a live status chip; the other stays plain
 * with a "Stopped" chip, since only one source ever runs (see systemSetting.service.js
 * #applyDataSourceState). Clicking an inactive card asks for confirmation before switching, since
 * it immediately stops whichever source is currently feeding live production data. */
function SourceCard({ value, active, statusChip, stats, disabled, onSelect }) {
  const meta = SOURCE_META[value];
  return (
    <Paper
      variant="outlined"
      onClick={() => !active && !disabled && onSelect(value)}
      sx={{
        flex: 1,
        minWidth: 240,
        p: 2.5,
        cursor: active || disabled ? 'default' : 'pointer',
        borderWidth: active ? 2 : 1,
        borderColor: active ? 'primary.main' : 'divider',
        bgcolor: (theme) => (active ? alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.14 : 0.06) : 'background.paper'),
        transition: 'border-color 0.15s, background-color 0.15s',
        '&:hover': !active && !disabled ? { borderColor: 'primary.light' } : undefined,
      }}
    >
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: active ? 'primary.main' : 'action.selected',
              color: active ? 'primary.contrastText' : 'text.secondary',
              flexShrink: 0,
            }}
          >
            {meta.icon}
          </Box>
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>
              {meta.title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {meta.tagline}
            </Typography>
          </Box>
        </Stack>
        {active && <CheckCircleIcon color="primary" fontSize="small" />}
      </Stack>

      <Stack direction="row" spacing={1} sx={{ mt: 1.5, mb: 0.5 }}>
        {statusChip}
      </Stack>

      <Divider sx={{ my: 1 }} />
      <Box>{stats}</Box>
    </Paper>
  );
}

/** Shown instead of the password prompt for anyone whose role isn't SUPER_ADMIN - re-entering
 * their own (correct) password would otherwise pass PasswordGate just fine (it only checks "is
 * this really you", not "are you allowed here"), which looked like access was being granted to
 * plain ADMIN accounts even though the backend would still reject every call
 * (systemSettings.routes.js's requireRole(SUPER_ADMIN)). This stops that misleading step entirely
 * - no password prompt is shown at all unless the role could actually succeed. */
function RestrictedNotice() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', pt: { xs: 4, sm: 8 } }}>
      <Paper variant="outlined" sx={{ p: 4, maxWidth: 420, width: '100%', textAlign: 'center' }}>
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'action.selected',
            color: 'text.secondary',
            mx: 'auto',
            mb: 2,
          }}
        >
          <LockPersonIcon />
        </Box>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>
          Super Admin access required
        </Typography>
        <Typography variant="body2" color="text.secondary">
          System Configuration is restricted to Super Admin accounts. Your account doesn't have
          that role, so there's nothing to unlock here - contact a Super Admin if you need this
          changed.
        </Typography>
      </Paper>
    </Box>
  );
}

export default function SystemSettings() {
  const { user } = useAuth();

  if (user?.roleCode !== ROLES.SUPER_ADMIN) return <RestrictedNotice />;

  return (
    <PasswordGate
      title="Re-enter your password"
      description="System Configuration controls how live production data reaches the backend - confirm it's really you before making changes."
    >
      <SystemSettingsPanel />
    </PasswordGate>
  );
}

function SystemSettingsPanel() {
  const { data: status, isLoading } = useDataSourceStatus();
  const setDataSource = useSetDataSource();
  const [pendingSource, setPendingSource] = useState(null);

  const confirmSwitch = async () => {
    await setDataSource.mutateAsync(pendingSource);
    setPendingSource(null);
  };

  return (
    <Box>
      <Paper variant="outlined" sx={{ p: 2.5, maxWidth: 720, mx: 'auto' }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>
          Production Data Source
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          Choose how live Produced Qty readings reach the backend. Only one source runs at a time -
          switching stops the other immediately, and the choice is applied on every restart too.
        </Typography>

        {isLoading ? (
          <Stack direction="row" justifyContent="center" sx={{ py: 3 }}>
            <CircularProgress size={24} />
          </Stack>
        ) : (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <SourceCard
              value="MQTT"
              active={status?.source === 'MQTT'}
              disabled={setDataSource.isPending}
              onSelect={setPendingSource}
              statusChip={
                <Chip
                  size="small"
                  label={status?.source === 'MQTT' ? (status?.mqtt?.connected ? 'Connected' : 'Connecting...') : 'Stopped'}
                  color={status?.source === 'MQTT' ? (status?.mqtt?.connected ? 'success' : 'warning') : 'default'}
                />
              }
              stats={
                <>
                  <Stat label="Broker" value={status?.mqtt?.brokerUrl || 'Not configured'} />
                  <Stat label="Topic" value={status?.mqtt?.topic || '—'} />
                </>
              }
            />
            <SourceCard
              value="JSON"
              active={status?.source === 'JSON'}
              disabled={setDataSource.isPending}
              onSelect={setPendingSource}
              statusChip={
                <Chip
                  size="small"
                  label={status?.source === 'JSON' ? (status?.json?.running ? 'Running' : 'Starting...') : 'Stopped'}
                  color={status?.source === 'JSON' ? (status?.json?.running ? 'success' : 'warning') : 'default'}
                />
              }
              stats={
                <>
                  <Stat
                    label="Unprocessed"
                    value={
                      status?.json?.unprocessedCount > 0 ? (
                        <Box component="span" sx={{ color: 'warning.main' }}>
                          {status.json.unprocessedCount}
                        </Box>
                      ) : (
                        0
                      )
                    }
                  />
                  <Stat label="Batch size" value={status?.json?.batchSize} />
                  <Stat label="Idle delay" value={`${status?.json?.idleDelayMs}ms`} />
                </>
              }
            />
          </Stack>
        )}

        {setDataSource.isError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {setDataSource.error.response?.data?.message || 'Could not switch data source'}
          </Alert>
        )}
      </Paper>

      <ConfirmDialog
        open={!!pendingSource}
        title={`Switch to ${pendingSource ? SOURCE_META[pendingSource].title : ''}?`}
        message={
          pendingSource === 'JSON'
            ? 'This disconnects MQTT immediately and starts polling raw_data instead. No further MQTT messages will be processed until you switch back.'
            : 'This stops polling raw_data immediately and connects to MQTT instead. Any unprocessed raw_data records stay queued until JSON Data is selected again.'
        }
        confirmLabel="Switch"
        loading={setDataSource.isPending}
        onConfirm={confirmSwitch}
        onClose={() => setPendingSource(null)}
      />
    </Box>
  );
}
