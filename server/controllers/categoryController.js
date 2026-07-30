import mongoose from "mongoose";
import Category from "../models/Category.js";
import Product from "../models/Product.js";

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(String(id || ""));

const makeSlug = (value = "") =>
  String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const parseBoolean = (value) => {
  if (typeof value === "boolean") return value;

  if (typeof value === "string") {
    const normalisedValue = value.trim().toLowerCase();

    if (normalisedValue === "true") return true;
    if (normalisedValue === "false") return false;
  }

  return null;
};

/**
 * Get active categories for the public website.
 */
export const getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({
      isActive: true,
    })
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all categories for administration, including inactive records.
 */
export const getAdminCategories = async (req, res, next) => {
  try {
    const categories = await Category.find()
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get one category.
 */
export const getCategoryById = async (req, res, next) => {
  try {
    const categoryId = req.params.id;

    if (!isValidObjectId(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id.",
      });
    }

    const category = await Category.findById(categoryId);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    return res.status(200).json({
      success: true,
      category,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create category.
 */
export const createCategory = async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const description = String(
      req.body.description || ""
    ).trim();
    const image = String(req.body.image || "").trim();

    if (name.length < 2) {
      return res.status(400).json({
        success: false,
        message:
          "Category name must contain at least 2 characters.",
      });
    }

    if (name.length > 80) {
      return res.status(400).json({
        success: false,
        message:
          "Category name cannot exceed 80 characters.",
      });
    }

    if (description.length > 500) {
      return res.status(400).json({
        success: false,
        message:
          "Category description cannot exceed 500 characters.",
      });
    }

    const slug = makeSlug(name);

    if (!slug) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid category name.",
      });
    }

    const existingCategory = await Category.findOne({
      $or: [
        {
          name: {
            $regex: `^${name.replace(
              /[.*+?^${}()|[\]\\]/g,
              "\\$&"
            )}$`,
            $options: "i",
          },
        },
        { slug },
      ],
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message:
          "A category with this name already exists.",
      });
    }

    const category = await Category.create({
      name,
      slug,
      description,
      image,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      category,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "Category name or slug already exists.",
      });
    }

    next(error);
  }
};

/**
 * Update category.
 */
export const updateCategory = async (req, res, next) => {
  try {
    const categoryId = req.params.id;

    if (!isValidObjectId(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id.",
      });
    }

    const category = await Category.findById(categoryId);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    const previousName = category.name;

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();

      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({
          success: false,
          message:
            "Category name must contain between 2 and 80 characters.",
        });
      }

      const slug = makeSlug(name);

      if (!slug) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid category name.",
        });
      }

      const duplicateCategory =
        await Category.findOne({
          _id: { $ne: category._id },
          $or: [
            {
              name: {
                $regex: `^${name.replace(
                  /[.*+?^${}()|[\]\\]/g,
                  "\\$&"
                )}$`,
                $options: "i",
              },
            },
            { slug },
          ],
        });

      if (duplicateCategory) {
        return res.status(409).json({
          success: false,
          message:
            "A category with this name already exists.",
        });
      }

      category.name = name;
      category.slug = slug;
    }

    if (req.body.description !== undefined) {
      const description = String(
        req.body.description
      ).trim();

      if (description.length > 500) {
        return res.status(400).json({
          success: false,
          message:
            "Category description cannot exceed 500 characters.",
        });
      }

      category.description = description;
    }

    if (req.body.image !== undefined) {
      category.image = String(req.body.image).trim();
    }

    if (req.body.isActive !== undefined) {
      const isActive = parseBoolean(
        req.body.isActive
      );

      if (isActive === null) {
        return res.status(400).json({
          success: false,
          message:
            "isActive must be either true or false.",
        });
      }

      category.isActive = isActive;
    }

    await category.save();

    /*
     * Product.category is currently stored as a string.
     * Update existing products when the category name changes.
     */
    if (previousName !== category.name) {
      await Product.updateMany(
        {
          category: previousName,
        },
        {
          $set: {
            category: category.name,
          },
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      category,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "Category name or slug already exists.",
      });
    }

    next(error);
  }
};

/**
 * Delete category.
 *
 * A category used by existing products is deactivated
 * instead of permanently deleted.
 */
export const deleteCategory = async (
  req,
  res,
  next
) => {
  try {
    const categoryId = req.params.id;

    if (!isValidObjectId(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id.",
      });
    }

    const category = await Category.findById(categoryId);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    const hasProducts = await Product.exists({
      category: category.name,
    });

    if (hasProducts) {
      category.isActive = false;
      await category.save();

      return res.status(200).json({
        success: true,
        message:
          "Category has existing products, so it was deactivated instead of permanently deleted.",
        category,
      });
    }

    await category.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};
