export const getPagination = (query = {}, defaults = {}) => {
  const defaultLimit = defaults.limit || 20;
  const maximumLimit = defaults.maximum || 100;
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(query.limit, 10) || defaultLimit, 1),
    maximumLimit
  );

  return { page, limit, skip: (page - 1) * limit };
};

export const safeSearchPattern = (value, maximumLength = 100) =>
  String(value || "")
    .trim()
    .slice(0, maximumLength)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getDateRange = (query = {}, defaultDays = 365) => {
  const end = query.to ? new Date(query.to) : new Date();
  const start = query.from
    ? new Date(query.from)
    : new Date(end.getTime() - defaultDays * 24 * 60 * 60 * 1000);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    const error = new Error("Dates must use a valid ISO date format.");
    error.statusCode = 400;
    throw error;
  }

  if (start > end) {
    const error = new Error("The from date cannot be after the to date.");
    error.statusCode = 400;
    throw error;
  }

  return { start, end };
};
