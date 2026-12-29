import api from './api';

/** Remove empty strings / undefined so they are not sent as query params. */
function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  );
}

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  updateProfile: (payload) => api.put('/auth/profile', payload),
  changePassword: (payload) => api.put('/auth/change-password', payload),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats'),
  recentTransactions: (limit = 6) => api.get('/dashboard/recent-transactions', { params: { limit } }),
  recentAlerts: (limit = 5) => api.get('/dashboard/recent-alerts', { params: { limit } }),
  notifications: () => api.get('/dashboard/notifications'),
};

export const customersApi = {
  list: (params) => api.get('/customers', { params: cleanParams(params) }),
  get: (id) => api.get(`/customers/${id}`),
  create: (payload) => api.post('/customers', payload),
  update: (id, payload) => api.put(`/customers/${id}`, payload),
  remove: (id) => api.delete(`/customers/${id}`),
};

export const accountsApi = {
  list: (params) => api.get('/accounts', { params: cleanParams(params) }),
  get: (id) => api.get(`/accounts/${id}`),
  transactions: (id) => api.get(`/accounts/${id}/transactions`),
  create: (payload) => api.post('/accounts', payload),
  update: (id, payload) => api.put(`/accounts/${id}`, payload),
};

export const transactionsApi = {
  list: (params) => api.get('/transactions', { params: cleanParams(params) }),
  get: (id) => api.get(`/transactions/${id}`),
  create: (payload) => api.post('/transactions', payload),
};

export const alertsApi = {
  list: (params) => api.get('/fraud-alerts', { params: cleanParams(params) }),
  get: (id) => api.get(`/fraud-alerts/${id}`),
  updateStatus: (id, alert_status) => api.put(`/fraud-alerts/${id}/status`, { alert_status }),
};

export const usersApi = {
  list: (params) => api.get('/users', { params: cleanParams(params) }),
  updateStatus: (id, is_active) => api.put(`/users/${id}/status`, { is_active }),
  updateRole: (id, role) => api.put(`/users/${id}/role`, { role }),
};
