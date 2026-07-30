import api from './api.js';

export const getCart = (config = {}) => api.get('/cart', config);
export const addCartItem = (productId, quantity = 1) => api.post('/cart', { productId, quantity });
export const updateCartItem = (itemId, quantity) => api.put(`/cart/${itemId}`, { quantity });
export const removeCartItem = (itemId) => api.delete(`/cart/${itemId}`);
export const clearCart = () => api.delete('/cart');
