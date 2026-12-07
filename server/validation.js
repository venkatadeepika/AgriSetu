const mongoose = require("mongoose");
const { HttpError } = require("./errors");

function id(value, label = "ID") {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(400, `Invalid ${label}.`);
  }
  return new mongoose.Types.ObjectId(value);
}

function text(value, label, max = 120) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new HttpError(400, `${label} must contain 1-${max} characters.`);
  }
  return value.trim();
}

function dateRange(start, end) {
  const parse = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new HttpError(400, "Use dates in YYYY-MM-DD format.");
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new HttpError(400, "Invalid calendar date.");
    }
    return date;
  };
  const startDate = parse(start);
  const endDate = parse(end);
  const days = (endDate - startDate) / 86400000;
  const today = new Date().toISOString().slice(0, 10);
  if (start < today || days < 1 || days > 90) {
    throw new HttpError(400, "Choose a future rental of 1-90 days. Return date is exclusive.");
  }
  return { startDate, endDate, days };
}

module.exports = { id, text, dateRange };
