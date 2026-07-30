import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';

const safeUser = (user) => user.toSafeObject();

const requiredAddressFields = [
  'fullName',
  'phone',
  'address',
  'city',
  'pincode',
  'country',
];

const validAddress = (address) =>
  requiredAddressFields.every((field) =>
    String(address?.[field] || '').trim()
  );

const cleanAddressData = (body) => {
  const address = {};

  for (const field of [
    'label',
    'fullName',
    'phone',
    'address',
    'city',
    'state',
    'pincode',
    'country',
    'type',
  ]) {
    if (body[field] !== undefined) {
      address[field] = String(body[field]).trim();
    }
  }

  address.isDefault =
    body.isDefault === true || body.isDefault === 'true';

  return address;
};

export const updateProfile = async (req, res, next) => {
  try {
    const updates = {};

    for (const field of ['name', 'phone', 'avatar']) {
      if (req.body[field] !== undefined) {
        updates[field] = String(req.body[field]).trim();
      }
    }

    if (req.body.email !== undefined) {
      const email = String(req.body.email).trim().toLowerCase();

      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({
          success: false,
          message: 'Enter a valid email address.',
        });
      }

      const existingUser = await User.exists({
        email,
        _id: { $ne: req.user._id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists.',
        });
      }

      updates.email = email;
    }

    if (updates.name !== undefined && updates.name.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name must contain at least 2 characters.',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    res.json({
      success: true,
      user: safeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message:
          'Current password and a new password of at least 8 characters are required.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!passwordMatches) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);

    await user.save();

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const getAddresses = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    res.json({
      success: true,
      addresses: user.addresses || [],
    });
  } catch (error) {
    next(error);
  }
};

export const addAddress = async (req, res, next) => {
  try {
    if (!validAddress(req.body)) {
      return res.status(400).json({
        success: false,
        message:
          'Complete recipient, phone, and address details are required.',
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const addressData = cleanAddressData(req.body);

    if (user.addresses.length >= 10) {
      return res.status(400).json({
        success: false,
        message: 'A maximum of 10 addresses is allowed.',
      });
    }

    if (addressData.isDefault || !user.addresses.length) {
      user.addresses.forEach((address) => {
        address.isDefault = false;
      });
      addressData.isDefault = true;
    }

    user.addresses.push(addressData);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Address added successfully.',
      address: user.addresses.at(-1),
      addresses: user.addresses,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAddress = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid address id.',
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const address = user.addresses.id(req.params.id);
    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    const existingAddress = {
      ...address.toObject(),
      ...req.body,
    };

    if (!validAddress(existingAddress)) {
      return res.status(400).json({
        success: false,
        message:
          'Complete recipient, phone, and address details are required.',
      });
    }

    const addressData = cleanAddressData(existingAddress);

    if (addressData.isDefault) {
      user.addresses.forEach((item) => {
        item.isDefault = false;
      });
    }

    Object.assign(address, addressData);
    await user.save();

    res.json({
      success: true,
      message: 'Address updated successfully.',
      address,
      addresses: user.addresses,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid address id.',
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const address = user.addresses.id(req.params.id);
    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    const wasDefault = address.isDefault;
    user.addresses.pull(req.params.id);
    if (wasDefault && user.addresses.length) {
      user.addresses[0].isDefault = true;
    }

    await user.save();

    res.json({
      success: true,
      message: 'Address deleted successfully.',
      addresses: user.addresses,
    });
  } catch (error) {
    next(error);
  }
};
