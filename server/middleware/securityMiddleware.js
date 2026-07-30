const sanitizeValue = (value) => {
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (!value || typeof value !== "object") return value;

  return Object.entries(value).reduce((safe, [key, entry]) => {
    if (key.startsWith("$")) return safe;
    safe[key.replaceAll(".", "_")] = sanitizeValue(entry);
    return safe;
  }, {});
};

const scalarQueryFields = new Set([
  "page", "limit", "sort", "search", "category", "seller", "buyer",
  "status", "paymentStatus", "minPrice", "maxPrice", "featured", "inStock",
  "startDate", "endDate",
]);

export const sanitizeMongoInput = (req, res, next) => {
  req.body = sanitizeValue(req.body);

  const safeQuery = sanitizeValue(req.query);
  for (const [key, value] of Object.entries(safeQuery)) {
    req.query[key] =
      scalarQueryFields.has(key) && Array.isArray(value) ? value.at(-1) : value;
  }

  return next();
};
