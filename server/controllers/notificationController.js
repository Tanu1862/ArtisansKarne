import mongoose from "mongoose";
import Notification from "../models/Notification.js";

const NOTIFICATION_TYPES = [
  "general",
  "order",
  "payment",
  "product",
  "store",
  "review",
  "system",
];

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(String(id || ""));

/**
 * Get logged-in user's notifications.
 */
export const getMyNotifications = async (
  req,
  res,
  next
) => {
  try {
    const page = Math.max(
      Number.parseInt(req.query.page, 10) || 1,
      1
    );

    const limit = Math.min(
      Math.max(
        Number.parseInt(req.query.limit, 10) || 20,
        1
      ),
      100
    );

    const skip = (page - 1) * limit;

    const filter = {
      user: req.user._id,
    };

    if (req.query.isRead === "true") {
      filter.isRead = true;
    }

    if (req.query.isRead === "false") {
      filter.isRead = false;
    }

    if (
      req.query.type &&
      NOTIFICATION_TYPES.includes(req.query.type)
    ) {
      filter.type = req.query.type;
    }

    const [
      notifications,
      totalNotifications,
      unreadCount,
    ] = await Promise.all([
      Notification.find(filter)
        .sort({
          createdAt: -1,
        })
        .skip(skip)
        .limit(limit),

      Notification.countDocuments(filter),

      Notification.countDocuments({
        user: req.user._id,
        isRead: false,
      }),
    ]);

    return res.status(200).json({
      success: true,
      unreadCount,
      count: notifications.length,
      totalNotifications,
      page,
      totalPages: Math.ceil(
        totalNotifications / limit
      ),
      notifications,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mark one notification as read.
 */
export const markNotificationAsRead = async (
  req,
  res,
  next
) => {
  try {
    const notificationId = req.params.id;

    if (!isValidObjectId(notificationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification id.",
      });
    }

    const notification = await Notification.findOne({
      _id: notificationId,
      user: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();

      await notification.save();
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mark all logged-in user's notifications as read.
 */
export const markAllNotificationsAsRead = async (
  req,
  res,
  next
) => {
  try {
    const readAt = new Date();

    const result = await Notification.updateMany(
      {
        user: req.user._id,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt,
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete one notification.
 */
export const deleteNotification = async (
  req,
  res,
  next
) => {
  try {
    const notificationId = req.params.id;

    if (!isValidObjectId(notificationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification id.",
      });
    }

    const notification = await Notification.findOne({
      _id: notificationId,
      user: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    await notification.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Notification deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete all logged-in user's notifications.
 */
export const clearMyNotifications = async (
  req,
  res,
  next
) => {
  try {
    const result = await Notification.deleteMany({
      user: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: "All notifications deleted successfully.",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Internal helper for creating a notification.
 *
 * Usage:
 * await createNotification({
 *   user: userId,
 *   title: "Order confirmed",
 *   message: "Your order has been confirmed.",
 *   type: "order",
 *   relatedId: orderId,
 * });
 */
export const createNotification = async ({
  user,
  title,
  message,
  type = "general",
  relatedId = null,
  dedupeKey,
}) => {
  if (!isValidObjectId(user)) {
    throw new Error(
      "A valid user id is required to create a notification."
    );
  }

  const cleanTitle = String(title || "").trim();
  const cleanMessage = String(message || "").trim();

  if (!cleanTitle || !cleanMessage) {
    throw new Error(
      "Title and message are required to create a notification."
    );
  }

  if (!NOTIFICATION_TYPES.includes(type)) {
    throw new Error("Invalid notification type.");
  }

  if (
    relatedId !== null &&
    !isValidObjectId(relatedId)
  ) {
    throw new Error("Invalid related notification id.");
  }

  const notificationData = {
    user,
    title: cleanTitle,
    message: cleanMessage,
    type,
    relatedId,
    ...(dedupeKey
      ? { dedupeKey: String(dedupeKey).trim() }
      : {}),
  };

  if (notificationData.dedupeKey) {
    return Notification.findOneAndUpdate(
      { dedupeKey: notificationData.dedupeKey },
      { $setOnInsert: notificationData },
      {
        upsert: true,
        returnDocument: "after",
        setDefaultsOnInsert: true,
      }
    );
  }

  return Notification.create(notificationData);
};
