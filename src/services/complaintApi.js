import api from './api.js';

export const complaintApi = {
  submitComplaint: (data) => api.post('/complaints', data),
  getComplaints: (params = {}) => api.get('/complaints', params),
  getComplaintById: (id) => api.get(`/complaints/${id}`),
  submitFeedback: (id, feedback) => api.post(`/complaints/${id}/feedback`, feedback),
  reopenComplaint: (id, data) => api.post(`/complaints/${id}/reopen`, data),
  assignWorker: (id, data) => api.post(`/complaints/${id}/assign`, data)
};

export default complaintApi;
