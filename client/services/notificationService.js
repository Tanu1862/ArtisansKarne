import api from './api.js';

export const getNotifications = (config = {}) => api.get('/notifications', config);
export const markNotificationRead = (id) => api.put(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => api.put('/notifications/read-all');
