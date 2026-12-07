const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const { asyncRoute, HttpError } = require("../errors");
const { id, text, dateRange } = require("../validation");

const collation = { locale: "en", strength: 2 };
const projection = "name owner type price description city state createdAt updatedAt";
const serialize = (item, kind) => ({ ...item, imageUrl: `/api/${kind}/${item._id}/image` });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10 } });

function search(query) {
  const allowed = ["_id", "owner", "type", "city", "state", "minPrice", "maxPrice", "page", "limit", "sort", "availableFrom", "availableTo"];
  if (Object.keys(query).some((key) => !allowed.includes(key))) throw new HttpError(400, "Unsupported search filter.");
  const filter = {};
  for (const key of ["_id", "owner"]) if (query[key] !== undefined) filter[key] = id(query[key], key);
  for (const key of ["type", "city", "state"]) if (query[key] !== undefined) filter[key] = text(query[key], key, 80);
  for (const [key, operator] of [["minPrice", "$gte"], ["maxPrice", "$lte"]]) {
    if (query[key] !== undefined) {
      if (typeof query[key] !== "string" || !/^\d+(\.\d{1,2})?$/.test(query[key])) throw new HttpError(400, "Invalid price filter.");
      const value = Number(query[key]);
      if (!Number.isFinite(value) || value > 10000000) throw new HttpError(400, "Invalid price filter.");
      filter.price = { ...filter.price, [operator]: value };
    }
  }
  if (filter.price?.$gte > filter.price?.$lte) throw new HttpError(400, "Minimum price exceeds maximum price.");
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 12);
  if (!Number.isInteger(page) || page < 1 || page > 10000 || !Number.isInteger(limit) || limit < 1 || limit > 48) {
    throw new HttpError(400, "Page must be 1-10000 and limit must be 1-48.");
  }
  const sorts = { newest: { createdAt: -1, _id: -1 }, priceAsc: { price: 1, _id: 1 }, priceDesc: { price: -1, _id: -1 } };
  const sortKey = query.sort || "newest";
  if (typeof sortKey !== "string" || !Object.hasOwn(sorts, sortKey)) throw new HttpError(400, "Invalid sort.");
  const availability = query.availableFrom !== undefined || query.availableTo !== undefined
    ? dateRange(query.availableFrom, query.availableTo) : null;
  return { filter, page, limit, sort: sorts[sortKey], availability };
}

function checkImage(file) {
  if (!file) throw new HttpError(400, "Please upload an image.");
  const bytes = file.buffer;
  const png = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = bytes.length > 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  const contentType = png ? "image/png" : jpeg ? "image/jpeg" : webp ? "image/webp" : null;
  if (!contentType || contentType !== file.mimetype) throw new HttpError(400, "Upload a PNG, JPEG or WebP image (maximum 5 MB).");
  return { data: bytes, contentType };
}

function listingRouter(Model, kind, auth) {
  const router = express.Router();
  const base = `/api/${kind}`;
  const responseKey = kind === "tool" ? "savedTools" : "savedCrops";

  router.get(base, asyncRoute(async (req, res) => {
    const started = process.hrtime.bigint();
    const { filter, page, limit, sort, availability } = search(req.query);
    if (availability) {
      if (kind !== "tool") throw new HttpError(400, "Availability dates apply only to equipment.");
      const reserved = await Booking.distinct("tool", {
        status: "approved", startDate: { $lt: availability.endDate }, endDate: { $gt: availability.startDate }
      });
      filter.$and = [{ _id: { $nin: reserved } }];
    }
    const [items, total] = await Promise.all([
      Model.find(filter).collation(collation).select(projection).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
      Model.countDocuments(filter).collation(collation)
    ]);
    const elapsed = Number(process.hrtime.bigint() - started) / 1e6;
    res.set("Server-Timing", `search;dur=${elapsed.toFixed(2)}`);
    res.json({
      [responseKey]: items.map((item) => serialize(item, kind)),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  }));
  router.get(`${base}/:id/image`, asyncRoute(async (req, res) => {
    const item = await Model.findById(id(req.params.id)).select("file updatedAt").lean();
    if (!item?.file?.data) throw new HttpError(404, "Image not found.");
    res.set("Cache-Control", "public, max-age=3600");
    res.type(item.file.contentType).send(item.file.data.buffer || item.file.data);
  }));
  if (kind === "tool") router.get(`${base}/:id/availability`, asyncRoute(async (req, res) => {
    const toolId = id(req.params.id);
    if (!await Model.exists({ _id: toolId })) throw new HttpError(404, "Equipment not found.");
    const reservations = await Booking.find({
      tool: toolId, status: "approved", endDate: { $gt: new Date() }
    }).select("startDate endDate -_id").sort({ startDate: 1 }).limit(100).lean();
    res.json({ reservations, limited: reservations.length === 100 });
  }));
  router.get(`${base}/:id`, asyncRoute(async (req, res) => {
    const item = await Model.findById(id(req.params.id)).select(projection).lean();
    if (!item) throw new HttpError(404, "Listing not found.");
    res.json({ listing: serialize(item, kind) });
  }));
  router.post(base, auth, upload.single("file"), asyncRoute(async (req, res) => {
    if (!req.user.city || !req.user.state) throw new HttpError(400, "Set your city and state in your profile before listing.");
    const price = Number(req.body.price);
    if (!Number.isFinite(price) || price < 1 || price > 10000000 || Math.abs(price * 100 - Math.round(price * 100)) > 0.000001) {
      throw new HttpError(400, "Price must be INR 1-10000000 with at most two decimal places.");
    }
    const item = await Model.create({
      owner: req.user._id, city: req.user.city, state: req.user.state,
      name: text(req.body.name, "Name"), type: text(req.body.type, "Category", 80),
      description: text(req.body.description, "Description", 2000),
      price, file: checkImage(req.file)
    });
    const listing = await Model.findById(item._id).select(projection).lean();
    res.status(201).json({ listing: serialize(listing, kind) });
  }));
  router.delete(base, auth, asyncRoute(async (req, res) => {
    const itemId = id(req.query._id);
    await mongoose.connection.transaction(async (session) => {
      const item = await Model.findOneAndUpdate(
        { _id: itemId, owner: req.user._id },
        kind === "tool" ? { $inc: { bookingVersion: 1 } } : { $set: { updatedAt: new Date() } },
        { session }
      );
      if (!item) throw new HttpError(403, "Only the owner can delete this listing.");
      if (kind === "tool" && await Booking.exists({ tool: itemId, status: { $in: ["requested", "approved"] } }).session(session)) {
        throw new HttpError(409, "Resolve all pending and approved bookings before deleting equipment.");
      }
      await Model.deleteOne({ _id: itemId }, { session });
    });
    res.json({ message: "Listing deleted." });
  }));
  return router;
}

module.exports = { listingRouter, search, collation };
