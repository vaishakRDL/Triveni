import axiosClient from './axiosClient';

export const listCoilGrades = () => axiosClient.get('/coil-lookup/options/grades').then((r) => r.data.data);

export const lookupCoilInfo = (coilNo, div) =>
  axiosClient.get(`/coil-lookup/${encodeURIComponent(coilNo)}`, { params: { div } }).then((r) => r.data.data);
