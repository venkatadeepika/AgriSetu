const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Tool = require("../models/Tool");
const { asyncRoute, HttpError } = require("../errors");
const { id, text, dateRange } = require("../validation");

const overlaps = (tool, startDate, endDate) => ({
  tool, status: "approved", startDate: { $lt: endDate }, endDate: { $gt: startDate }
});

module.exports = function bookingRouter(auth) {
  const router = express.Router();
  router.use("/api/bookings", auth);

  router.get("/api/bookings", asyncRoute(async (req, res) => {
    const page = Number(req.query.page || 1);
    if (!Number.isInteger(page) || page < 1 || page > 10000) throw new HttpError(400, "Invalid page.");
    const filter = { $or: [{ owner: req.user._id }, { renter: req.user._id }] };
    const [bookings, total] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20)
        .populate("renter owner", "name city").lean(),
      Booking.countDocuments(filter)
    ]);
    res.json({ bookings, pagination: { page, total, pages: Math.ceil(total / 20) } });
  }));

  router.post("/api/bookings", asyncRoute(async (req, res) => {
    const toolId = id(req.body.toolId, "equipment ID");
    const key = text(req.get("Idempotency-Key"), "Idempotency-Key", 100);
    const range = dateRange(req.body.startDate, req.body.endDate);
    const existing = await Booking.findOne({ renter: req.user._id, idempotencyKey: key });
    const replay = (booking) => {
      if (!booking.tool.equals(toolId) || +booking.startDate !== +range.startDate || +booking.endDate !== +range.endDate) {
        throw new HttpError(409, "This request key has already been used for a different booking.");
      }
      return res.status(200).json({ booking, replayed: true });
    };
    if (existing) return replay(existing);
    let booking;
    try {
      await mongoose.connection.transaction(async (session) => {
        // All booking mutations write the same tool first, serializing overlap checks.
        const tool = await Tool.findOneAndUpdate({ _id: toolId }, { $inc: { bookingVersion: 1 } }, { new: true, session });
        if (!tool) throw new HttpError(404, "Equipment not found.");
        if (tool.owner.equals(req.user._id)) throw new HttpError(403, "You cannot rent your own equipment.");
        if (await Booking.exists(overlaps(toolId, range.startDate, range.endDate)).session(session)) {
          throw new HttpError(409, "Equipment is already reserved for those dates.");
        }
        const dailyRatePaise = Math.max(1, Math.round(tool.price * 100 / 7));
        [booking] = await Booking.create([{
          tool: toolId, renter: req.user._id, owner: tool.owner,
          toolName: tool.name || tool.type, startDate: range.startDate, endDate: range.endDate,
          dailyRatePaise, totalPaise: dailyRatePaise * range.days, idempotencyKey: key
        }], { session });
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const duplicate = await Booking.findOne({ renter: req.user._id, idempotencyKey: key });
      if (!duplicate) throw error;
      return replay(duplicate);
    }
    res.status(201).json({ booking });
  }));

  router.patch("/api/bookings/:id", asyncRoute(async (req, res) => {
    const bookingId = id(req.params.id, "booking ID");
    const action = req.body.action;
    if (!["approve", "reject", "cancel", "complete"].includes(action)) throw new HttpError(400, "Invalid booking action.");
    let result;
    await mongoose.connection.transaction(async (session) => {
      const booking = await Booking.findById(bookingId).session(session);
      if (!booking) throw new HttpError(404, "Booking not found.");
      const owner = booking.owner.equals(req.user._id);
      const renter = booking.renter.equals(req.user._id);
      if ((!owner && !renter) || (action !== "cancel" && !owner)) throw new HttpError(403, "You cannot perform this booking action.");
      const tool = await Tool.findOneAndUpdate({ _id: booking.tool }, { $inc: { bookingVersion: 1 } }, { session });
      if (!tool) throw new HttpError(409, "Equipment is no longer available.");
      const allowed = action === "cancel" ? ["requested", "approved"] : action === "complete" ? ["approved"] : ["requested"];
      if (!allowed.includes(booking.status)) throw new HttpError(409, "This booking has already changed. Refresh and try again.");
      const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
      if (action === "approve") {
        if (booking.startDate < today) throw new HttpError(409, "A past rental cannot be approved.");
        if (await Booking.exists(overlaps(booking.tool, booking.startDate, booking.endDate)).session(session)) {
          throw new HttpError(409, "Another approved booking overlaps these dates.");
        }
      }
      if (action === "complete" && booking.endDate > today) throw new HttpError(409, "Complete the booking on or after the return date.");
      if (action === "cancel" && booking.status === "approved" && booking.startDate <= today) {
        throw new HttpError(409, "An active rental cannot be cancelled. Contact the owner.");
      }
      booking.status = { approve: "approved", reject: "rejected", cancel: "cancelled", complete: "completed" }[action];
      await booking.save({ session });
      result = booking;
    });
    res.json({ booking: result });
  }));
  return router;
};
