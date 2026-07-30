import api from './api.js';

export const getProductReviews = (productId, params = {}, config = {}) => api.get(`/reviews/product/${productId}`, { ...config, params });
export const createReview = (payload) => api.post('/reviews', payload);
export const removeReview = (id) => api.delete(`/reviews/${id}`);
export const getMyReviews = (params = {}, config = {}) => api.get('/reviews/my', { ...config, params });
