import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import {
  addLocalWishlistItem,
  removeLocalWishlistItem,
  setWishlist,
  setWishlistError,
  setWishlistStatus,
} from '../redux/wishlistSlice.js';
import { getStoredToken } from '../services/api.js';
import { addWishlistItem, getWishlist, removeWishlistItem } from '../services/wishlistService.js';
import { apiMessage } from '../utils/helpers.js';

let wishlistRequest = null;
let hydratedToken = null;

export default function useWishlist() {
  const dispatch = useDispatch();
  const { products, status, error } = useSelector((state) => state.wishlist);
  const token = getStoredToken();
  const authenticated = Boolean(token);

  const refresh = useCallback(async (force = false) => {
    if (!authenticated) return;
    if (!force && hydratedToken === token) return;
    if (wishlistRequest) return wishlistRequest;
    dispatch(setWishlistStatus('loading'));
    wishlistRequest = getWishlist()
      .then(({ data }) => {
        hydratedToken = token;
        dispatch(setWishlist(
        Array.isArray(data?.wishlist?.products)
          ? data.wishlist.products
          : [],
        ));
      })
      .catch((requestError) => {
        dispatch(setWishlistError(apiMessage(requestError, 'Unable to load your wishlist.')));
      })
      .finally(() => {
        wishlistRequest = null;
      });
    return wishlistRequest;
  }, [authenticated, dispatch, token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const toggle = async (product) => {
    const exists = products.some((entry) => entry._id === product._id);
    if (!authenticated) {
      dispatch(exists ? removeLocalWishlistItem(product._id) : addLocalWishlistItem(product));
      return;
    }
    dispatch(setWishlistStatus('updating'));
    try {
      const { data } = exists
        ? await removeWishlistItem(product._id)
        : await addWishlistItem(product._id);
      dispatch(setWishlist(
        Array.isArray(data?.wishlist?.products)
          ? data.wishlist.products
          : [],
      ));
      toast.success(exists ? 'Removed from wishlist' : 'Saved to wishlist');
    } catch (error) {
      toast.error(apiMessage(error, 'Unable to update wishlist.'));
      dispatch(setWishlistStatus('idle'));
    }
  };

  return {
    products,
    busy: status === 'loading' || status === 'updating',
    error,
    refresh,
    toggle,
  };
}
