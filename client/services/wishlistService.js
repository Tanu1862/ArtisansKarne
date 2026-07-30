import api from './api.js';

export const getWishlist = (config = {}) => api.get('/wishlist', config);
export const addWishlistItem = (productId) => api.post('/wishlist', { productId });
export const removeWishlistItem = (productId) => api.delete(`/wishlist/${productId}`);
