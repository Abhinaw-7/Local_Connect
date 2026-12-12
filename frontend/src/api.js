import axios from 'axios';

const MAX_RETRIES = 2;
const RETRYABLE_METHODS = new Set(['get', 'head', 'options']);
const TRANSIENT_STATUSES = new Set([502, 503, 504]);

const resolveApiBaseUrl = () =>
  import.meta.env.VITE_API_URL || 'https://local-connect-5.onrender.com/api';

export const getFriendlyErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!error) return fallback;

  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. The server may be waking up — please try again.';
    }
    return 'Service temporarily unavailable. Please check your connection and try again.';
  }

  const { status, data } = error.response;
  const serverMsg = typeof data?.message === 'string' ? data.message.trim() : '';

  if (status === 429) {
    return serverMsg || 'Too many requests. Please wait a moment and try again.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'Service temporarily unavailable. Please try again.';
  }
  if (status >= 500) {
    return 'Something went wrong on our end. Please try again.';
  }
  if (status === 401) {
    return serverMsg || 'Your session has expired. Please sign in again.';
  }

  return serverMsg || fallback;
};

const emitServiceStatus = (status, message = '') => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('localconnect:service-status', { detail: { status, message } }));
};

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const API = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 20000,
});

// Attach token to every request
API.interceptors.request.use(
  (config) => {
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
  },
  (error) => Promise.reject(error)
);

// Retry transient failures safely + normalize errors for UI
API.interceptors.response.use(
  (response) => {
    emitServiceStatus('ok');
    return response;
  },
  async (error) => {
    const config = error?.config;
    const status = error?.response?.status;
    const method = (config?.method || 'get').toLowerCase();
    const isTransient = !error?.response || TRANSIENT_STATUSES.has(status);
    const canRetry =
      Boolean(config) &&
      isTransient &&
      (RETRYABLE_METHODS.has(method) || config.retryable === true) &&
      (config.__retryCount || 0) < MAX_RETRIES;

    if (canRetry) {
      config.__retryCount = (config.__retryCount || 0) + 1;
      const delayMs = 1000 * 2 ** (config.__retryCount - 1);
      emitServiceStatus('waking', 'Server is waking up, retrying automatically...');
      await waitMs(delayMs);
      return API(config);
    }

    if (isTransient) {
      emitServiceStatus('unavailable', 'Service temporarily unavailable. Please try again.');
    }

    if (status === 403 && error.response?.data?.banned) {
      const msg = error.response.data.message || 'Your account has been banned from LocalConnect.';
      sessionStorage.setItem('lc_ban_notice', msg);
      window.dispatchEvent(new CustomEvent('localconnect:banned', { detail: msg }));
    } else if (status === 401) {
      const requestUrl = config?.url || '';
      const isAuthEndpoint =
        requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
      if (!isAuthEndpoint && localStorage.getItem('user')) {
        window.dispatchEvent(new Event('localconnect:unauthorized'));
      }
    }

    error.friendlyMessage = getFriendlyErrorMessage(error);
    console.error('API Error:', status || error.code || 'NETWORK', error.friendlyMessage);
    return Promise.reject(error);
  }
);

export default API;
