import api from './api.js';
export const getProfile=(config={})=>api.get('/auth/me',config);
export const updateProfile=data=>api.patch('/users/me',data);
export const changePassword=data=>api.patch('/users/me/password',data);
export const getAddresses=(config={})=>api.get('/users/me/addresses',config);
export const addAddress=data=>api.post('/users/me/addresses',data);
export const removeAddress=id=>api.delete(`/users/me/addresses/${id}`);
