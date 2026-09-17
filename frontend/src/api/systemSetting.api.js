import axiosClient from './axiosClient';

export const getDataSourceStatus = () => axiosClient.get('/system-settings/data-source').then((r) => r.data.data);
export const setDataSource = (source) => axiosClient.put('/system-settings/data-source', { source }).then((r) => r.data.data);
