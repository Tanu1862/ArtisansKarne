import api from './api.js';

export const createOrder = (payload, idempotencyKey) =>
  api.post('/orders', payload, {
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
  });
export const getMyOrders = (params = {}, config = {}) => api.get('/orders/my-orders', { ...config, params });
export const getMyOrder = (id, config = {}) => api.get(`/orders/${id}`, config);
export const cancelMyOrder = (id) => api.patch(`/orders/${id}/cancel`);
export const getSellerOrders = (params = {}, config = {}) => api.get('/seller/orders', { ...config, params });
export const updateSellerOrderStatus = (id, status) => api.patch(`/orders/${id}/seller-status`, { status });
