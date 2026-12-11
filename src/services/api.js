// Centralized API Client

const BASE_URL = '/api';

export async function request(endpoint, options = {}) {
  const token = localStorage.getItem('citypulse_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers
  };

  try {
    const res = await fetch(`${BASE_URL}${endpoint}`, config);

    // Handle 401 Unauthorized
    if (res.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
      localStorage.removeItem('citypulse_token');
      localStorage.removeItem('citypulse_user');
      window.dispatchEvent(new CustomEvent('citypulse_auth_expired'));
    }

    const json = await res.json();
    if (!res.ok || json.success === false) {
      const errorMsg = json.error?.message || `HTTP ${res.status}: ${res.statusText}`;
      const err = new Error(errorMsg);
      err.code = json.error?.code || 'API_ERROR';
      err.status = res.status;
      throw err;
    }

    return json.data !== undefined ? json.data : json;
  } catch (err) {
    console.error(`[API Request Error] ${endpoint}:`, err);
    throw err;
  }
}

export const api = {
  get: (endpoint, params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request(`${endpoint}${qs}`, { method: 'GET' });
  },
  post: (endpoint, body = {}) => {
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },
  patch: (endpoint, body = {}) => {
    return request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
  },
  delete: (endpoint) => {
    return request(endpoint, { method: 'DELETE' });
  }
};

export default api;
