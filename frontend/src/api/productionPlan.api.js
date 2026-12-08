import axiosClient from './axiosClient';

export const uploadExcel = (file, onUploadProgress) => {
  const formData = new FormData();
  formData.append('file', file);
  return axiosClient
    .post('/production-plans/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    })
    .then((r) => r.data.data);
};

export const fetchExternalPlan = (date) =>
  axiosClient.post('/production-plans/fetch-external', { date }).then((r) => r.data.data);

// selection: { mode: 'only' | 'except', rowIndexes } - omit to import every valid row.
export const confirmImport = (importId, orderDate, shiftId, selection) =>
  axiosClient.post(`/production-plans/imports/${importId}/confirm`, { orderDate, shiftId, selection }).then((r) => r.data.data);

export const getImportErrors = (importId) =>
  axiosClient.get(`/production-plans/imports/${importId}/errors`).then((r) => r.data.data);

// One page of a staged import's rows - view: 'all' | 'valid' | 'invalid'. Returns
// { rows, hasErrors, meta: { page, pageSize, total } }.
export const getImportRows = (importId, { view, page, pageSize }) =>
  axiosClient
    .get(`/production-plans/imports/${importId}/rows`, { params: { view, page, pageSize } })
    .then((r) => ({ ...r.data.data, meta: r.data.meta }));

export const downloadImportErrors = async (importId) => {
  const response = await axiosClient.get(`/production-plans/imports/${importId}/errors/download`, {
    responseType: 'blob',
  });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `import-${importId}-errors.xlsx`);
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export const downloadTemplate = async () => {
  const response = await axiosClient.get('/production-plans/template', { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'production-order-template.xlsx');
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export const listPlans = (params) => axiosClient.get('/production-plans', { params }).then((r) => r.data);

export const getPlan = (id) => axiosClient.get(`/production-plans/${id}`).then((r) => r.data.data);

export const deletePlan = (id) => axiosClient.delete(`/production-plans/${id}`).then((r) => r.data.data);
