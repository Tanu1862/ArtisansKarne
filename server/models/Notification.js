import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Notification user is required"],
      index: true,
    },

    title: {
      type: String,
      required: [true, "Notification title is required"],
      trim: true,
      maxlength: [
        120,
        "Notification title cannot exceed 120 characters",
      ],
    },

    message: {
      type: String,
      required: [true, "Notification message is required"],
      trim: true,
      maxlength: [
        1000,
        "Notification message cannot exceed 1000 characters",
      ],
    },

    type: {
      type: String,
      enum: [
        "general",
        "order",
        "payment",
        "product",
        "store",
        "review",
        "system",
      ],
      default: "general",
      index: true,
    },

    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    dedupeKey: {
      type: String,
      trim: true,
      default: undefined,
      unique: true,
      sparse: true,
      select: false,
    },

    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({
  user: 1,
  createdAt: -1,
});

notificationSchema.index({
  user: 1,
  isRead: 1,
  createdAt: -1,
});

notificationSchema.pre("save", function setReadDate() {
  if (this.isModified("isRead")) {
    this.readAt = this.isRead ? new Date() : null;
  }
});

export default mongoose.model(
  "Notification",
  notificationSchema
);
