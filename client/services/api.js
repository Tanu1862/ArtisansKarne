import axios from 'axios';

const configuredApiUrl = String(
  import.meta.env.VITE_API_URL || ''
)
  .trim()
  .replace(/\/+$/, '');

const apiBaseUrl =
  configuredApiUrl ||
  (import.meta.env.DEV
    ? 'http://localhost:5000/api'
    : '');

if (!apiBaseUrl) {
  throw new Error(
    'VITE_API_URL is required for a production deployment.'
  );
}

const invalidValues = new Set([
  '',
  'null',
  'undefined',
  'bearer',
]);

const findToken = (value, depth = 0) => {
  if (depth > 3 || !value) return null;

  if (typeof value === 'string') {
    return parseStorageValue(value, depth + 1);
  }

  if (typeof value !== 'object') {
    return null;
  }

  if (
    typeof value.token === 'string' ||
    typeof value.accessToken === 'string'
  ) {
    return parseStorageValue(
      value.token || value.accessToken,
      depth + 1
    );
  }

  return (
    Object.values(value)
      .map((entry) => findToken(entry, depth + 1))
      .find(Boolean) || null
  );
};

const parseStorageValue = (value, depth = 0) => {
  if (!value || typeof value !== 'string') {
    return null;
  }

  let current = value.trim();

  if (invalidValues.has(current.toLowerCase())) {
    return null;
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const parsed = JSON.parse(current);

      if (typeof parsed === 'string') {
        current = parsed.trim();
        continue;
      }

      if (parsed && typeof parsed === 'object') {
        return findToken(parsed, depth + 1);
      }
    } catch {
      break;
    }
  }

  current = current
    .replace(/^Bearer\s+/i, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();

  const jwtPattern =
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

  if (
    invalidValues.has(current.toLowerCase()) ||
    !jwtPattern.test(current)
  ) {
    return null;
  }

  return current;
};

export const normalizeAuthToken = (value) =>
  parseStorageValue(value);

export const getStoredToken = () => {
  const storedValue = localStorage.getItem('token');
  const token = parseStorageValue(storedValue);

  if (storedValue !== null && !token) {
    clearAuthStorage();
  }

  return token;
};

export const clearAuthStorage = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

const api = axios.create({
  baseURL: apiBaseUrl,

  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();

    if (token) {
      config.headers = config.headers || {};

      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,

  (error) => {
    const status = error?.response?.status;
    const path = error?.config?.url || '';

    const authRequest =
      /\/auth\/(login|register|refresh|forgot-password|reset-password)/.test(
        path
      );

    if (
      status === 401 &&
      !authRequest &&
      error?.config &&
      !error.config._authHandled
    ) {
      error.config._authHandled = true;

      clearAuthStorage();

      window.dispatchEvent(
        new CustomEvent('artisans:auth-expired')
      );
    }

    return Promise.reject(error);
  }
);

export default api;
