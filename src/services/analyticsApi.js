import api from './api.js';

export const analyticsApi = {
  getDashboardAnalytics: () => api.get('/analytics/dashboard'),
  getDepartmentAnalytics: (deptId) => api.get('/analytics/department', { department_id: deptId }),
  getHotspots: () => api.get('/analytics/hotspots')
};

export default analyticsApi;
