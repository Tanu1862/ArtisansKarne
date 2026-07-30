import api from './api.js';

export const createStore = (data) => api.post('/store', data);
export const getMyStore = (config = {}) => api.get('/store/my-store', config);
export const updateMyStore = (data) => api.put('/store/my-store', data);
