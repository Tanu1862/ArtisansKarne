import api from "./api.js";

const multipartConfig = {
  headers: { "Content-Type": "multipart/form-data" },
};

export const uploadImage = (file, folder = "products") => {
  const data = new FormData();
  data.append("image", file);
  data.append("folder", folder);
  return api.post("/uploads/single", data, multipartConfig);
};

export const uploadImages = (files, folder = "products") => {
  const data = new FormData();
  Array.from(files).forEach((file) => data.append("images", file));
  data.append("folder", folder);
  return api.post("/uploads/multiple", data, multipartConfig);
};
