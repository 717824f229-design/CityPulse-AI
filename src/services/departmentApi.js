import api from './api.js';

export const departmentApi = {
  getDepartments: (params = {}) => api.get('/departments', params),
  createDepartment: (dept) => api.post('/departments', dept),
  updateDepartment: (id, updates) => api.patch(`/departments/${id}`, updates)
};

export default departmentApi;
