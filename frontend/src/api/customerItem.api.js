import axiosClient from './axiosClient';

export const listMappedItems = (customerId) => axiosClient.get(`/customer-items/${customerId}`).then((r) => r.data.data);
export const replaceMappedItems = (customerId, itemIds) =>
  axiosClient.put(`/customer-items/${customerId}`, { itemIds }).then((r) => r.data.data);
