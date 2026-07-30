export const money = (value) => `$${Number(value || 0).toFixed(2)}`;

export const apiMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

export const currentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};
