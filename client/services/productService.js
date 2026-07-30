import api from './api.js';

export const getProducts = (params = {}, config = {}) => api.get('/products', { ...config, params });
export const getProductById = (id, config = {}) => api.get(`/products/${id}`, config);
export const getSellerProducts = (params = {}, config = {}) => api.get('/seller/products', { ...config, params });
export const createProduct = (productData) => api.post('/seller/products', productData);
export const updateProduct = (id, productData) => api.put(`/seller/products/${id}`, productData);
export const removeProduct = (id) => api.delete(`/seller/products/${id}`);
