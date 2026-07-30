import api from './api.js';
import { invalidateCategoryCache } from './categoryService.js';

export const getAdminDashboard = (config = {}) => api.get('/admin/dashboard', config);
export const getAdminUsers = (params = {}, config = {}) => api.get('/admin/users', { ...config, params });
export const updateAdminUserRole = (id, role) => api.put(`/admin/users/${id}/role`, { role });
export const deleteAdminUser = (id) => api.delete(`/admin/users/${id}`);
export const getAdminStores = (params = {}, config = {}) => api.get('/admin/stores', { ...config, params });
export const updateAdminStoreStatus = (id, status, rejectionReason = '') =>
  api.put(`/admin/stores/${id}/status`, { status, rejectionReason });
export const getAdminProducts = (params = {}, config = {}) => api.get('/admin/products', { ...config, params });
export const deleteAdminProduct = (id) => api.delete(`/admin/products/${id}`);
export const updateAdminProduct = (id, data) => api.patch(`/admin/products/${id}`, data);
export const getAdminOrders = (params = {}, config = {}) => api.get('/admin/orders', { ...config, params });
export const updateAdminOrderStatus = (id, status, paymentStatus) =>
  api.put(`/admin/orders/${id}/status`, {
    status,
    ...(paymentStatus ? { paymentStatus } : {}),
  });

export const getAdminCategories = (config = {}) => api.get('/categories/admin', config);
export const createAdminCategory = async (data) => {
  const response = await api.post('/categories', data);
  invalidateCategoryCache();
  return response;
};
export const updateAdminCategory = async (id, data) => {
  const response = await api.put(`/categories/${id}`, data);
  invalidateCategoryCache();
  return response;
};
export const deleteAdminCategory = async (id) => {
  const response = await api.delete(`/categories/${id}`);
  invalidateCategoryCache();
  return response;
};

export const getAdminCoupons = (config = {}) => api.get('/coupons', config);
export const createAdminCoupon = (data) => api.post('/coupons', data);
export const updateAdminCoupon = (id, data) => api.put(`/coupons/${id}`, data);
export const deleteAdminCoupon = (id) => api.delete(`/coupons/${id}`);
export const getAdminAnalytics = (params = {}, config = {}) => api.get('/admin/analytics', { ...config, params });
export const getAdminReports = (params = {}, config = {}) => api.get('/admin/reports', { ...config, params });
