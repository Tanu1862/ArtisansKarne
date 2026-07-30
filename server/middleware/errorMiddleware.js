import multer from "multer";

export const notFound = (req, res) =>
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });

const duplicateMessage = (error) => {
  const field =
    Object.keys(error.keyValue || {})[0] ||
    Object.keys(error.keyPattern || {})[0] ||
    "Value";
  return `${field} already exists.`;
};

const multerMessage = (error) => {
  if (error.code === "LIMIT_FILE_SIZE") {
    return "Image size must not exceed 5 MB.";
  }
  if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
    return "A maximum of 5 valid images can be uploaded.";
  }
  return error.message || "Invalid file upload.";
};

const externalServiceError = (error) => {
  if (error?.type?.startsWith?.("Stripe")) {
    return { status: error.statusCode || 502, message: "Payment service request failed." };
  }
  if (
    error?.name === "CloudinaryError" ||
    error?.http_code ||
    String(error?.message || "").toLowerCase().includes("cloudinary")
  ) {
    return { status: error.http_code || 502, message: "Image service request failed." };
  }
  return null;
};

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (process.env.NODE_ENV !== "production") {
    console.error("Server error:", error);
  }

  if (error instanceof multer.MulterError || error?.name === "MulterError") {
    return res.status(400).json({ success: false, message: multerMessage(error) });
  }

  if (error?.name === "ValidationError") {
    const messages = Object.values(error.errors || {}).map((item) => item.message);
    return res.status(400).json({
      success: false,
      message: messages.join(", ") || "Validation failed.",
    });
  }

  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid ${error.path || "value"}.`,
    });
  }

  if (error?.code === 11000) {
    return res.status(409).json({ success: false, message: duplicateMessage(error) });
  }

  if (error?.name === "TokenExpiredError") {
    return res.status(401).json({ success: false, message: "Your session has expired." });
  }

  if (["JsonWebTokenError", "NotBeforeError"].includes(error?.name)) {
    return res.status(401).json({ success: false, message: "Invalid authentication token." });
  }

  if (error?.type === "entity.too.large" || error?.status === 413) {
    return res.status(413).json({ success: false, message: "Request body is too large." });
  }

  const serviceError = externalServiceError(error);
  if (serviceError) {
    return res.status(serviceError.status).json({
      success: false,
      message:
        process.env.NODE_ENV === "production"
          ? serviceError.message
          : error.message || serviceError.message,
    });
  }

  const status = Number(error?.statusCode || error?.status) || 500;
  const expose = status < 500 || process.env.NODE_ENV !== "production";
  return res.status(status).json({
    success: false,
    message: expose
      ? error?.message || "Something went wrong on the server."
      : "Something went wrong on the server.",
    ...(process.env.NODE_ENV === "development" ? { stack: error?.stack } : {}),
  });
};
