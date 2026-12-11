import api from './api.js';

export const incidentApi = {
  getIncidents: (params = {}) => api.get('/incidents', params),
  getIncidentById: (id) => api.get(`/incidents/${id}`),
  assignOfficer: (id, officerId) => api.post(`/incidents/${id}/assign`, { officer_user_id: officerId }),
  createWorkOrder: (id, workOrder) => api.post(`/incidents/${id}/work-orders`, workOrder),
  submitResolution: (id, data) => api.post(`/incidents/${id}/resolve`, data),
  verifyResolution: (id, data) => api.post(`/incidents/${id}/verify`, data),
  recordMonitoring: (id, data) => api.post(`/incidents/${id}/monitoring`, data)
};

export default incidentApi;
