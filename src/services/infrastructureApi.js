import api from './api.js';

export const infrastructureApi = {
  getAssets: (params = {}) => api.get('/infrastructure', params),
  createAsset: (asset) => api.post('/infrastructure', asset),
  updateAsset: (id, updates) => api.patch(`/infrastructure/${id}`, updates)
};

export default infrastructureApi;
