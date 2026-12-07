const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Tool = require("../models/Tool");
const Crop = require("../models/Crop");
const { asyncRoute, HttpError } = require("../errors");
const { id, text } = require("../validation");

module.exports = function userRouter(auth) {
  const router = express.Router();
  router.get("/api/me", auth, (req, res) => res.json({ user: req.user }));
  router.post("/api/user", auth, (req, res) => res.json({ savedUser: req.user }));
  router.get("/api/user", auth, asyncRoute(async (req, res) => {
    const user = req.query._id
      ? await User.findById(id(req.query._id)).select("number city state name")
      : req.user;
    if (!user) throw new HttpError(404, "User not found.");
    res.json({ savedUser: user });
  }));
  router.put("/api/user", auth, asyncRoute(async (req, res) => {
    const state = text(req.body.state, "State", 80);
    const city = text(req.body.city, "City", 80);
    let updated;
    await mongoose.connection.transaction(async (session) => {
      updated = await User.findByIdAndUpdate(req.user._id, { city, state }, { new: true, session });
      await Tool.updateMany({ owner: req.user._id }, { city, state }, { session });
      await Crop.updateMany({ owner: req.user._id }, { city, state }, { session });
    });
    res.json(updated);
  }));
  return router;
};
