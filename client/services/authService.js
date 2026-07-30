import api, { clearAuthStorage, normalizeAuthToken } from './api.js';

const persistAuth = ({ token, user }) => {
  const normalizedToken = normalizeAuthToken(token);
  if (!normalizedToken) throw new Error('Authentication response did not include a valid token');
  if (!user || typeof user !== 'object' || !user._id || !user.email || !user.role) {
    throw new Error('Authentication response did not include a valid user');
  }
  localStorage.setItem('token', normalizedToken);
  localStorage.setItem('user', JSON.stringify(user));
  ['authToken', 'accessToken', 'authUser', 'auth'].forEach((key) => {
    localStorage.removeItem(key);
  });
  window.dispatchEvent(new CustomEvent('artisans:auth-changed', {
    detail: { user },
  }));
  return { token: normalizedToken, user };
};

export const login = async (credentials) => persistAuth((await api.post('/auth/login', credentials)).data);
export const register = async (payload) => persistAuth((await api.post('/auth/register', payload)).data);
export const logout = async () => {
  try {
    await api.post('/auth/logout');
  } finally {
    clearAuthStorage();
    window.dispatchEvent(new CustomEvent('artisans:auth-expired'));
  }
};
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email });
export const resetPassword = (token, password) => api.post('/auth/reset-password', { token, password });
