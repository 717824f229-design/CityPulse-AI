import api from './api.js';

export const userApi = {
  getUsers: (params = {}) => api.get('/users', params),
  getUserById: (id) => api.get(`/users/${id}`),
  updateUserRole: (id, data) => api.patch(`/users/${id}`, data)
};

export default userApi;
