import api from './api.js';

export const getSellerDashboard = (config = {}) => api.get('/seller/dashboard', config);
export const getSellerRevenue = (params = {}, config = {}) => api.get('/seller/revenue', { ...config, params });
export const getSellerAnalytics = (params = {}, config = {}) => api.get('/seller/analytics', { ...config, params });
