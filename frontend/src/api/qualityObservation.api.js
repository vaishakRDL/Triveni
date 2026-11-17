import axiosClient from './axiosClient';

export const listObservations = (params) =>
  axiosClient.get('/quality-observations', { params }).then((r) => ({ rows: r.data.data, meta: r.data.meta }));

export const getObservation = (id) => axiosClient.get(`/quality-observations/${id}`).then((r) => r.data.data);

export const raiseObservation = (payload) => axiosClient.post('/quality-observations', payload).then((r) => r.data.data);

export const transitionObservationStatus = (id, toStatus, remarks) =>
  axiosClient.post(`/quality-observations/${id}/status`, { toStatus, remarks }).then((r) => r.data.data);

export const addObservationCorrectiveAction = (id, correctiveAction) =>
  axiosClient.post(`/quality-observations/${id}/corrective-action`, { correctiveAction }).then((r) => r.data.data);
