import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';

const signToken = (id) =>
  jwt.sign(
    { id },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRE || '7d',
    }
  );

const responseUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  avatar: user.avatar,
  isVerified: user.isVerified,
});

const normalizedRole = (role) =>
  ({
    seller: 'seller',
    vendor: 'seller',
    buyer: 'buyer',
    customer: 'buyer',
  }[String(role || 'buyer').toLowerCase()] ||
  String(role || 'buyer').toLowerCase());

const validEmail = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '')) &&
  String(value).length <= 254;

const validPassword = (value) =>
  typeof value === 'string' &&
  value.length >= 8 &&
  value.length <= 128 &&
  /[A-Za-z]/.test(value) &&
  /\d/.test(value);

const handleControllerError = (error, res, next) => {
  if (typeof next === 'function') {
    return next(error);
  }

  return res.status(500).json({
    success: false,
    message: error.message || 'Internal server error.',
  });
};

export const register = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      role = 'buyer',
    } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email and password are required.',
      });
    }

    if (!validEmail(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid email address.',
      });
    }

    if (!validPassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be 8–128 characters and include a letter and number.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.exists({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const normalized = normalizedRole(role);

    if (!['buyer', 'seller'].includes(normalized)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account role.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone?.trim() || '',
      role: normalized,
    });

    return res.status(201).json({
      success: true,
      token: signToken(user._id),
      user: responseUser(user),
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    if (!validEmail(email.trim()) || String(password).length > 128) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const normalized = normalizedRole(user.role);

    if (user.role !== normalized) {
      user.role = normalized;
      await user.save();
    }

    return res.json({
      success: true,
      token: signToken(user._id),
      user: responseUser(user),
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

export const getProfile = (req, res) => {
  return res.json({
    success: true,
    user: responseUser(req.user),
  });
};

export const logout = async (req, res, next) => {
  try {
    if (req.user) {
      req.user.refreshToken = undefined;
      await req.user.save();
    }

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/',
    });

    return res.json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required.',
      });
    }

    const user = await User.findOne({ email }).select(
      '+passwordResetToken +passwordResetExpires'
    );

    const genericMessage =
      'If an account exists for that email, a password reset token has been created.';

    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    return res.status(200).json({
      success: true,
      message: genericMessage,
      ...(process.env.NODE_ENV !== 'production' ? { resetToken } : {}),
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const token = String(req.body.token || req.params.token || '').trim();
    const password = String(req.body.password || '');

    if (!token || !validPassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'A valid token and password of 8–128 characters containing a letter and number are required.',
      });
    }

    const passwordResetToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');
    const user = await User.findOne({
      passwordResetToken,
      passwordResetExpires: { $gt: new Date() },
    }).select('+password +passwordResetToken +passwordResetExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Password reset token is invalid or expired.',
      });
    }

    user.password = await bcrypt.hash(password, 12);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshToken = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully.',
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};
