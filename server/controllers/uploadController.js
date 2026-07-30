import cloudinary from "../config/cloudinary.js";

const isSupportedImageBuffer = (file) => {
  const buffer = file?.buffer;
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;

  if (file.mimetype === "image/jpeg" || file.mimetype === "image/jpg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (file.mimetype === "image/png") {
    return buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  }

  if (file.mimetype === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }

  return false;
};

const uploadFolder = (requestedFolder) => {
  const suffix = String(requestedFolder || "products")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]/g, "")
    .replace(/^\/+|\/+$/g, "");
  const safeSuffix = suffix.replace(/^artisans-corner\/?/, "") || "products";
  return `artisans-corner/${safeSuffix.slice(0, 80)}`;
};

const uploadBufferToCloudinary = (buffer, folder) => {
  return new Promise((resolve, reject) => {
    if (!buffer) {
      reject(new Error("Image buffer is missing"));
      return;
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [
          {
            width: 1200,
            height: 1200,
            crop: "limit",
            quality: "auto",
            fetch_format: "auto",
          },
        ],
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }

        if (!result?.secure_url || !result?.public_id) {
          reject(new Error("Cloudinary upload failed"));
          return;
        }

        resolve(result);
      }
    );

    uploadStream.end(buffer);
  });
};

export const uploadSingleImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image",
      });
    }

    if (!isSupportedImageBuffer(req.file)) {
      return res.status(400).json({
        success: false,
        message: "The uploaded file content is not a valid supported image.",
      });
    }

    const folder = uploadFolder(req.body.folder);

    const result = await uploadBufferToCloudinary(
      req.file.buffer,
      folder
    );

    return res.status(200).json({
      success: true,
      message: "Image uploaded successfully",
      image: {
        url: result.secure_url,
        publicId: result.public_id,
      },
    });
  } catch (error) {
    error.statusCode = error.statusCode || 502;
    error.message = "Unable to upload image.";
    return next(error);
  }
};

export const uploadMultipleImages = async (req, res, next) => {
  try {
    if (!req.files || !Array.isArray(req.files) || !req.files.length) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one image",
      });
    }

    if (req.files.some((file) => !isSupportedImageBuffer(file))) {
      return res.status(400).json({
        success: false,
        message: "One or more files are not valid supported images.",
      });
    }

    const folder = uploadFolder(req.body.folder);

    const results = await Promise.all(
      req.files.map((file) =>
        uploadBufferToCloudinary(file.buffer, folder)
      )
    );

    const images = results.map((result) => ({
      url: result.secure_url,
      publicId: result.public_id,
    }));

    return res.status(200).json({
      success: true,
      message: "Images uploaded successfully",
      images,
    });
  } catch (error) {
    error.statusCode = error.statusCode || 502;
    error.message = "Unable to upload images.";
    return next(error);
  }
};
