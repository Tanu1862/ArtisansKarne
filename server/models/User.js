import mongoose from 'mongoose';

const roleAliases = {
  buyer: 'buyer',
  customer: 'buyer',
  seller: 'seller',
  vendor: 'seller',
  admin: 'admin',
};

const addressSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      trim: true,
      maxlength: 50,
      default: 'Address',
    },

    fullName: {
      type: String,
      trim: true,
      required: true,
    },

    phone: {
      type: String,
      trim: true,
      required: true,
    },

    address: {
      type: String,
      trim: true,
      required: true,
    },

    city: {
      type: String,
      trim: true,
      required: true,
    },

    state: {
      type: String,
      trim: true,
      default: '',
    },

    pincode: {
      type: String,
      trim: true,
      required: true,
    },

    country: {
      type: String,
      trim: true,
      required: true,
    },

    type: {
      type: String,
      enum: ['shipping', 'billing', 'both'],
      default: 'both',
    },

    isDefault: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: true,
  }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    phone: {
      type: String,
      trim: true,
      default: '',
    },

    avatar: {
      type: String,
      default: '',
    },

    role: {
      type: String,
      enum: ['buyer', 'seller', 'admin'],
      default: 'buyer',
      index: true,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    refreshToken: {
      type: String,
      select: false,
    },

    passwordResetToken: {
      type: String,
      select: false,
      default: undefined,
      index: true,
    },

    passwordResetExpires: {
      type: Date,
      select: false,
      default: undefined,
    },

    addresses: {
      type: [addressSchema],
      default: [],
      validate: {
        validator(addresses) {
          return Array.isArray(addresses) && addresses.length <= 10;
        },
        message: 'A maximum of 10 addresses is allowed per account.',
      },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('validate', function normalizeUserData() {
  const currentRole = String(this.role || 'buyer')
    .trim()
    .toLowerCase();

  this.role = roleAliases[currentRole] || currentRole;

  if (!Array.isArray(this.addresses)) {
    this.addresses = [];
  }

  if (this.addresses.length && !this.addresses.some((address) => address.isDefault)) {
    this.addresses[0].isDefault = true;
  }
});

userSchema.pre('save', function normalizeDefaultAddress() {
  if (!Array.isArray(this.addresses)) {
    this.addresses = [];
    return;
  }

  const defaultAddresses = this.addresses.filter((address) => address.isDefault);
  if (!defaultAddresses.length && this.addresses.length) {
    this.addresses[0].isDefault = true;
  } else if (defaultAddresses.length > 1) {
    const defaultId = String(defaultAddresses.at(-1)._id);
    this.addresses.forEach((address) => {
      address.isDefault = String(address._id) === defaultId;
    });
  }
});

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    phone: this.phone,
    avatar: this.avatar,
    isVerified: this.isVerified,
    addresses: this.addresses || [],
  };
};

export default mongoose.model('User', userSchema);
