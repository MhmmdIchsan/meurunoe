import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Inject access token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

function clearSessionAndRedirect() {
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user');
  if (!window.location.pathname.includes('/login')) {
    window.location.replace('/login');
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || '';
    const status = error.response?.status;

    if (import.meta.env.DEV) {
      const body = error.response?.data;
      console.error(`[API Error ${status}] ${url}:`, body?.message || error.message);
    }

    // Coba refresh token otomatis jika 401 (bukan dari endpoint login/refresh sendiri)
    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/refresh')
    ) {
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        originalRequest._retry = true;
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken })
              .then((res) => {
                const payload = res.data?.data || res.data;
                if (!payload?.token) {
                  throw new Error('Token baru tidak ditemukan');
                }
                localStorage.setItem('token', payload.token);
                if (payload.refresh_token) {
                  localStorage.setItem('refresh_token', payload.refresh_token);
                }
                if (payload.user) {
                  localStorage.setItem('user', JSON.stringify(payload.user));
                }
                return payload.token;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }

          const newToken = await refreshPromise;
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        } catch {
          clearSessionAndRedirect();
          return Promise.reject(error);
        }
      }

      clearSessionAndRedirect();
    }

    return Promise.reject(error);
  }
);

export default api;
