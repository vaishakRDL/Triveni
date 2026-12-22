import axiosClient from './axiosClient';

export const getCoilOptions = () => axiosClient.get('/coils/options').then((r) => r.data.data);
export const getCoilReport = (params) => axiosClient.get('/coils/report', { params }).then((r) => r.data.data);
export const getCoilTrace = (id) => axiosClient.get(`/coils/${id}/trace`).then((r) => r.data.data);
export const setCoilLocation = (id, locationId) => axiosClient.patch(`/coils/${id}/location`, { locationId }).then((r) => r.data.data);
export const addCoilStock = (id, body) => axiosClient.post(`/coils/${id}/additional-stock`, body).then((r) => r.data.data);

/** Downloads the coil report as Excel (xlsx) or PDF - built server-side from the same data as the screen. */
export const exportCoilReport = async (format, params) => {
  const response = await axiosClient.get('/coils/report/export', { params: { ...params, format }, responseType: 'blob' });
  const mime = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const match = (response.headers?.['content-disposition'] || '').match(/filename="?([^"]+)"?/);
  const url = window.URL.createObjectURL(new Blob([response.data], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', match ? match[1] : `coil-consumption-report.${format}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
