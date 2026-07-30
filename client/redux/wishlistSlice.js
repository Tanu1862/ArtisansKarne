import { createSlice } from '@reduxjs/toolkit';

const storageKey = 'ac-wishlist';
const readProducts = () => {
  try {
    const products = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(products) ? products : [];
  } catch {
    return [];
  }
};
const persist = (products) => localStorage.setItem(storageKey, JSON.stringify(products));

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState: { products: readProducts(), status: 'idle', error: null },
  reducers: {
    setWishlist: (state, action) => { state.products = Array.isArray(action.payload) ? action.payload : []; state.status = 'idle'; state.error = null; persist(state.products); },
    setWishlistStatus: (state, action) => { state.status = action.payload; },
    setWishlistError: (state, action) => { state.status = 'idle'; state.error = action.payload; },
    addLocalWishlistItem: (state, action) => {
      if (!state.products.some((item) => item._id === action.payload._id)) state.products.push(action.payload);
      persist(state.products);
    },
    removeLocalWishlistItem: (state, action) => { state.products = state.products.filter((item) => item._id !== action.payload); persist(state.products); },
  },
});

export const { setWishlist, setWishlistStatus, setWishlistError, addLocalWishlistItem, removeLocalWishlistItem } = wishlistSlice.actions;
export default wishlistSlice.reducer;
