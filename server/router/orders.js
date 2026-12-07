const express = require("express");

const router = express.Router();
router.post("/api/order", (req, res) => {
  res.status(410).json({ error: "The legacy order endpoint is retired. Use /api/bookings for equipment rentals." });
});
module.exports = router;
