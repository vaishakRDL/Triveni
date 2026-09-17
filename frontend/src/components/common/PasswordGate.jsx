import { useState } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import LockIcon from '@mui/icons-material/Lock';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import * as authApi from '../../api/auth.api';

/**
 * Step-up re-authentication gate - re-enters your own password before revealing a sensitive
 * screen, even though you're already logged in (protects against e.g. someone walking up to an
 * admin's already-unlocked session). Unverified on every mount, not persisted anywhere client-side
 * (sessionStorage/localStorage included) - navigating away and back always asks again. The server
 * still separately enforces who's actually allowed here (see systemSettings.routes.js's
 * requireRole(ADMIN)) - this is a UX/defense-in-depth layer on top of that, not a substitute for it.
 */
export default function PasswordGate({ title = 'Re-enter your password', description, children }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  if (verified) return children;

  const submit = async (e) => {
    e.preventDefault();
    if (!password) return;
    setError('');
    setVerifying(true);
    try {
      await authApi.verifyPassword(password);
      setVerified(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Incorrect password');
    } finally {
      setVerifying(false);
      setPassword('');
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', pt: { xs: 4, sm: 8 } }}>
      <Paper variant="outlined" sx={{ p: 4, maxWidth: 400, width: '100%' }}>
        <Stack spacing={2} alignItems="center" sx={{ mb: 1 }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
            }}
          >
            <LockIcon />
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="subtitle1" fontWeight={700}>
              {title}
            </Typography>
            {description && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {description}
              </Typography>
            )}
          </Box>
        </Stack>

        <Box component="form" onSubmit={submit} noValidate sx={{ mt: 2 }}>
          <Stack spacing={2}>
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              fullWidth
              autoComplete="current-password"
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPassword((s) => !s)} edge="end" size="small">
                      {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            {error && <Alert severity="error">{error}</Alert>}
            <Button type="submit" variant="contained" size="large" disabled={!password || verifying}>
              {verifying ? 'Verifying...' : 'Unlock'}
            </Button>
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}
