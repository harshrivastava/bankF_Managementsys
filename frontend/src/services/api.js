import axios from 'axios';

export const TOKEN_KEY = 'aegis.token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the stored JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A 401 from any endpoint other than login/register means the session is no
// longer valid (expired, logged out, deactivated or role/status token bump).
// AuthContext listens for this event and clears the session.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isCredentialAttempt = url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isCredentialAttempt) {
      window.dispatchEvent(
        new CustomEvent('auth:unauthorized', {
          detail: { message: error.response?.data?.message || 'Your session has ended. Please sign in again.' },
        })
      );
    }
    return Promise.reject(error);
  }
);

export default api;
