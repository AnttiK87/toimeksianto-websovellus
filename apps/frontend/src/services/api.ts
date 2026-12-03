import axios from 'axios';
import loginService from './login.js';
import socket from './socket.js';

const api = axios.create();

api.interceptors.request.use((config) => {
  const token = loginService.getToken();

  if (token) {
    config.headers.Authorization = token;
  }

  if (socket.connected) {
    config.headers['X-Socket-ID'] = socket.id;
  }

  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.error('API 401:', error.config?.url, error.response?.data);
      loginService.clearToken();
      localStorage.removeItem('loggedAdminUser');

      if (window.location.pathname !== '/') {
        window.location.assign('/');
      }
    }

    return Promise.reject(error);
  },
);

export default api;
