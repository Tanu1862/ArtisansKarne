import { createSlice } from '@reduxjs/toolkit';

const storageKey = 'ac-cart';
const readItems = () => {
  try {
    const items = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
};
const persist = (items) => localStorage.setItem(storageKey, JSON.stringify(items));

const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: readItems(), status: 'idle', error: null },
  reducers: {
    setCart: (state, action) => { state.items = Array.isArray(action.payload) ? action.payload : []; state.status = 'idle'; state.error = null; persist(state.items); },
    setCartStatus: (state, action) => { state.status = action.payload; },
    setCartError: (state, action) => { state.status = 'idle'; state.error = action.payload; },
    addLocalItem: (state, action) => {
      const item = action.payload;
      const existing = state.items.find((entry) => entry.productId === item.productId);
      if (existing) existing.quantity = Math.min(existing.quantity + item.quantity, existing.stock ?? Infinity);
      else state.items.push(item);
      persist(state.items);
    },
    updateLocalQuantity: (state, action) => {
      const item = state.items.find((entry) => entry.id === action.payload.id);
      if (item) item.quantity = Math.max(1, Math.min(action.payload.quantity, item.stock ?? Infinity));
      persist(state.items);
    },
    removeLocalItem: (state, action) => { state.items = state.items.filter((entry) => entry.id !== action.payload); persist(state.items); },
    clearLocalCart: (state) => { state.items = []; persist([]); },
  },
});

export const { setCart, setCartStatus, setCartError, addLocalItem, updateLocalQuantity, removeLocalItem, clearLocalCart } = cartSlice.actions;
export default cartSlice.reducer;
