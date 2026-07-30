import api from "./api.js";

const cacheDuration = 60_000;
let cachedResponse = null;
let cachedAt = 0;
let pendingRequest = null;

export const getCategories = (config = {}) => {
  if (cachedResponse && Date.now() - cachedAt < cacheDuration) {
    return Promise.resolve(cachedResponse);
  }
  if (pendingRequest) return pendingRequest;

  pendingRequest = api.get("/categories", config)
    .then((response) => {
      cachedResponse = response;
      cachedAt = Date.now();
      return response;
    })
    .finally(() => {
      pendingRequest = null;
    });

  return pendingRequest;
};

export const invalidateCategoryCache = () => {
  cachedResponse = null;
  cachedAt = 0;
};
