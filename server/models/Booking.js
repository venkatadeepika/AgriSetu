const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  tool: { type: mongoose.Schema.Types.ObjectId, ref: "TOOL", required: true },
  renter: { type: mongoose.Schema.Types.ObjectId, ref: "USER", required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "USER", required: true },
  toolName: { type: String, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  dailyRatePaise: { type: Number, required: true, min: 1 },
  totalPaise: { type: Number, required: true, min: 1 },
  status: {
    type: String,
    enum: ["requested", "approved", "rejected", "cancelled", "completed"],
    default: "requested"
  },
  idempotencyKey: { type: String, required: true }
}, { timestamps: true });

schema.index({ renter: 1, idempotencyKey: 1 }, { unique: true });
schema.index({ tool: 1, status: 1, startDate: 1, endDate: 1 });
schema.index({ status: 1, startDate: 1, endDate: 1, tool: 1 });
schema.index({ owner: 1, createdAt: -1 });
schema.index({ renter: 1, createdAt: -1 });

module.exports = mongoose.model("BOOKING", schema);
