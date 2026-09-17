import axiosClient from './axiosClient';

export const listCustomers = (params) => axiosClient.get('/customers', { params }).then((r) => r.data);
export const createCustomer = (payload) => axiosClient.post('/customers', payload).then((r) => r.data.data);
export const updateCustomer = (id, payload) => axiosClient.put(`/customers/${id}`, payload).then((r) => r.data.data);
export const deleteCustomer = (id) => axiosClient.delete(`/customers/${id}`).then((r) => r.data.data);
