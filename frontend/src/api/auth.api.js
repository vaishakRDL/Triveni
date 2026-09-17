import axiosClient from './axiosClient';

export const login = (payload) => axiosClient.post('/auth/login', payload).then((r) => r.data.data);
export const me = () => axiosClient.get('/auth/me').then((r) => r.data.data);

export const forgotPassword = (email) => axiosClient.post('/auth/forgot-password', { email }).then((r) => r.data.data);
export const resetPassword = (token, newPassword) =>
  axiosClient.post('/auth/reset-password', { token, newPassword }).then((r) => r.data.data);

// Step-up re-auth for sensitive screens (System Configuration) - confirms the already-logged-in
// user's own password again; issues no new tokens, just a yes/no.
export const verifyPassword = (password) => axiosClient.post('/auth/verify-password', { password }).then((r) => r.data.data);
