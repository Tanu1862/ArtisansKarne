import mongoose from 'mongoose';
import Store from '../models/Store.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import User from '../models/User.js';

const cleanString = (value = '') =>
  typeof value === 'string' ? value.trim() : value;

const allowedUpdateFields = [
  'name',
  'description',
  'logo',
  'banner',
  'address',
  'contact',
  'socialLinks',
  'categories',
  'businessHours',
];

const createSlug = (name = '') =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

const generateUniqueSlug = async (
  name,
  currentStoreId = null
) => {
  const baseSlug =
    createSlug(name) || `store-${Date.now()}`;

  let slug = baseSlug;
  let count = 1;

  while (
    await Store.exists({
      slug,
      ...(currentStoreId
        ? {
            _id: {
              $ne: currentStoreId,
            },
          }
        : {}),
    })
  ) {
    slug = `${baseSlug}-${count}`;
    count += 1;
  }

  return slug;
};

export const createStore = async (req, res, next) => {
  try {
    const existingStore = await Store.findOne({
      owner: req.user._id,
    });

    if (existingStore) {
      return res.status(409).json({
        success: false,
        message: 'You already have a store.',
      });
    }

    const {
      name,
      description = '',
      logo = '',
      banner = '',
      contact = {},
      address = {},
      socialLinks = {},
      categories = [],
      businessHours = '',
    } = req.body;

    const cleanName = cleanString(name);

    if (!cleanName || cleanName.length < 3) {
      return res.status(400).json({
        success: false,
        message:
          'Store name must contain at least 3 characters.',
      });
    }

    if (cleanName.length > 120) {
      return res.status(400).json({
        success: false,
        message:
          'Store name cannot exceed 120 characters.',
      });
    }

    const slug = await generateUniqueSlug(cleanName);

    const store = await Store.create({
      owner: req.user._id,
      name: cleanName,
      slug,
      description: cleanString(description),
      logo: cleanString(logo),
      banner: cleanString(banner),
      contact,
      address,
      socialLinks,
      categories: Array.isArray(categories)
        ? categories
        : [],
      businessHours: cleanString(businessHours),

      status: 'pending',
    });

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        role: 'seller',
      },
      {
        new: true,
        runValidators: true,
      }
    ).select(
      'name email phone avatar role isVerified'
    );

    if (!updatedUser) {
      await Store.findByIdAndDelete(store._id);

      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    req.user.role = 'seller';

    const populatedStore = await Store.findById(
      store._id
    ).populate(
      'owner',
      'name email phone avatar role'
    );

    return res.status(201).json({
      success: true,
      message: 'Store created successfully.',
      store: populatedStore,
      user: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyStore = async (req, res, next) => {
  try {
    const store = await Store.findOne({
      owner: req.user._id,
    }).populate(
      'owner',
      'name email phone avatar role'
    );

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found.',
      });
    }

    return res.json({
      success: true,
      store,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMyStore = async (
  req,
  res,
  next
) => {
  try {
    const store = await Store.findOne({
      owner: req.user._id,
    });

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found.',
      });
    }

    for (const field of allowedUpdateFields) {
      if (req.body[field] === undefined) {
        continue;
      }

      if (
        [
          'name',
          'description',
          'logo',
          'banner',
        ].includes(field)
      ) {
        store[field] = cleanString(
          req.body[field]
        );
      } else {
        store[field] = req.body[field];
      }
    }

    if (!store.name || store.name.length < 3) {
      return res.status(400).json({
        success: false,
        message:
          'Store name must contain at least 3 characters.',
      });
    }

    if (store.name.length > 120) {
      return res.status(400).json({
        success: false,
        message:
          'Store name cannot exceed 120 characters.',
      });
    }

    if (req.body.name !== undefined) {
      store.slug = await generateUniqueSlug(
        store.name,
        store._id
      );
    }

    await store.save();

    const updatedStore = await Store.findById(
      store._id
    ).populate(
      'owner',
      'name email phone avatar role'
    );

    return res.json({
      success: true,
      message: 'Store updated successfully.',
      store: updatedStore,
    });
  } catch (error) {
    return next(error);
  }
};

export const getStoreById = async (
  req,
  res,
  next
) => {
  try {
    const identifier = String(
      req.params.id || ''
    ).trim();

    const storeFilter = {
      status: 'approved',
    };

    if (
      mongoose.Types.ObjectId.isValid(identifier)
    ) {
      storeFilter.$or = [
        { _id: identifier },
        { slug: identifier.toLowerCase() },
      ];
    } else {
      storeFilter.slug =
        identifier.toLowerCase();
    }

    const store = await Store.findOne(
      storeFilter
    ).populate('owner', 'name avatar');

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found.',
      });
    }

    const sellerId =
      store.owner?._id || store.owner;

    const products = await Product.find({
      seller: sellerId,
      status: {
        $in: ['active', 'Active'],
      },
    })
      .select(
        'title description price discountPrice images stock ratings reviews category'
      )
      .sort({ createdAt: -1 })
      .limit(24);

    const productIds = products.map(
      (product) => product._id
    );

    let ratingStatistics = {
      average: 0,
      count: 0,
    };

    if (productIds.length > 0) {
      const ratingResult =
        await Review.aggregate([
          {
            $match: {
              product: {
                $in: productIds,
              },
            },
          },
          {
            $group: {
              _id: null,
              average: {
                $avg: '$rating',
              },
              count: {
                $sum: 1,
              },
            },
          },
        ]);

      if (ratingResult.length > 0) {
        ratingStatistics = {
          average: Number(
            ratingResult[0].average?.toFixed(
              1
            ) || 0
          ),
          count:
            ratingResult[0].count || 0,
        };
      }
    }

    return res.json({
      success: true,
      store,
      products,
      statistics: {
        rating: ratingStatistics.average,
        reviews: ratingStatistics.count,
        products: products.length,
      },
    });
  } catch (error) {
    return next(error);
  }
};
