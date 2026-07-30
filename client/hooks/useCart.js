import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import {
  addLocalItem,
  clearLocalCart,
  removeLocalItem,
  setCart,
  setCartError,
  setCartStatus,
  updateLocalQuantity,
} from '../redux/cartSlice.js';
import { getStoredToken } from '../services/api.js';
import { addCartItem, clearCart, getCart, removeCartItem, updateCartItem } from '../services/cartService.js';
import { cartItems } from '../utils/cartHelpers.js';
import { apiMessage } from '../utils/helpers.js';

let cartRequest = null;
let hydratedToken = null;

export default function useCart() {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((state) => state.cart);
  const token = getStoredToken();
  const authenticated = Boolean(token);

  const refresh = useCallback(async (force = false) => {
    if (!authenticated) return;
    if (!force && hydratedToken === token) return;
    if (cartRequest) return cartRequest;
    dispatch(setCartStatus('loading'));
    cartRequest = getCart()
      .then(({ data }) => {
        hydratedToken = token;
        dispatch(setCart(cartItems(data.cart)));
      })
      .catch((requestError) => {
        dispatch(setCartError(apiMessage(requestError, 'Unable to load your cart.')));
      })
      .finally(() => {
        cartRequest = null;
      });
    return cartRequest;
  }, [authenticated, dispatch, token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const add = async (product, quantity = 1) => {
    if (!product?._id) return;
    if (!authenticated) {
      dispatch(addLocalItem({
        id: product._id,
        productId: product._id,
        title: product.title,
        price: product.discountPrice ?? product.price,
        image: product.images?.[0] || '',
        seller: product.seller?.name || 'Independent maker',
        stock: product.stock,
        quantity,
      }));
      toast.success('Added to your bag');
      return;
    }
    dispatch(setCartStatus('updating'));
    try {
      const { data } = await addCartItem(product._id, quantity);
      dispatch(setCart(cartItems(data.cart)));
      toast.success('Added to your bag');
    } catch (error) {
      dispatch(setCartError(apiMessage(error, 'Unable to update your cart.')));
      toast.error(apiMessage(error, 'Unable to update your cart.'));
    }
  };

  const update = async (item, quantity) => {
    if (quantity < 1 || quantity > item.stock) return;
    if (!authenticated) {
      dispatch(updateLocalQuantity({ id: item.id, quantity }));
      return;
    }
    dispatch(setCartStatus('updating'));
    try {
      const { data } = await updateCartItem(item.id, quantity);
      dispatch(setCart(cartItems(data.cart)));
    } catch (error) {
      toast.error(apiMessage(error, 'Unable to update quantity.'));
      dispatch(setCartStatus('idle'));
    }
  };

  const remove = async (item) => {
    if (!authenticated) {
      dispatch(removeLocalItem(item.id));
      return;
    }
    dispatch(setCartStatus('updating'));
    try {
      const { data } = await removeCartItem(item.id);
      dispatch(setCart(cartItems(data.cart)));
    } catch (error) {
      toast.error(apiMessage(error, 'Unable to remove item.'));
      dispatch(setCartStatus('idle'));
    }
  };

  const clear = async () => {
    if (!authenticated) {
      dispatch(clearLocalCart());
      return;
    }
    dispatch(setCartStatus('updating'));
    try {
      await clearCart();
      dispatch(setCart([]));
    } catch (error) {
      toast.error(apiMessage(error, 'Unable to clear cart.'));
      dispatch(setCartStatus('idle'));
    }
  };

  return {
    items,
    busy: status === 'loading' || status === 'updating',
    error,
    add,
    update,
    remove,
    clear,
    refresh,
  };
}
