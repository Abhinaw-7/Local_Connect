import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Attach token to every request
API.interceptors.request.use((config) => {
  const userString = localStorage.getItem('user');
  if (userString) {
    try {
      const user = JSON.parse(userString);
      if (user?.token) {
        config.headers.Authorization = `Bearer ${user.token}`;
      }
    } catch (err) {
      console.error('Error parsing user from localStorage:', err);
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Add a response interceptor for easier debugging
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 403 && error.response?.data?.banned) {
      const msg = error.response.data.message || 'Your account has been banned from LocalConnect.';
      sessionStorage.setItem('lc_ban_notice', msg);
      window.dispatchEvent(new CustomEvent('localconnect:banned', { detail: msg }));
    }
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export default API;
