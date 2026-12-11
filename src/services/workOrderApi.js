import api from './api.js';

export const workOrderApi = {
  getWorkOrders: (params = {}) => api.get('/work-orders', params),
  updateWorkOrder: (id, updates) => api.patch(`/work-orders/${id}`, updates)
};

export default workOrderApi;
