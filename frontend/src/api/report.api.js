import axiosClient from './axiosClient';

export const getReportOptions = () => axiosClient.get('/reports/options').then((r) => r.data.data);
export const getProductionReport = (params) => axiosClient.get('/reports/production', { params }).then((r) => r.data.data);
export const getRuntimeReport = (params) => axiosClient.get('/reports/runtime', { params }).then((r) => r.data.data);
export const getMachineDrilldown = (params) => axiosClient.get('/reports/machine-drilldown', { params }).then((r) => r.data.data);

/** Downloads a report as Excel (xlsx) or PDF - the server builds it from the same data as the screen. */
export const exportReport = async (type, format, params) => {
  const response = await axiosClient.get(`/reports/${type}/export`, { params: { ...params, format }, responseType: 'blob' });
  const mime = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const disposition = response.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const name = match ? match[1] : `${type}-report.${format}`;
  const url = window.URL.createObjectURL(new Blob([response.data], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', name);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
