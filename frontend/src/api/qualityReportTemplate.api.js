import axiosClient from './axiosClient';

export const listReportTemplates = (params) => axiosClient.get('/quality-report-templates', { params }).then((r) => r.data.data);

export const getFieldSources = () => axiosClient.get('/quality-report-templates/field-sources').then((r) => r.data.data);

export const getReportTemplate = (id) => axiosClient.get(`/quality-report-templates/${id}`).then((r) => r.data.data);

export const createReportTemplate = (payload) => axiosClient.post('/quality-report-templates', payload).then((r) => r.data.data);

export const updateReportTemplate = (id, payload) =>
  axiosClient.put(`/quality-report-templates/${id}`, payload).then((r) => r.data.data);

export const deleteReportTemplate = (id) => axiosClient.delete(`/quality-report-templates/${id}`).then((r) => r.data.data);

/** Renders the given (possibly unsaved) layout against the most recent real inspection for that
 * machine and opens it in a new tab - lets the builder preview a layout before saving it. */
export const previewReportTemplate = async (machineId, layoutJson) => {
  const response = await axiosClient.post(
    '/quality-report-templates/preview',
    { machineId: machineId ?? null, layoutJson },
    { responseType: 'blob' }
  );
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  window.open(url, '_blank', 'noopener');
  // Revoke well after the new tab has had time to load the blob URL, not immediately - an
  // immediate revoke can race the new tab's own fetch of it, especially on a slower machine.
  setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
};
