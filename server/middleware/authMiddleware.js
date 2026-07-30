import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Store from '../models/Store.js';

const unauthorized = (res, message) => res.status(401).json({ success: false, message });

export const protect = async (req, res, next) => {
  const authorization = req.get('authorization');
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return unauthorized(res, 'Authentication token is required.');
  const token = authorization.replace(/^Bearer\s+/i, '').trim();
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.id) return unauthorized(res, 'Invalid authentication token.');
    const user = await User.findById(decoded.id).select('-password -refreshToken');
    if (!user) return unauthorized(res, 'User associated with this token no longer exists.');
    req.user = user;
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') return unauthorized(res, 'Your session has expired. Please log in again.');
    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') return unauthorized(res, 'Invalid authentication token.');
    return next(error);
  }
};

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return unauthorized(res, 'Authentication required.');
  if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, message: 'You are not authorized to access this resource.' });
  return next();
};

export const adminOnly = authorize('admin');
export const sellerOnly = authorize('seller', 'admin');

export const requireApprovedSellerStore = async (req, res, next) => {
  if (!req.user) return unauthorized(res, 'Authentication required.');
  if (req.user.role === 'admin') return next();

  try {
    const store = await Store.exists({
      owner: req.user._id,
      status: 'approved',
    });

    if (!store) {
      return res.status(403).json({
        success: false,
        message: 'An approved store is required to access seller features.',
      });
    }

    return next();
  } catch (error) {
    return next(error);
  }
};
