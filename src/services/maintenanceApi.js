import api from './api.js';

export const maintenanceApi = {
  getMaintenancePlans: (params = {}) => api.get('/maintenance', params),
  createPlan: (plan) => api.post('/maintenance', plan),
  updatePlan: (id, updates) => api.patch(`/maintenance/${id}`, updates)
};

export default maintenanceApi;
