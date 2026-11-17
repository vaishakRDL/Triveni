import axiosClient from './axiosClient';

export const lookupCoilInfo = (coilNo, div) =>
  axiosClient.get(`/coil-lookup/${encodeURIComponent(coilNo)}`, { params: { div } }).then((r) => r.data.data);
